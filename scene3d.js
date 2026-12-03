/* SEKSEUIL AI — 3D-сцена дна Арала (three.js r158 UMD, без модулей, работает через file://).
   API:  var ctl = SX3D.mount(el, { D: window.SEABED, onPick: function (id) {} });
         ctl.setProgress(0..1)  ctl.setMode('rgb'|'classes'|'pot')  ctl.resize()  ctl.relabel()  ctl.dispose()
   Честность: высота рельефа = NDVI 2025 (раскодирован из data/ndvi/2025.png по шкале NDVI_STOPS
   из pipeline/03_analyze.py), а не настоящая высота. Синий слой = условное море 1977 г.
   (заливка внутри береговой линии 1977 г. из data/shore1977.png). Текстуры — data: URI из data/tex.js. */
(function () {
  "use strict";

  var I18N = {
    ru: {
      sx3d_cap: "Высота рельефа = индекс растительности NDVI {y}, а не реальная высота. Синий слой — условное море 1977 года.",
      sx3d_pick: "Открыть паспорт участка {id}",
      sx3d_fallback: "Спутниковый снимок дна Арала, {y}"
    },
    kk: {
      sx3d_cap: "Бедердің биіктігі = {y} жылғы NDVI өсімдік индексі, нақты биіктік емес. Көк қабат — 1977 жылғы шартты теңіз.",
      sx3d_pick: "{id} учаскесінің паспортын ашу",
      sx3d_fallback: "Арал түбінің спутниктік суреті, {y}"
    }
  };
  function regI18n() { try { if (window.SX && window.SX.addI18n) window.SX.addI18n(I18N); } catch (e) {} }
  regI18n();
  function tr(key, vars) {
    var s = null;
    try { if (window.SX && window.SX.t) s = window.SX.t(key, vars); } catch (e) {}
    if (!s || s === key) {
      s = I18N.ru[key] || key;
      s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
    }
    return s;
  }

  var YEAR = 2025;
  var BG = 0x070807, ACC = 0xd4ff3a;
  var IMG_W = 1935, IMG_H = 1388;
  var PW = 14, PH = PW * IMG_H / IMG_W;           // размер плоскости в мировых единицах
  var HMAX = 0.95;                                  // «высота» при NDVI-шкале = 1
  var WATER_TOP = HMAX + 0.22, WATER_LOW = -0.12;  // уровень «моря 1977» в начале и в конце
  var BEAM = 1.15;
  // шкала NDVI_STOPS из pipeline/03_analyze.py: коричневый → жёлтый → зелёный
  var NDVI_STOPS = [[0, [120, 90, 50]], [0.25, [200, 170, 90]], [0.45, [190, 210, 90]], [0.7, [60, 170, 70]], [1, [10, 90, 40]]];

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function mercY(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)); }

  function webglOK() {
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl2") || c.getContext("webgl");
      if (!gl) return false;
      var ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext();
      return true;
    } catch (e) { return false; }
  }

  // --- раскодирование цвета NDVI-шкалы обратно в значение 0..1 (ближайшая точка на ломаной в RGB) ---
  var decCache = {};
  function decodeNdvi(r, g, b) {
    var key = (r << 16) | (g << 8) | b;
    var c = decCache[key]; if (c !== undefined) return c;
    var best = 1e9, val = 0;
    for (var i = 0; i < NDVI_STOPS.length - 1; i++) {
      var A = NDVI_STOPS[i][1], B = NDVI_STOPS[i + 1][1];
      var dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
      var t = ((r - A[0]) * dx + (g - A[1]) * dy + (b - A[2]) * dz) / (dx * dx + dy * dy + dz * dz);
      t = clamp(t, 0, 1);
      var ex = r - (A[0] + dx * t), ey = g - (A[1] + dy * t), ez = b - (A[2] + dz * t);
      var d = ex * ex + ey * ey + ez * ez;
      if (d < best) { best = d; val = lerp(NDVI_STOPS[i][0], NDVI_STOPS[i + 1][0], t); }
    }
    decCache[key] = val;
    return val;
  }

  function boxBlur(a, w, h, r) {
    var tmp = new Float32Array(a.length), x, y, s, n = 2 * r + 1;
    for (y = 0; y < h; y++) {
      var row = y * w; s = 0;
      for (x = -r; x <= r; x++) s += a[row + clamp(x, 0, w - 1)];
      for (x = 0; x < w; x++) {
        tmp[row + x] = s / n;
        s += a[row + Math.min(x + r + 1, w - 1)] - a[row + Math.max(x - r, 0)];
      }
    }
    for (x = 0; x < w; x++) {
      s = 0;
      for (y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
      for (y = 0; y < h; y++) {
        a[y * w + x] = s / n;
        s += tmp[Math.min(y + r + 1, h - 1) * w + x] - tmp[Math.max(y - r, 0) * w + x];
      }
    }
  }

  function glowTexture(THREE) {
    var c = document.createElement("canvas"); c.width = c.height = 128;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.18, "rgba(255,255,255,.55)");
    gr.addColorStop(0.45, "rgba(255,255,255,.12)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    return t;
  }

  // ---------------- шейдеры ----------------
  var TERRAIN_VS = [
    "uniform float uLift; uniform float uHmax;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vH;",
    "void main(){",
    "  vUv = uv; vec3 p = position; p.y *= uLift;",
    "  vH = position.y / uHmax;",
    "  vN = normalize(mix(vec3(0.,1.,0.), normal, uLift));",
    "  vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * wp;",
    "}"
  ].join("\n");

  var TERRAIN_FS = [
    "uniform sampler2D tRgb, tCls, tPot, tMask;",
    "uniform float uCls, uPot, uWater, uShore, uReveal, uFogDen, uLift, uTime;",
    "uniform vec3 uSun, uFogCol, uAcc;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying float vH;",
    "void main(){",
    "  vec3 rgb = texture2D(tRgb, vUv).rgb;",
    "  vec4 m = texture2D(tMask, vUv);",          // r = море 1977, g = бывшее дно (есть NDVI), b = береговая линия 1977
    "  float lum = dot(rgb, vec3(.2126,.7152,.0722));",
    "  vec3 outside = mix(vec3(lum), rgb, .5) * .5;",
    "  vec3 base = mix(outside, rgb, smoothstep(.05, .6, max(m.g, m.r)));",
    "  vec4 cl = texture2D(tCls, vUv); vec4 pt = texture2D(tPot, vUv);",
    "  float ov = max(uCls, uPot);",
    "  vec3 alb = base * mix(1., .32, ov);",
    "  float aC = cl.a * uCls, aP = pt.a * uPot;",
    "  alb = mix(alb, cl.rgb, aC); alb = mix(alb, pt.rgb, aP);",
    "  float ovA = max(aC, aP);",
    "  vec3 n = normalize(vN);",
    "  float dif = max(dot(n, uSun), 0.);",
    "  float sky = .5 + .5 * n.y;",
    "  vec3 lit = alb * (vec3(.20,.23,.28) * sky + vec3(1.05,.98,.88) * dif * 1.15);",
    "  lit = mix(lit, alb * (.78 + .3 * dif), ovA * .75);",
    // мягкое лаймовое свечение на «вершинах» = самые зелёные пиксели (только в режиме снимка)
    "  lit += uAcc * smoothstep(.5, 1., vH) * .16 * (1. - ov) * uLift;",
    // линия уреза воды бежит по рельефу, пока «море» уходит
    "  float sea = m.r;",
    "  float dw = vW.y - uWater;",
    "  float wl = (1. - smoothstep(0., .018, abs(dw))) * smoothstep(.3, .7, sea);",
    "  lit += vec3(.35,.75,1.) * wl * .9;",
    "  lit = mix(lit, lit * vec3(.45,.62,.8), step(dw, 0.) * smoothstep(.3,.7,sea) * .55);",
    // береговая линия 1977 года — тонкий светящийся контур
    "  lit += vec3(.10,.45,1.) * m.b * uShore * 1.6;",
    "  #ifdef TONE_MAPPING",
    "  lit = mix(toneMapping(lit), lit, ovA * .85);",
    "  #endif",
    "  vec2 e2 = smoothstep(vec2(0.), vec2(.05,.07), vUv) * smoothstep(vec2(0.), vec2(.05,.07), 1. - vUv);",
    "  float edge = e2.x * e2.y;",
    "  float d = length(vW - cameraPosition);",
    "  float f = 1. - exp(-uFogDen * uFogDen * d * d);",
    "  lit = mix(lit, uFogCol, max(f, 1. - edge));",
    "  lit = mix(uFogCol, lit, uReveal);",
    "  gl_FragColor = vec4(lit, 1.);",
    "  #include <colorspace_fragment>",
    "}"
  ].join("\n");

  var WATER_VS = [
    "varying vec2 vUv; varying vec3 vW;",
    "void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * wp; }"
  ].join("\n");

  var WATER_FS = [
    "uniform sampler2D tMask; uniform float uTime, uAlpha, uFogDen; uniform vec3 uSun, uFogCol;",
    "varying vec2 vUv; varying vec3 vW;",
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }",
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);",
    "  return mix(mix(hash(i), hash(i+vec2(1.,0.)), u.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), u.x), u.y); }",
    "float wav(vec2 p){ float t = uTime;",
    "  return noise(p*1.1 + vec2(t*.10, t*.06))*.55 + noise(p*2.7 - vec2(t*.13, -t*.08))*.3 + noise(p*6.5 + t*.2)*.15; }",
    "void main(){",
    "  float seaR = texture2D(tMask, vUv).r;",
    "  float sea = smoothstep(.3, .62, seaR);",
    "  if (sea < .004) discard;",
    "  vec2 p = vW.xz; float e = .035;",
    "  float dx = wav(p + vec2(e,0.)) - wav(p - vec2(e,0.));",
    "  float dz = wav(p + vec2(0.,e)) - wav(p - vec2(0.,e));",
    "  vec3 n = normalize(vec3(-dx * .45, 2. * e, -dz * .45));",
    "  vec3 V = normalize(cameraPosition - vW);",
    "  float fres = pow(1. - max(dot(n, V), 0.), 3.);",
    "  vec3 R = reflect(-V, n);",
    "  vec3 skyc = mix(vec3(.008,.035,.075), vec3(.045,.16,.32), pow(1. - max(R.y, 0.), 4.));",
    "  vec3 body = mix(vec3(.004,.025,.06), vec3(.03,.18,.38), .35 + .35 * n.y);",
    "  vec3 col = mix(body, skyc, .25 + .6 * fres);",
    "  float spec = pow(max(dot(R, uSun), 0.), 220.) * 2.2 + pow(max(dot(R, uSun), 0.), 30.) * .06;",
    "  col += vec3(1.,.95,.85) * spec;",
    // тонкая сетка — «призрачный», условный характер слоя
    "  vec2 g = abs(fract(vW.xz * 1.6) - .5);",
    "  float grid = 1. - smoothstep(.0, .025, min(g.x, g.y));",
    "  col += vec3(.25,.6,1.) * grid * .10;",
    "  float rim = smoothstep(.22, .45, seaR) * (1. - smoothstep(.45, .8, seaR));",
    "  col += vec3(.35,.75,1.) * rim * 1.3;",
    "  vec2 e2 = smoothstep(vec2(0.), vec2(.05,.07), vUv) * smoothstep(vec2(0.), vec2(.05,.07), 1. - vUv);",
    "  float a = sea * mix(.42, .78, fres) + rim * .5 + spec * .4 + grid * .05;",
    "  a *= uAlpha * e2.x * e2.y;",
    "  #ifdef TONE_MAPPING",
    "  col = toneMapping(col);",
    "  #endif",
    "  float d = length(vW - cameraPosition);",
    "  float f = 1. - exp(-uFogDen * uFogDen * d * d);",
    "  col = mix(col, uFogCol, f); a *= 1. - f * .7;",
    "  gl_FragColor = vec4(col, clamp(a, 0., 1.));",
    "  #include <colorspace_fragment>",
    "}"
  ].join("\n");

  var BEAM_VS = [
    "varying vec3 vN; varying vec3 vV; varying float vY;",
    "void main(){ vY = uv.y; vN = normalize(normalMatrix * normal);",
    "  vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }"
  ].join("\n");
  var BEAM_FS = [
    "uniform vec3 uCol; uniform float uOp, uHot, uTime;",
    "varying vec3 vN; varying vec3 vV; varying float vY;",
    "void main(){",
    "  float f = abs(dot(normalize(vN), normalize(vV)));",
    "  float core = pow(f, 2.5);",
    "  float flow = .75 + .25 * sin(vY * 22. - uTime * 3.);",
    "  float a = core * (1. - vY * .8) * flow * uOp * (1. + uHot * 1.2);",
    "  gl_FragColor = vec4(uCol * a * 1.6, a);",
    "}"
  ].join("\n");

  var DUST_VS = [
    "uniform float uTime, uPR, uW; attribute float aSeed; varying float vA;",
    "void main(){",
    "  vec3 p = position;",
    "  p.x = mod(p.x + uTime * (.05 + .07 * aSeed) + uW * .5, uW) - uW * .5;",
    "  p.y += sin(uTime * .4 + aSeed * 6.283) * .06;",
    "  vec4 mv = modelViewMatrix * vec4(p, 1.);",
    "  gl_PointSize = (1.2 + 2.2 * aSeed) * uPR * 9. / -mv.z;",
    "  vA = (.35 + .65 * fract(aSeed * 7.31)) * smoothstep(30., 6., -mv.z) * smoothstep(.5, 3., -mv.z)",
    "     * smoothstep(uW*.5, uW*.5 - 1.5, abs(p.x));",
    "  gl_Position = projectionMatrix * mv;",
    "}"
  ].join("\n");
  var DUST_FS = [
    "uniform float uOp; varying float vA;",
    "void main(){ vec2 c = gl_PointCoord - .5; float d = length(c);",
    "  float a = smoothstep(.5, .0, d) * vA * uOp;",
    "  gl_FragColor = vec4(vec3(1.,.93,.78) * a * .55, a); }"
  ].join("\n");

  // ---------------- статичная заглушка (нет WebGL / потерян контекст) ----------------
  function makeFallback(root) {
    var img = document.createElement("img");
    img.className = "sx3d-fallback";
    img.alt = tr("sx3d_fallback", { y: YEAR });
    var T = window.SX_TEX || {};
    img.src = T.rgb2025 || "data/rgb_2025.jpg";
    img.hidden = true;
    root.appendChild(img);
    return img;
  }

  function mount(el, opts) {
    opts = opts || {};
    regI18n();
    var D = opts.D || window.SEABED || {};
    var TEX = window.SX_TEX || {};
    var onPick = typeof opts.onPick === "function" ? opts.onPick : function () {};
    var reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    var lite = false;
    try {
      lite = Math.min(el.clientWidth || window.innerWidth, window.innerHeight) < 600 ||
        window.matchMedia("(pointer: coarse)").matches;
    } catch (e) {}

    el.classList.add("sx3d");
    var root = document.createElement("div"); root.className = "sx3d-root"; el.appendChild(root);
    var fallbackImg = makeFallback(root);
    var vignette = document.createElement("div"); vignette.className = "sx3d-vignette"; root.appendChild(vignette);
    var labelsEl = document.createElement("div"); labelsEl.className = "sx3d-labels"; root.appendChild(labelsEl);
    var cap = document.createElement("p"); cap.className = "sx3d-cap"; root.appendChild(cap);
    function relabelBase() {
      cap.textContent = tr("sx3d_cap", { y: YEAR });
      fallbackImg.alt = tr("sx3d_fallback", { y: YEAR });
    }
    relabelBase();

    var state = { p: 0, mode: "rgb" };
    var THREE = window.THREE;
    var noTex = !TEX.rgb2025 && location.protocol === "file:";   // с диска без data: URI WebGL не загрузит картинки

    function staticCtl() {
      fallbackImg.hidden = false; root.classList.add("is-static");
      return {
        setProgress: function (p) { state.p = clamp(+p || 0, 0, 1); },
        setMode: function (m) { state.mode = m; },
        resize: function () {},
        relabel: relabelBase,
        dispose: function () { if (root.parentNode) root.parentNode.removeChild(root); el.classList.remove("sx3d"); },
        get isStatic() { return true; }
      };
    }
    if (!THREE || noTex || !webglOK()) return staticCtl();

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return staticCtl(); }

    var dprCap = lite ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(BG, 1);
    var canvas = renderer.domElement;
    canvas.className = "sx3d-canvas";
    root.insertBefore(canvas, vignette);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    var camera = new THREE.PerspectiveCamera(lite ? 40 : 32, 1, 0.1, 200);
    var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
    var disposables = [];

    function loadTex(src, srgb, cb) {
      var t = new THREE.Texture();
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(lite ? 4 : 12, maxAniso);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      disposables.push(t);
      if (src) {
        var img = new Image();
        img.onload = function () { if (dead) return; t.image = img; t.needsUpdate = true; dirty = true; if (cb) cb(img); };
        img.onerror = function () { if (cb) cb(null); };
        img.src = src;
      } else if (cb) setTimeout(function () { cb(null); }, 0);
      return t;
    }
    function texSrc(k, file) { return TEX[k] || (location.protocol === "file:" ? null : file); }

    var dead = false, dirty = true;
    var sunDir = new THREE.Vector3(-0.55, 0.62, -0.35).normalize();
    var fogCol = new THREE.Color(BG);
    var accCol = new THREE.Color(ACC);

    // ---- рельеф ----
    var segX = lite ? 220 : 520, segY = Math.round(segX * PH / PW);
    var geo = new THREE.PlaneGeometry(PW, PH, segX, segY);
    geo.rotateX(-Math.PI / 2);
    disposables.push(geo);
    var maskTex = new THREE.Texture(); disposables.push(maskTex);
    var uT = {
      tRgb: { value: null }, tCls: { value: null }, tPot: { value: null }, tMask: { value: maskTex },
      uCls: { value: 0 }, uPot: { value: 0 }, uWater: { value: WATER_TOP }, uShore: { value: 0.15 },
      uReveal: { value: 0 }, uFogDen: { value: 0.028 }, uLift: { value: 0 }, uTime: { value: 0 }, uHmax: { value: HMAX },
      uSun: { value: sunDir }, uFogCol: { value: fogCol }, uAcc: { value: accCol }
    };
    var revealT = 0, rgbReady = false;
    uT.tRgb.value = loadTex(texSrc("rgb2025", "data/rgb_2025.jpg"), true, function (img) {
      if (img) rgbReady = true; else root.classList.add("is-static");
    });
    uT.tCls.value = loadTex(texSrc("classes", "data/classes.png"), true);
    uT.tPot.value = loadTex(texSrc("potential", "data/potential.png"), true);
    var terrainMat = new THREE.ShaderMaterial({ uniforms: uT, vertexShader: TERRAIN_VS, fragmentShader: TERRAIN_FS });
    disposables.push(terrainMat);
    var terrain = new THREE.Mesh(geo, terrainMat);
    scene.add(terrain);

    // ---- «море 1977» ----
    var wGeo = new THREE.PlaneGeometry(PW, PH, 1, 1); wGeo.rotateX(-Math.PI / 2); disposables.push(wGeo);
    var uW = {
      tMask: { value: maskTex }, uTime: { value: 0 }, uAlpha: { value: 0 }, uFogDen: uT.uFogDen,
      uSun: { value: sunDir }, uFogCol: { value: fogCol }
    };
    var waterMat = new THREE.ShaderMaterial({ uniforms: uW, vertexShader: WATER_VS, fragmentShader: WATER_FS,
      transparent: true, depthWrite: false });
    disposables.push(waterMat);
    var water = new THREE.Mesh(wGeo, waterMat);
    water.position.y = WATER_TOP; water.renderOrder = 2;
    scene.add(water);

    // ---- пыль (соль/песок в воздухе) ----
    var dustN = lite ? 350 : 1400;
    var dPos = new Float32Array(dustN * 3), dSeed = new Float32Array(dustN);
    for (var i = 0; i < dustN; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * PW;
      dPos[i * 3 + 1] = 0.15 + Math.random() * 2.2;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * PH;
      dSeed[i] = Math.random();
    }
    var dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
    dGeo.setAttribute("aSeed", new THREE.BufferAttribute(dSeed, 1));
    disposables.push(dGeo);
    var uD = { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uW: { value: PW }, uOp: { value: 0 } };
    var dustMat = new THREE.ShaderMaterial({ uniforms: uD, vertexShader: DUST_VS, fragmentShader: DUST_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    disposables.push(dustMat);
    var dust = new THREE.Points(dGeo, dustMat); dust.renderOrder = 3; dust.frustumCulled = false;
    scene.add(dust);

    // ---- данные рельефа: NDVI → высота, береговая линия 1977 → маска моря ----
    var hgt = null, hW = 0, hH = 0;
    function sampleH(u, v) {
      if (!hgt) return 0;
      var x = clamp(u, 0, 1) * (hW - 1), y = clamp(v, 0, 1) * (hH - 1);
      var x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, hW - 1), y1 = Math.min(y0 + 1, hH - 1);
      var fx = x - x0, fy = y - y0;
      var a = hgt[y0 * hW + x0], b = hgt[y0 * hW + x1], c = hgt[y1 * hW + x0], d = hgt[y1 * hW + x1];
      return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
    }
    var liftT = 0, dataReady = false;
    var pending = 2, ndviImg = null, shoreImg = null;
    function onDataImg() { if (--pending === 0) setTimeout(buildData, 30); }
    (function () {
      var a = new Image(); a.onload = function () { ndviImg = a; onDataImg(); }; a.onerror = onDataImg;
      var s1 = texSrc("ndvi2025", "data/ndvi/2025.png"); if (s1) a.src = s1; else onDataImg();
      var b = new Image(); b.onload = function () { shoreImg = b; onDataImg(); }; b.onerror = onDataImg;
      var s2 = texSrc("shore1977", "data/shore1977.png"); if (s2) b.src = s2; else onDataImg();
    })();

    function buildData() {
      if (dead) return;
      var dw = lite ? 484 : 968, dh = Math.round(dw * IMG_H / IMG_W), N = dw * dh, k;
      var cv = document.createElement("canvas"); cv.width = dw; cv.height = dh;
      var cx = cv.getContext("2d", { willReadFrequently: true });
      var H = new Float32Array(N), SB = new Float32Array(N);
      try {
        if (ndviImg) {
          cx.drawImage(ndviImg, 0, 0, dw, dh);
          var nd = cx.getImageData(0, 0, dw, dh).data;
          for (k = 0; k < N; k++) {
            var a = Math.min(nd[k * 4 + 3] / 230, 1);
            SB[k] = a;
            H[k] = a < 0.02 ? 0 : Math.pow(decodeNdvi(nd[k * 4], nd[k * 4 + 1], nd[k * 4 + 2]), 2.2) * a;
          }
        }
      } catch (e) { /* tainted (file:// без tex.js) — рельеф останется плоским */ }
      boxBlur(H, dw, dh, lite ? 2 : 4); boxBlur(H, dw, dh, lite ? 2 : 3);

      // маска моря 1977: заливка (4-связная) внутри береговой линии, затравки — центры участков 5×5 км
      var SEA = new Uint8Array(N), BAR = new Uint8Array(N), seaOK = false;
      try {
        if (shoreImg && D.bounds && D.cells) {
          cx.clearRect(0, 0, dw, dh);
          cx.drawImage(shoreImg, 0, 0, dw, dh);
          var sd = cx.getImageData(0, 0, dw, dh).data;
          for (k = 0; k < N; k++) BAR[k] = sd[k * 4 + 3];
          var stack = new Int32Array(N), sp = 0, filled = 0;
          D.cells.forEach(function (c) {
            var uv = lonlatToUV((c.b[0][1] + c.b[1][1]) / 2, (c.b[0][0] + c.b[1][0]) / 2);
            var px = Math.round(uv[0] * (dw - 1)), py = Math.round(uv[1] * (dh - 1)), q = py * dw + px;
            if (px >= 0 && py >= 0 && px < dw && py < dh && BAR[q] <= 8 && !SEA[q]) { SEA[q] = 1; stack[sp++] = q; filled++; }
          });
          while (sp > 0) {
            var q = stack[--sp], x = q % dw, y = (q - x) / dw;
            if (x > 0 && !SEA[q - 1] && BAR[q - 1] <= 8) { SEA[q - 1] = 1; stack[sp++] = q - 1; filled++; }
            if (x < dw - 1 && !SEA[q + 1] && BAR[q + 1] <= 8) { SEA[q + 1] = 1; stack[sp++] = q + 1; filled++; }
            if (y > 0 && !SEA[q - dw] && BAR[q - dw] <= 8) { SEA[q - dw] = 1; stack[sp++] = q - dw; filled++; }
            if (y < dh - 1 && !SEA[q + dw] && BAR[q + dw] <= 8) { SEA[q + dw] = 1; stack[sp++] = q + dw; filled++; }
          }
          var fr = filled / N;
          seaOK = fr > 0.15 && fr < 0.9;    // защита от «протечки» заливки
        }
      } catch (e) { seaOK = false; }

      var mc = document.createElement("canvas"); mc.width = dw; mc.height = dh;
      var mx = mc.getContext("2d");
      var id = mx.createImageData(dw, dh), md = id.data;
      for (k = 0; k < N; k++) {
        var sea = seaOK ? (SEA[k] || BAR[k] > 8 ? 255 : 0) : Math.round(SB[k] * 255);
        md[k * 4] = sea; md[k * 4 + 1] = Math.round(SB[k] * 255); md[k * 4 + 2] = BAR[k]; md[k * 4 + 3] = 255;
      }
      mx.putImageData(id, 0, 0);
      maskTex.image = mc; maskTex.needsUpdate = true;
      maskTex.minFilter = THREE.LinearMipmapLinearFilter; maskTex.magFilter = THREE.LinearFilter;
      maskTex.anisotropy = Math.min(8, maxAniso);

      hgt = H; hW = dw; hH = dh;
      var pos = geo.attributes.position, uvA = geo.attributes.uv;
      for (k = 0; k < pos.count; k++) {
        pos.setY(k, sampleH(uvA.getX(k), 1 - uvA.getY(k)) * HMAX);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      placePins();
      dataReady = true; dirty = true;
    }

    // ---- координаты ----
    var B = D.bounds || [[45.3, 59.6], [46.3, 61.6]];
    var yN = mercY(B[1][0]), yS = mercY(B[0][0]);
    function lonlatToUV(lon, lat) {
      return [(lon - B[0][1]) / (B[1][1] - B[0][1]), (yN - mercY(lat)) / (yN - yS)];
    }

    // ---- маяки 6 участков ----
    var glowTex = glowTexture(THREE); disposables.push(glowTex);
    var beamGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 12, 1, true); beamGeo.translate(0, 0.5, 0);
    var headGeo = new THREE.SphereGeometry(0.045, 16, 12);
    var ringGeo = new THREE.RingGeometry(0.82, 1, 64); ringGeo.rotateX(-Math.PI / 2);
    var hitGeo = new THREE.CylinderGeometry(0.28, 0.28, 1, 8); hitGeo.translate(0, 0.5, 0);
    disposables.push(beamGeo, headGeo, ringGeo, hitGeo);
    var hitMat = new THREE.MeshBasicMaterial({ visible: false }); disposables.push(hitMat);
    var cellById = {};
    (D.cells || []).forEach(function (c) { cellById[c.id] = c; });
    var pins = [];
    var pinGroup = new THREE.Group(); scene.add(pinGroup);
    (D.featured || []).forEach(function (f, idx) {
      var c = cellById[f.id]; if (!c) return;
      var uv = lonlatToUV((c.b[0][1] + c.b[1][1]) / 2, (c.b[0][0] + c.b[1][0]) / 2);
      var g = new THREE.Group();
      g.position.set((uv[0] - 0.5) * PW, 0, (uv[1] - 0.5) * PH);
      var bm = new THREE.ShaderMaterial({
        uniforms: { uCol: { value: accCol }, uOp: { value: 0 }, uHot: { value: 0 }, uTime: uD.uTime },
        vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false
      });
      var beam = new THREE.Mesh(beamGeo, bm); beam.renderOrder = 4;
      var headM = new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0, toneMapped: false });
      var head = new THREE.Mesh(headGeo, headM); head.renderOrder = 5;
      var sm = new THREE.SpriteMaterial({ map: glowTex, color: ACC, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      var halo = new THREE.Sprite(sm); halo.scale.set(0.5, 0.5, 0.5); halo.renderOrder = 5;
      var rings = [0, 1].map(function () {
        var rm = new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0, depthWrite: false,
          blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
        var r = new THREE.Mesh(ringGeo, rm); r.renderOrder = 4; g.add(r); disposables.push(rm); return r;
      });
      var hit = new THREE.Mesh(hitGeo, hitMat); hit.scale.y = BEAM + 0.3; hit.userData.id = f.id;
      g.add(beam, head, halo, hit);
      pinGroup.add(g);
      disposables.push(bm, headM, sm);

      var lb = document.createElement("button");
      lb.type = "button"; lb.className = "sx3d-pin";
      lb.innerHTML = '<span class="sx3d-pin-n"></span><span class="sx3d-pin-id"></span>';
      lb.children[0].textContent = "0" + (idx + 1);
      lb.children[1].textContent = f.id;
      lb.setAttribute("aria-label", tr("sx3d_pick", { id: f.id }));
      lb.addEventListener("click", function (ev) { ev.preventDefault(); ev.stopPropagation(); onPick(f.id); });
      lb.addEventListener("mouseenter", function () { hotId = f.id; dirty = true; });
      lb.addEventListener("mouseleave", function () { if (hotId === f.id) hotId = null; dirty = true; });
      labelsEl.appendChild(lb);
      pins.push({ id: f.id, idx: idx, u: uv[0], v: uv[1], g: g, beam: beam, bm: bm, head: head, headM: headM,
        halo: halo, rings: rings, hit: hit, lb: lb, ground: 0, hot: 0, shown: -1 });
    });
    function placePins() {
      pins.forEach(function (p) { p.ground = sampleH(p.u, p.v) * HMAX; p.g.position.y = p.ground; });
    }
    var hotId = null;

    // ---- камера ----
    var tgt = new THREE.Vector3(), tmpV = new THREE.Vector3();
    var view = { w: 1, h: 1, aspect: 1 };
    var ptr = { x: 0, y: 0, sx: 0, sy: 0 }, drag = { az: 0, pol: 0, saz: 0, spol: 0, on: false, x0: 0, y0: 0, moved: 0 };
    function cameraAt(p, t) {
      var e = smooth(p);
      var asp = view.aspect, vf = camera.fov * Math.PI / 360, tv = Math.tan(vf);
      // старт: почти сверху, вся карта в кадре; финал: низкий драматичный ракурс
      var r0 = Math.max(PH / 2 / tv * 1.3, PW / 2 / (tv * asp) * 1.05);
      r0 = Math.min(r0, 30);
      var r1 = 10.8 * (asp < 1 ? Math.min(1.9, 1.15 / asp) : 1);
      var radius = lerp(r0, r1, e);
      var pol = lerp(0.16, 1.06, e);
      var az = lerp(0.0, 0.5, e);
      tgt.set(lerp(0, -0.6, e), lerp(0, 0.15, e), lerp(0.15, -0.9, e));
      if (!reduce) {
        az += Math.sin(t * 0.09) * 0.07 + ptr.sx * 0.07;
        pol += Math.sin(t * 0.13 + 1.3) * 0.02 + ptr.sy * 0.035 * e;
        tgt.x += Math.sin(t * 0.05) * 0.18 * e;
        radius *= 1 + Math.sin(t * 0.07 + 0.5) * 0.015;
      }
      az += drag.az; pol = clamp(pol + drag.pol, 0.08, 1.32);
      var sp = Math.sin(pol);
      camera.position.set(tgt.x + radius * sp * Math.sin(az), tgt.y + radius * Math.cos(pol), tgt.z + radius * sp * Math.cos(az));
      camera.lookAt(tgt);
    }

    // ---- ввод ----
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var hitList = pins.map(function (p) { return p.hit; });
    function pickAt(cx, cy) {
      var r = canvas.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var h = ray.intersectObjects(hitList, false);
      return h.length ? h[0].object.userData.id : null;
    }
    function onDown(e) {
      if (e.pointerType !== "mouse" || e.button !== 0) { drag.x0 = e.clientX; drag.y0 = e.clientY; drag.moved = 0; return; }
      drag.on = true; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.saz = drag.az; drag.spol = drag.pol; drag.moved = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
      root.classList.add("is-drag");
    }
    function onMove(e) {
      var r = canvas.getBoundingClientRect();
      if (e.pointerType === "mouse") {
        ptr.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
        ptr.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      }
      if (drag.on) {
        var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
        drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
        drag.az = clamp(drag.saz - dx * 0.005, -1.2, 1.2);
        drag.pol = clamp(drag.spol - dy * 0.003, -0.5, 0.35);
        dirty = true;
      } else if (e.pointerType === "mouse") {
        var id = pickAt(e.clientX, e.clientY);
        if (id !== hotId) { hotId = id; dirty = true; }
        canvas.style.cursor = id ? "pointer" : "";
      }
    }
    function onUp(e) {
      var wasDrag = drag.on; drag.on = false; root.classList.remove("is-drag");
      var moved = wasDrag ? drag.moved : Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0);
      if (moved < 6) { var id = pickAt(e.clientX, e.clientY); if (id) onPick(id); }
    }
    function onLeave() { ptr.x = 0; ptr.y = 0; if (!drag.on && hotId) { hotId = null; dirty = true; } }
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", function () { drag.on = false; root.classList.remove("is-drag"); });

    // ---- размеры ----
    function resize() {
      if (dead) return;
      var w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      if (w === view.w && h === view.h) return;
      view.w = w; view.h = h; view.aspect = w / h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      renderer.setSize(w, h, false);
      uD.uPR.value = renderer.getPixelRatio() * (h / 800);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      dirty = true;
    }
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { resize(); }); ro.observe(el); }
    window.addEventListener("resize", resize);

    // ---- цикл отрисовки: только когда виден ----
    var onScreen = true, tabVisible = !document.hidden, lost = false, raf = 0, last = 0, clock = 0;
    var sP = 0, wCls = 0, wPot = 0;
    var io = null;
    if (window.IntersectionObserver) {
      io = new IntersectionObserver(function (en) { onScreen = en[en.length - 1].isIntersecting; kick(); }, { threshold: 0 });
      io.observe(el);
    }
    function onVis() { tabVisible = !document.hidden; last = 0; kick(); }
    document.addEventListener("visibilitychange", onVis);
    function kick() {
      if (dead || lost) return;
      if (onScreen && tabVisible) { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    function frame(now) {
      raf = 0;
      if (dead || lost || !onScreen || !tabVisible) return;
      raf = requestAnimationFrame(frame);
      var dt = last ? Math.min((now - last) / 1000, 0.25) : 0.016; last = now;
      var busy = false;
      // сглаживание прогресса и режимов
      var tp = state.p;
      if (reduce) sP = tp; else { sP += (tp - sP) * (1 - Math.exp(-dt * 5)); if (Math.abs(tp - sP) < 1e-4) sP = tp; }
      if (sP !== tp) busy = true;
      var tc = state.mode === "classes" ? 1 : 0, tq = state.mode === "pot" ? 1 : 0;
      var km = reduce ? 1 : 1 - Math.exp(-dt * 4);
      wCls += (tc - wCls) * km; wPot += (tq - wPot) * km;
      if (Math.abs(tc - wCls) < 1e-3) wCls = tc; else busy = true;
      if (Math.abs(tq - wPot) < 1e-3) wPot = tq; else busy = true;
      if (rgbReady && revealT < 1) { revealT = reduce ? 1 : Math.min(1, revealT + dt / 1.4); busy = true; }
      if (dataReady && liftT < 1) { liftT = reduce ? 1 : Math.min(1, liftT + dt / 2.2); busy = true; }
      ptr.sx += (ptr.x - ptr.sx) * (1 - Math.exp(-dt * 3));
      ptr.sy += (ptr.y - ptr.sy) * (1 - Math.exp(-dt * 3));
      if (!reduce) clock += dt;
      var animate = !reduce || busy || dirty || drag.on;
      pins.forEach(function (p) {
        var th = hotId === p.id ? 1 : 0;
        p.hot += (th - p.hot) * (reduce ? 1 : 1 - Math.exp(-dt * 10));
        if (Math.abs(th - p.hot) > 1e-3) animate = true; else p.hot = th;
      });
      if (!animate) return;
      dirty = false;

      var rv = smooth(revealT), lift = smooth(liftT);
      uT.uCls.value = wCls; uT.uPot.value = wPot;
      uT.uReveal.value = rv; uT.uLift.value = lift;
      uT.uTime.value = uW.uTime.value = uD.uTime.value = clock;
      // вода: от уровня «1977» вниз под рельеф
      var wp = smooth(clamp(sP / 0.72, 0, 1));
      var lvl = lerp(WATER_TOP, WATER_LOW, wp);
      water.position.y = lvl; uT.uWater.value = lvl;
      uW.uAlpha.value = rv * (1 - smooth(clamp((sP - 0.8) / 0.2, 0, 1)) * 0.5);
      uT.uShore.value = (0.12 + 0.88 * smooth(clamp((sP - 0.3) / 0.45, 0, 1))) * rv;
      uD.uOp.value = rv * lerp(0.35, 1, smooth(clamp((sP - 0.4) / 0.5, 0, 1)));
      cameraAt(sP, clock);

      // маяки
      pins.forEach(function (p, i) {
        var a = rv * (0.3 + 0.7 * smooth(clamp((sP - 0.35 - i * 0.04) / 0.3, 0, 1)));
        var gy = p.ground * lift;
        p.g.position.y = gy;
        var top = BEAM * a * (1 + p.hot * 0.12);
        p.beam.scale.y = Math.max(top, 0.001);
        p.bm.uniforms.uOp.value = a; p.bm.uniforms.uHot.value = p.hot;
        p.head.position.y = top; p.halo.position.y = top;
        p.headM.opacity = a;
        var hs = (0.45 + 0.25 * p.hot + (reduce ? 0 : 0.05 * Math.sin(clock * 2.4 + i))) * (0.5 + 0.5 * a);
        p.halo.scale.set(hs, hs, hs);
        p.halo.material.opacity = a * (0.8 + 0.2 * p.hot);
        p.rings.forEach(function (r, j) {
          var ph = reduce ? 0.5 + j * 0.25 : (clock * 0.45 + j * 0.5 + i * 0.13) % 1;
          var s = 0.06 + ph * (0.34 + 0.1 * p.hot);
          r.scale.set(s, 1, s); r.position.y = 0.02;
          r.material.opacity = a * (1 - ph) * 0.85;
        });
      });

      renderer.render(scene, camera);

      // HTML-метки поверх канваса (с простым расталкиванием, чтобы соседние не слипались)
      var placed = [];
      pins.forEach(function (p) {
        tmpV.set(p.g.position.x, p.g.position.y + p.head.position.y + 0.06, p.g.position.z).project(camera);
        var vis = tmpV.z < 1 && tmpV.x > -1.1 && tmpV.x < 1.1 && tmpV.y > -1.1 && tmpV.y < 1.15 && rv > 0.3;
        if (!vis) { if (p.shown !== 0) { p.lb.classList.remove("on"); p.shown = 0; } return; }
        placed.push({ p: p, x: (tmpV.x * 0.5 + 0.5) * view.w, y: (-tmpV.y * 0.5 + 0.5) * view.h, lift: 0 });
      });
      placed.sort(function (a, b) { return b.y - a.y; });
      var LW = view.w < 600 ? 50 : 78, LH = 26;
      for (var a = 0; a < placed.length; a++) {
        for (var b = 0; b < a; b++) {
          var A = placed[a], Bp = placed[b];
          if (Math.abs(A.x - Bp.x) < LW && Math.abs((A.y - A.lift) - (Bp.y - Bp.lift)) < LH) {
            A.lift = A.y - (Bp.y - Bp.lift) + LH;   // поднять A над B
          }
        }
      }
      placed.forEach(function (q) {
        var p = q.p;
        p.lb.style.transform = "translate3d(" + q.x.toFixed(1) + "px," + (q.y - q.lift).toFixed(1) + "px,0) translate(-50%,-100%)";
        p.lb.style.setProperty("--lead", (15 + q.lift).toFixed(0) + "px");
        p.lb.classList.toggle("hot", p.hot > 0.5);
        if (p.shown !== 1) { p.lb.classList.add("on"); p.shown = 1; }
      });
    }

    // ---- потеря контекста ----
    function onLost(e) { e.preventDefault(); lost = true; if (raf) { cancelAnimationFrame(raf); raf = 0; } fallbackImg.hidden = false; root.classList.add("is-lost"); }
    function onRestored() { lost = false; fallbackImg.hidden = true; root.classList.remove("is-lost"); dirty = true; maskTex.needsUpdate = !!maskTex.image; kick(); }
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);

    resize();
    kick();

    function relabel() {
      relabelBase();
      pins.forEach(function (p) { p.lb.setAttribute("aria-label", tr("sx3d_pick", { id: p.id })); });
    }

    return {
      setProgress: function (p) { var v = clamp(+p || 0, 0, 1); if (v !== state.p) { state.p = v; dirty = true; } },
      setMode: function (m) {
        if (m === "potential") m = "pot";
        if (m !== "classes" && m !== "pot") m = "rgb";
        if (m !== state.mode) { state.mode = m; dirty = true; root.setAttribute("data-mode", m); }
      },
      resize: function () { view.w = -1; resize(); },
      relabel: relabel,
      dispose: function () {
        if (dead) return; dead = true;
        if (raf) cancelAnimationFrame(raf); raf = 0;
        if (io) io.disconnect(); if (ro) ro.disconnect();
        window.removeEventListener("resize", resize);
        document.removeEventListener("visibilitychange", onVis);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
        try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
        if (root.parentNode) root.parentNode.removeChild(root);
        el.classList.remove("sx3d");
      },
      get isStatic() { return false; }
    };
  }

  window.SX3D = { mount: mount, version: "1.0" };
})();
