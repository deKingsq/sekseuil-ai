/* SEKSEUIL AI — 3D-диорама Аральского моря 1977–2025 (three.js r158 UMD, работает через file://).
   API:  var ctl = SXAral.mount(el, { TL: window.TIMELAPSE });   // null, если WebGL недоступен
         ctl.setProgress(p)  — p∈[0,1] → кадр f = p*(N-1), текстура плавно смешивает кадры floor(f) и floor(f)+1
         ctl.resize()  ctl.relabel()  ctl.dispose()  ctl.isStatic  ctl.stats (площадь воды по нашей классификации)
   Честность: рельеф условный. Для каждого пикселя считаем, во скольких из 11 кадров Landsat он был водой
   (тёмные сине-зелёные пиксели), глубина чаши = это число (сглаженное). Это не батиметрия.
   Текстуры — data: URI из data/tl-tex.js (pipeline/07_tl_textures.ps1). */
(function () {
  "use strict";

  var I18N = {
    ru: { aral_cap: "Рельеф условный: чем дольше в точке держалась вода в 1977–2025 гг., тем она глубже. Снимки — Landsat (NASA/USGS)." },
    kk: { aral_cap: "Бедер шартты: 1977–2025 жж. нүктеде су неғұрлым ұзақ тұрса, соғұрлым тереңірек. Суреттер — Landsat (NASA/USGS)." }
  };
  function regI18n() { try { if (window.SX && window.SX.addI18n) window.SX.addI18n(I18N); } catch (e) {} }
  regI18n();
  function tr(key, vars) {
    var s = null;
    try { if (window.SX && window.SX.t) s = window.SX.t(key, vars); } catch (e) {}
    if (!s || s === key) s = I18N.ru[key] || key;
    return s;
  }

  var BG = 0x070807, ACC = 0xd4ff3a;
  var SW = 10;                 // ширина плиты (мировые единицы); глубина — по пропорциям снимка
  var THICK = 0.9;             // толщина плиты
  var KDEPTH = 0.62;           // глубина чаши при «вода во всех кадрах»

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

  function boxBlur(a, w, h, r) {
    var tmp = new Float32Array(a.length), x, y, s, n = 2 * r + 1;
    for (y = 0; y < h; y++) {
      var row = y * w; s = 0;
      for (x = -r; x <= r; x++) s += a[row + clamp(x, 0, w - 1)];
      for (x = 0; x < w; x++) { tmp[row + x] = s / n; s += a[row + Math.min(x + r + 1, w - 1)] - a[row + Math.max(x - r, 0)]; }
    }
    for (x = 0; x < w; x++) {
      s = 0;
      for (y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
      for (y = 0; y < h; y++) { a[y * w + x] = s / n; s += tmp[Math.min(y + r + 1, h - 1) * w + x] - tmp[Math.max(y - r, 0) * w + x]; }
    }
  }

  // вода на снимке: тёмный сине-зелёный пиксель (зелёный и синий заметно выше красного), не «нет данных»
  function isWater(r, g, b) {
    if (r + g + b < 12) return -1;                 // нет данных
    var lum = 0.3 * r + 0.59 * g + 0.11 * b;
    return (g - r > 4 && b - r > -4 && lum < 160) ? 1 : 0;
  }

  // ---------------- шейдеры ----------------
  var NOISE = [
    "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }",
    "float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);",
    "  return mix(mix(hash(i), hash(i+vec2(1.,0.)), u.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), u.x), u.y); }"
  ].join("\n");

  var TOP_VS = [
    "uniform float uLift;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
    "void main(){ vUv = uv; vec3 p = position; p.y *= uLift;",
    "  vN = normalize(mix(vec3(0.,1.,0.), normal, uLift));",
    "  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * wp; }"
  ].join("\n");

  var TOP_FS = [
    "uniform sampler2D tA, tB, tM0, tM1, tM2;",
    "uniform float uT, uTime, uReveal, uShore;",
    "uniform vec4 uW0, uW1, uW2;",
    "uniform vec3 uSun, uGlint, uFogCol, uAcc;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vW;",
    NOISE,
    "float wav(vec2 p){ float t = uTime;",
    "  return noise(p*1.4 + vec2(t*.16, t*.09))*.6 + noise(p*3.3 - vec2(t*.21, -t*.12))*.3 + noise(p*7.5 + t*.3)*.1; }",
    "void main(){",
    "  vec3 cA = texture2D(tA, vUv).rgb, cB = texture2D(tB, vUv).rgb;",
    // «нет данных» (чёрные пиксели) в одном кадре — берём другой
    "  float nA = step(.006, dot(cA, vec3(1.))), nB = step(.006, dot(cB, vec3(1.)));",
    "  float t = nA < .5 ? 1. : (nB < .5 ? 0. : uT);",
    "  vec3 alb = mix(cA, cB, t);",
    "  vec4 m2 = texture2D(tM2, vUv);",
    "  float water = dot(texture2D(tM0, vUv), uW0) + dot(texture2D(tM1, vUv), uW1) + dot(m2, uW2);",
    "  water = smoothstep(.25, .75, water);",
    "  vec3 n = normalize(vN);",
    "  float dif = max(dot(n, uSun), 0.);",
    "  vec3 lit = alb * (vec3(.30,.33,.38) * (.6 + .4 * n.y) + vec3(1.05,.98,.9) * dif * 1.05);",
    // живая вода: рябь, френель, блики
    "  vec2 q = vW.xz; float e = .02;",
    "  float dx = wav(q + vec2(e,0.)) - wav(q - vec2(e,0.));",
    "  float dz = wav(q + vec2(0.,e)) - wav(q - vec2(0.,e));",
    "  vec3 nw = normalize(vec3(-dx * .22, 2. * e, -dz * .22));",
    "  vec3 V = normalize(cameraPosition - vW);",
    "  vec3 R = reflect(-V, nw);",
    "  float fres = pow(1. - max(dot(nw, V), 0.), 4.);",
    "  vec3 sky = mix(vec3(.02,.06,.11), vec3(.12,.30,.48), pow(1. - max(R.y, 0.), 3.));",
    "  float sp = max(dot(R, uGlint), 0.);",
    "  float spec = pow(sp, 500.) * 1.1 + pow(sp, 60.) * .05;",
    "  float gl = smoothstep(.7, .95, wav(q * .7 + 3.1)) * .025;",
    "  vec3 wcol = alb * (.78 + .22 * dif) + sky * (.10 + .55 * fres) + vec3(1.,.96,.88) * spec + vec3(.3,.7,.9) * gl;",
    "  lit = mix(lit, wcol, water);",
    // контур берега 1977 года
    "  lit += uAcc * m2.a * uShore * .55;",
    "  #ifdef TONE_MAPPING",
    "  lit = toneMapping(lit);",
    "  #endif",
    "  lit = mix(uFogCol, lit, uReveal);",
    "  gl_FragColor = vec4(lit, 1.);",
    "  #include <colorspace_fragment>",
    "}"
  ].join("\n");

  var WALL_VS = [
    "uniform float uLift; attribute float aTop;",
    "varying vec3 vW; varying vec3 vN; varying float vTop; varying float vY0;",
    "void main(){ vec3 p = position; if (aTop > .5) p.y *= uLift;",
    "  vTop = aTop; vY0 = p.y; vN = normalize(mat3(modelMatrix) * normal);",
    "  vec4 wp = modelMatrix * vec4(p, 1.); vW = wp.xyz;",
    "  gl_Position = projectionMatrix * viewMatrix * wp; }"
  ].join("\n");

  var WALL_FS = [
    "uniform float uReveal, uThick; uniform vec3 uSun, uFogCol, uAcc;",
    "varying vec3 vW; varying vec3 vN; varying float vTop; varying float vY0;",
    NOISE,
    "void main(){",
    "  float y = vW.y;",
    "  float along = vW.x + vW.z;",
    "  float wob = noise(vec2(along * 1.3, y * 3.)) * .06 + noise(vec2(along * 5., y * 9.)) * .02;",
    "  float s = (y + wob) * 9.;",
    "  float band = fract(s); float id = floor(s);",
    "  float h = hash(vec2(id, 3.7));",
    // слои: песок, глина, соль, тёмный грунт
    "  vec3 sand = vec3(.52,.38,.21), clay = vec3(.30,.18,.10), salt = vec3(.70,.66,.58), dark = vec3(.12,.09,.06);",
    "  vec3 c = h < .35 ? sand : h < .6 ? clay : h < .75 ? salt * .85 : mix(sand, dark, .5);",
    "  c *= .82 + .18 * noise(vec2(along * 18., y * 40.));",
    "  c *= mix(.8, 1.06, smoothstep(.0, .08, band) * smoothstep(1., .92, band));",
    "  float depth01 = clamp((-y) / uThick, 0., 1.2);",
    "  c *= mix(1., .28, smoothstep(.0, 1., depth01));",          // ниже — темнее
    "  vec3 n = normalize(vN);",
    "  float dif = max(dot(n, uSun), 0.);",
    "  vec3 lit = c * (.5 + .95 * dif);",
    
    "  float lip = smoothstep(.97, 1., vTop);",
    "  lit = mix(lit, lit * 1.5 + vec3(.05), lip * .6);",
    "  #ifdef TONE_MAPPING",
    "  lit = toneMapping(lit);",
    "  #endif",
    "  lit = mix(uFogCol, lit, uReveal);",
    "  gl_FragColor = vec4(lit, 1.);",
    "  #include <colorspace_fragment>",
    "}"
  ].join("\n");

  var FLOOR_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  var FLOOR_FS = [
    "uniform float uOp; uniform vec2 uAsp; varying vec2 vUv;",
    "void main(){ vec2 c = (vUv - .5) * 2.;",
    "  float d = length(c * uAsp);",
    "  float glow = smoothstep(1., .15, d);",
    "  float shadow = smoothstep(.55, .0, d);",
    "  vec3 col = vec3(.16,.13,.08) * glow * .5 + vec3(.05,.11,.06) * smoothstep(1., .4, d) * .25;",
    "  float a = (glow * .55 + shadow * .35) * uOp;",
    "  gl_FragColor = vec4(col * (1. - shadow * .8), a);",
    "}"
  ].join("\n");

  function mount(el, opts) {
    opts = opts || {};
    regI18n();
    var TL = opts.TL || window.TIMELAPSE;
    if (!TL || !TL.frames || TL.frames.length < 2) return null;
    var THREE = window.THREE;
    var TEX = window.SX_TLTEX || {};
    var frames = TL.frames.slice(0, 11), N = frames.length;   // маски упакованы под ≤ 11 кадров
    var fileOK = location.protocol !== "file:";
    function srcOf(fr) { return TEX[String(fr.year)] || (fileOK ? fr.file : null); }
    if (!THREE || !webglOK()) return null;
    for (var i0 = 0; i0 < N; i0++) if (!srcOf(frames[i0])) return null;   // с диска без tl-tex.js WebGL не загрузит картинки

    var reduce = false, lite = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    try { lite = Math.min(el.clientWidth || window.innerWidth, window.innerHeight) < 600 || window.matchMedia("(pointer: coarse)").matches; } catch (e) {}

    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: !lite, alpha: false, powerPreference: "high-performance" }); }
    catch (e) { return null; }

    el.classList.add("sxaral");
    var root = document.createElement("div"); root.className = "sxaral-root"; el.appendChild(root);
    var canvas = renderer.domElement; canvas.className = "sxaral-canvas"; root.appendChild(canvas);
    var vig = document.createElement("div"); vig.className = "sxaral-vignette"; root.appendChild(vig);
    var cap = document.createElement("p"); cap.className = "sxaral-cap"; root.appendChild(cap);
    function relabel() { cap.textContent = tr("aral_cap"); }
    relabel();

    var dprCap = lite ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    if ("outputColorSpace" in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(BG, 1);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(BG);
    var camera = new THREE.PerspectiveCamera(lite ? 38 : 30, 1, 0.1, 200);
    var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
    var disposables = [];
    var dead = false, dirty = true;

    var IW = 868, IH = 766;          // уточняется по первой загруженной картинке
    var SD = SW * IH / IW;
    var sunDir = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();
    var fogCol = new THREE.Color(BG), accCol = new THREE.Color(ACC);

    // ---- текстуры кадров ----
    var texs = [], imgs = [], loaded = 0;
    frames.forEach(function (fr, i) {
      var t = new THREE.Texture();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(lite ? 4 : 12, maxAniso);
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      texs.push(t); disposables.push(t);
      var im = new Image();
      im.onload = function () {
        if (dead) return;
        t.image = im; t.needsUpdate = true; imgs[i] = im; dirty = true;
        if (++loaded === N) setTimeout(buildData, 20);
      };
      im.onerror = function () { if (++loaded === N) setTimeout(buildData, 20); };
      im.src = srcOf(fr);
    });
    function maskTex() { var t = new THREE.Texture(); disposables.push(t); return t; }
    var tM = [maskTex(), maskTex(), maskTex()];

    // ---- верх плиты ----
    var segX = lite ? 170 : 340, segY = Math.round(segX * SD / SW);
    var topGeo = new THREE.PlaneGeometry(SW, SD, segX, segY); topGeo.rotateX(-Math.PI / 2);
    disposables.push(topGeo);
    var uTop = {
      tA: { value: texs[0] }, tB: { value: texs[1] }, tM0: { value: tM[0] }, tM1: { value: tM[1] }, tM2: { value: tM[2] },
      uT: { value: 0 }, uTime: { value: 0 }, uReveal: { value: 0 }, uShore: { value: 0 }, uLift: { value: 0 },
      uW0: { value: new THREE.Vector4(1, 0, 0, 0) }, uW1: { value: new THREE.Vector4() }, uW2: { value: new THREE.Vector4() },
      uSun: { value: sunDir }, uGlint: { value: new THREE.Vector3(0.25, 0.55, -0.8).normalize() }, uFogCol: { value: fogCol }, uAcc: { value: accCol }
    };
    var topMat = new THREE.ShaderMaterial({ uniforms: uTop, vertexShader: TOP_VS, fragmentShader: TOP_FS });
    disposables.push(topMat);
    var slab = new THREE.Group(); scene.add(slab);
    slab.add(new THREE.Mesh(topGeo, topMat));

    // ---- стенки (слои грунта) ----
    var uWall = { uLift: uTop.uLift, uReveal: uTop.uReveal, uThick: { value: THICK }, uSun: { value: sunDir }, uFogCol: { value: fogCol }, uAcc: { value: accCol } };
    var wallMat = new THREE.ShaderMaterial({ uniforms: uWall, vertexShader: WALL_VS, fragmentShader: WALL_FS });
    disposables.push(wallMat);
    var wallMesh = null;
    function buildWalls() {
      var pos = topGeo.attributes.position, cols = segX + 1, rows = segY + 1;
      var P = [], Nn = [], T = [], I = [];
      function edge(list, nx, nz) {
        var base = P.length / 3;
        list.forEach(function (k) {
          var x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
          P.push(x, y, z, x, -THICK, z); Nn.push(nx, 0, nz, nx, 0, nz); T.push(1, 0);
        });
        for (var j = 0; j < list.length - 1; j++) {
          var a = base + j * 2, b = a + 1, c = a + 2, d = a + 3;
          I.push(a, b, c, c, b, d);
        }
      }
      var k, n = [], s = [], w = [], e = [];
      for (k = 0; k < cols; k++) { n.push(k); s.push((rows - 1) * cols + k); }
      for (k = 0; k < rows; k++) { w.push(k * cols); e.push(k * cols + cols - 1); }
      edge(n, 0, -1); edge(s.reverse(), 0, 1); edge(w.reverse(), -1, 0); edge(e, 1, 0);
      // дно
      var bb = P.length / 3, hx = SW / 2, hz = SD / 2;
      P.push(-hx, -THICK, -hz, hx, -THICK, -hz, -hx, -THICK, hz, hx, -THICK, hz);
      Nn.push(0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0); T.push(0, 0, 0, 0);
      I.push(bb, bb + 1, bb + 2, bb + 2, bb + 1, bb + 3);
      var g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3));
      g.setAttribute("aTop", new THREE.Float32BufferAttribute(T, 1));
      g.setIndex(I);
      if (wallMesh) { wallMesh.geometry.dispose(); wallMesh.geometry = g; }
      else { wallMesh = new THREE.Mesh(g, wallMat); wallMat.side = THREE.DoubleSide; slab.add(wallMesh); }
    }
    buildWalls();

    // ---- «пол»: мягкая тень и тёплое свечение под плитой ----
    var floorGeo = new THREE.PlaneGeometry(SW * 2.2, SD * 2.2); floorGeo.rotateX(-Math.PI / 2); disposables.push(floorGeo);
    var uFloor = { uOp: { value: 0 }, uAsp: { value: new THREE.Vector2(1, SW / SD) } };
    var floorMat = new THREE.ShaderMaterial({ uniforms: uFloor, vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS,
      transparent: true, depthWrite: false, toneMapped: false });
    disposables.push(floorMat);
    var floor = new THREE.Mesh(floorGeo, floorMat); floor.position.y = -THICK - 0.55; floor.renderOrder = -1;
    slab.add(floor);

    // ---- данные: вода по кадрам → глубина чаши, маски для «живой» воды, контур 1977 ----
    var liftT = 0, dataReady = false, stats = { waterKm2: [] };
    function buildData() {
      if (dead) return;
      if (imgs[0]) { IW = imgs[0].naturalWidth || IW; IH = imgs[0].naturalHeight || IH; }
      var dw = lite ? Math.round(IW / 2) : IW, dh = Math.round(dw * IH / IW), NP = dw * dh, k, f;
      var cv = document.createElement("canvas"); cv.width = dw; cv.height = dh;
      var cx = cv.getContext("2d", { willReadFrequently: true });
      var wet = new Float32Array(NP), valid = new Float32Array(NP);
      var masks = [];
      // площадь пикселя на местности (Меркатор → км²) — для самопроверки классификации
      var B = TL.bounds, latC = (B[0][0] + B[1][0]) / 2;
      var R = 6378.137, mx = (B[1][1] - B[0][1]) * Math.PI / 180 * R / dw, my = (mercY(B[1][0]) - mercY(B[0][0])) * R / dh;
      var pxKm2 = mx * my * Math.pow(Math.cos(latC * Math.PI / 180), 2);
      for (f = 0; f < N; f++) {
        var m = new Uint8Array(NP); masks.push(m);
        if (!imgs[f]) { stats.waterKm2.push(null); continue; }
        try {
          cx.clearRect(0, 0, dw, dh); cx.drawImage(imgs[f], 0, 0, dw, dh);
          var d = cx.getImageData(0, 0, dw, dh).data, cnt = 0;
          for (k = 0; k < NP; k++) {
            var w = isWater(d[k * 4], d[k * 4 + 1], d[k * 4 + 2]);
            if (w < 0) { m[k] = f > 0 ? masks[f - 1][k] : 0; continue; }   // нет данных: как в прошлом кадре
            valid[k]++;
            if (w) { m[k] = 255; wet[k]++; cnt++; }
          }
          stats.waterKm2.push(Math.round(cnt * pxKm2));
        } catch (e) { stats.waterKm2.push(null); }
      }
      // глубина = доля кадров с водой (сглаженная)
      var H = new Float32Array(NP);
      for (k = 0; k < NP; k++) H[k] = valid[k] ? wet[k] / valid[k] : 0;
      var r = lite ? 3 : 6;
      boxBlur(H, dw, dh, r); boxBlur(H, dw, dh, r); boxBlur(H, dw, dh, Math.max(1, r >> 1));
      // контур 1977 (кадр 0): вода, у которой есть соседи-суша
      var m0 = masks[0], shore = new Uint8Array(NP);
      for (var y = 1; y < dh - 1; y++) for (var x = 1; x < dw - 1; x++) {
        k = y * dw + x;
        if (m0[k] && (!m0[k - 1] || !m0[k + 1] || !m0[k - dw] || !m0[k + dw])) shore[k] = 255;
      }
      // упаковка масок кадров 0..10 + контур 1977 (канал 11 = tM2.a) в 3 RGBA DataTexture
      // (DataTexture, а не canvas: в canvas альфа премультиплицируется и портит RGB)
      for (var t = 0; t < 3; t++) {
        var dd = new Uint8Array(NP * 4);
        for (k = 0; k < NP; k++) {
          for (var ch = 0; ch < 4; ch++) {
            var fi = t * 4 + ch;
            dd[k * 4 + ch] = fi === 11 ? shore[k] : (fi < N ? masks[fi][k] : 0);
          }
        }
        var dt = new THREE.DataTexture(dd, dw, dh, THREE.RGBAFormat);
        dt.flipY = true; setMask(t, dt);
      }
      // рельеф
      var pos = topGeo.attributes.position, uvA = topGeo.attributes.uv;
      for (k = 0; k < pos.count; k++) {
        var u = uvA.getX(k), v = 1 - uvA.getY(k);
        var fx = u * (dw - 1), fy = v * (dh - 1), x0 = Math.floor(fx), y0 = Math.floor(fy);
        var x1 = Math.min(x0 + 1, dw - 1), y1 = Math.min(y0 + 1, dh - 1), ax = fx - x0, ay = fy - y0;
        var hv = lerp(lerp(H[y0 * dw + x0], H[y0 * dw + x1], ax), lerp(H[y1 * dw + x0], H[y1 * dw + x1], ax), ay);
        pos.setY(k, -KDEPTH * Math.pow(hv, 0.85));
      }
      pos.needsUpdate = true;
      topGeo.computeVertexNormals(); topGeo.computeBoundingSphere();
      buildWalls();
      dataReady = true; dirty = true;
    }
    function setMask(i, dt) {
      dt.minFilter = THREE.LinearMipmapLinearFilter; dt.magFilter = THREE.LinearFilter;
      dt.generateMipmaps = true; dt.anisotropy = Math.min(8, maxAniso);
      dt.unpackAlignment = 4; dt.needsUpdate = true;
      disposables.push(dt);
      tM[i] = dt;
      uTop["tM" + i].value = dt;
    }

    // ---- кадр по прогрессу: f = p*(N-1) ----
    var state = { p: 0 };
    function applyFrame(p) {
      var f = clamp(p, 0, 1) * (N - 1);
      var a = Math.min(Math.floor(f), N - 2), t = f - a;
      uTop.tA.value = texs[a]; uTop.tB.value = texs[a + 1]; uTop.uT.value = t;
      var w = new Array(12); for (var i = 0; i < 12; i++) w[i] = 0;
      w[a] = 1 - t; w[a + 1] += t;
      uTop.uW0.value.set(w[0], w[1], w[2], w[3]);
      uTop.uW1.value.set(w[4], w[5], w[6], w[7]);
      uTop.uW2.value.set(w[8], w[9], w[10], 0);
    }
    applyFrame(0);

    // ---- камера ----
    var view = { w: 1, h: 1, aspect: 1 }, tgt = new THREE.Vector3();
    var ptr = { x: 0, y: 0, sx: 0, sy: 0 };
    function layout() {
      // широкие экраны: диорама справа (слева — текст хоста); телефоны: по центру, чуть выше (текст снизу)
      var wide = view.w >= 1080, phone = view.w < 700 && view.aspect < 1;
      var ox = 0, oy = 0;
      if (wide) ox = -view.w * 0.17;
      else if (phone) oy = view.h * 0.1;
      if (ox || oy) camera.setViewOffset(view.w, view.h, ox, oy, view.w, view.h); else camera.clearViewOffset();
      return wide ? 0.6 : 1;
    }
    var frac = 1;
    function cameraAt(p, t) {
      var e = smooth(p);
      var tv = Math.tan(camera.fov * Math.PI / 360);
      var aspEff = view.aspect * frac;
      var fitH = (SD * 0.5) / tv, fitW = (SW * 0.56) / (tv * aspEff);
      var r0 = Math.max(fitH * 1.12, fitW * (view.aspect < 1 ? 1.14 : 1.0));
      var r = r0 * lerp(1, 0.86, e);
      var pol = lerp(0.72, 1.02, e);      // от вертикали
      var az = lerp(-0.35, 0.15, e);
      tgt.set(lerp(0, 0.25, e), lerp(-0.45, -0.4, e), lerp(0.7, 0.35, e));
      if (!reduce) {
        az += Math.sin(t * 0.08) * 0.12 + t * 0.0 + ptr.sx * 0.08;
        pol += Math.sin(t * 0.11 + 1.1) * 0.025 + ptr.sy * 0.03;
        r *= 1 + Math.sin(t * 0.06) * 0.012;
      }
      var sp = Math.sin(pol);
      camera.position.set(tgt.x + r * sp * Math.sin(az), tgt.y + r * Math.cos(pol), tgt.z + r * sp * Math.cos(az));
      camera.lookAt(tgt);
    }
    function onMove(e) {
      if (e.pointerType !== "mouse") return;
      var rc = canvas.getBoundingClientRect();
      ptr.x = clamp(((e.clientX - rc.left) / rc.width) * 2 - 1, -1, 1);
      ptr.y = clamp(((e.clientY - rc.top) / rc.height) * 2 - 1, -1, 1);
    }
    function onLeave() { ptr.x = 0; ptr.y = 0; }
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    function resize() {
      if (dead) return;
      var w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      if (w === view.w && h === view.h) return;
      view.w = w; view.h = h; view.aspect = w / h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      frac = layout();
      camera.updateProjectionMatrix();
      dirty = true;
    }
    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { resize(); }); ro.observe(el); }
    window.addEventListener("resize", resize);

    // ---- цикл: только когда контейнер виден и вкладка активна ----
    var onScreen = true, tabVisible = !document.hidden, lost = false, raf = 0, last = 0, clock = 0, revealT = 0, sP = 0;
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
      if (loaded > 0 && revealT < 1) { revealT = reduce ? 1 : Math.min(1, revealT + dt / 1.2); busy = true; }
      if (dataReady && liftT < 1) { liftT = reduce ? 1 : Math.min(1, liftT + dt / 2.4); busy = true; }
      var tp = state.p;
      if (reduce) sP = tp; else { sP += (tp - sP) * (1 - Math.exp(-dt * 4)); if (Math.abs(tp - sP) < 1e-4) sP = tp; }
      if (sP !== tp) busy = true;
      ptr.sx += (ptr.x - ptr.sx) * (1 - Math.exp(-dt * 2.5));
      ptr.sy += (ptr.y - ptr.sy) * (1 - Math.exp(-dt * 2.5));
      if (!reduce) clock += dt;
      if (reduce && !busy && !dirty) return;     // без анимации — рисуем только при изменениях
      dirty = false;
      var rv = smooth(revealT);
      uTop.uReveal.value = rv; uTop.uLift.value = smooth(liftT); uTop.uTime.value = clock;
      uTop.uShore.value = rv * lerp(0.25, 1, smooth(state.p * 1.5));
      uFloor.uOp.value = rv;
      applyFrame(state.p);                       // кадр — строго по p, без сглаживания (совпадает со счётчиками хоста)
      cameraAt(sP, clock);
      renderer.render(scene, camera);
    }

    function onLost(e) { e.preventDefault(); lost = true; if (raf) { cancelAnimationFrame(raf); raf = 0; } root.classList.add("is-lost"); }
    function onRestored() { lost = false; root.classList.remove("is-lost"); dirty = true; kick(); }
    canvas.addEventListener("webglcontextlost", onLost, false);
    canvas.addEventListener("webglcontextrestored", onRestored, false);

    resize();
    kick();

    return {
      setProgress: function (p) { var v = clamp(+p || 0, 0, 1); if (v !== state.p) { state.p = v; dirty = true; } },
      resize: function () { view.w = -1; resize(); },
      relabel: relabel,
      dispose: function () {
        if (dead) return; dead = true;
        if (raf) cancelAnimationFrame(raf); raf = 0;
        if (io) io.disconnect(); if (ro) ro.disconnect();
        window.removeEventListener("resize", resize);
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        document.removeEventListener("visibilitychange", onVis);
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
        if (wallMesh) wallMesh.geometry.dispose();
        try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {}
        if (root.parentNode) root.parentNode.removeChild(root);
        el.classList.remove("sxaral");
      },
      isStatic: false,
      stats: stats
    };
  }

  window.SXAral = { mount: mount, version: "1.0" };
})();
