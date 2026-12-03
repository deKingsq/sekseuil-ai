/* p3d-voxel.js - SXP.voxel: "the AI looked at every 80x80 m" (Solution slide).
   Real data: SX_TEX.classes (AI class map) + SX_TEX.ndvi2025 (NDVI 2025 ramp) -> InstancedMesh of cubes.
   Colour = AI class, height = NDVI 2025 (greener -> taller). Classic script, works via file://.
   API: var ctl = SXP.voxel.mount(el, opts) -> { play, pause, resize, dispose, relabel } or null without WebGL. */
(function () {
  "use strict";
  window.SXP = window.SXP || {};

  var COLS = 216;              // grid columns (rows follow the 1935x1388 aspect)
  var BG = 0x070807;

  var CAP = {
    ru: { p3d_voxel_cap: "Каждый кубик — участок дна; цвет — класс ИИ, высота — индекс растительности NDVI 2025." },
    kk: { p3d_voxel_cap: "Әр текше — түбінің бір бөлігі; түсі — ЖИ класы, биіктігі — 2025 жылғы NDVI өсімдік индексі." }
  };
  if (window.SX && SX.addI18n) SX.addI18n(CAP);
  function capText() {
    if (window.SX && SX.t) { var s = SX.t("p3d_voxel_cap"); if (s && s !== "p3d_voxel_cap") return s; }
    return CAP.ru.p3d_voxel_cap;
  }

  // NDVI ramp from pipeline/03_analyze.py (v = (ndvi-0.02)/0.28 clipped to 0..1)
  var NDVI_STOPS = [[0, [120, 90, 50]], [0.25, [200, 170, 90]], [0.45, [190, 210, 90]], [0.7, [60, 170, 70]], [1, [10, 90, 40]]];
  function rampAt(v) {
    for (var i = 1; i < NDVI_STOPS.length; i++) {
      var a = NDVI_STOPS[i - 1], b = NDVI_STOPS[i];
      if (v <= b[0]) {
        var f = (v - a[0]) / (b[0] - a[0]);
        return [a[1][0] + (b[1][0] - a[1][0]) * f, a[1][1] + (b[1][1] - a[1][1]) * f, a[1][2] + (b[1][2] - a[1][2]) * f];
      }
    }
    return NDVI_STOPS[NDVI_STOPS.length - 1][1];
  }
  var RAMP = [];
  for (var ri = 0; ri <= 255; ri++) RAMP.push(rampAt(ri / 255));
  var ndviCache = {};
  function invRamp(r, g, b) {
    var key = (r << 16) | (g << 8) | b;
    var c = ndviCache[key];
    if (c !== undefined) return c;
    var best = 1e9, bi = 0;
    for (var i = 0; i < 256; i++) {
      var q = RAMP[i], d = (q[0] - r) * (q[0] - r) + (q[1] - g) * (q[1] - g) + (q[2] - b) * (q[2] - b);
      if (d < best) { best = d; bi = i; }
    }
    return (ndviCache[key] = bi / 255);
  }

  var DEF_CLASSES = [
    { k: 2, color: "#22c55e" }, { k: 3, color: "#ef4444" }, { k: 4, color: "#15803d" },
    { k: 5, color: "#d6c496" }, { k: 6, color: "#f5f5f0" }, { k: 7, color: "#a8966e" }
  ];

  function decode(uri, cb) {
    var im = new Image();
    im.onload = function () {
      var c = document.createElement("canvas");
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      var x = c.getContext("2d");
      x.drawImage(im, 0, 0);
      cb({ w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data });
    };
    im.onerror = function () { cb(null); };
    im.src = uri;
  }

  // Build per-cell data: class index, colour, greenness v (0..1)
  function buildGrid(cls, nd, classes) {
    var W = cls.w, H = cls.h, cols = COLS, rows = Math.round(COLS * H / W);
    var pal = classes.filter(function (c) { return c.k !== 1; }).map(function (c) {
      var col = new THREE.Color(c.color);
      var hx = c.color.replace("#", "");
      return { k: c.k, hex: c.color, r: parseInt(hx.substr(0, 2), 16), g: parseInt(hx.substr(2, 2), 16), b: parseInt(hx.substr(4, 2), 16), col: col };
    });
    var bw = W / cols, bh = H / rows, S = 4;
    var out = [];
    var votes = new Array(pal.length);
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        for (var i = 0; i < votes.length; i++) votes[i] = 0;
        var n = 0, vs = 0, vn = 0;
        for (var sy = 0; sy < S; sy++) for (var sx = 0; sx < S; sx++) {
          var px = Math.min(W - 1, Math.floor((c + (sx + 0.5) / S) * bw));
          var py = Math.min(H - 1, Math.floor((r + (sy + 0.5) / S) * bh));
          var o = (py * W + px) * 4;
          if (cls.d[o + 3] < 20) continue;
          n++;
          var best = 1e9, bi = 0;
          for (var p = 0; p < pal.length; p++) {
            var q = pal[p], dr = q.r - cls.d[o], dg = q.g - cls.d[o + 1], db = q.b - cls.d[o + 2];
            var dd = dr * dr + dg * dg + db * db;
            if (dd < best) { best = dd; bi = p; }
          }
          votes[bi]++;
          if (nd && nd.w === W && nd.h === H && nd.d[o + 3] > 20) { vs += invRamp(nd.d[o], nd.d[o + 1], nd.d[o + 2]); vn++; }
        }
        if (n < S * S * 0.5) continue;
        var bk = 0;
        for (i = 1; i < votes.length; i++) if (votes[i] > votes[bk]) bk = i;
        out.push({ c: c, r: r, p: pal[bk], v: vn ? vs / vn : 0 });
      }
    }
    return { cols: cols, rows: rows, cells: out };
  }

  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* shader injection shared by the colour and the shadow-depth materials */
  var VS_DECL = [
    "attribute vec3 aInfo;",               // x: scan coordinate, y: greenness, z: hash
    "uniform float uScan; uniform float uRise; uniform float uShim; uniform float uTime; uniform float uBack;",
    "varying float vRise; varying float vGlow; varying vec2 vBUv; varying float vSide; varying float vSpark;",
    "float sxBack(float x){ float c1 = 1.70158*uBack; float c3 = c1 + 1.0; return 1.0 + c3*pow(x-1.0,3.0) + c1*pow(x-1.0,2.0); }"
  ].join("\n");
  var VS_BEGIN = [
    "vec3 transformed = vec3(position);",
    "float sxk = clamp((uScan - aInfo.x)/uRise, 0.0, 1.0);",
    "vRise = sxk;",
    "transformed.y *= mix(0.04, 1.0, sxBack(sxk));",
    "float sxd = uScan - aInfo.x;",
    "vGlow = exp(-abs(sxd)*0.35)*step(-3.0, sxd) + exp(-abs(uShim - aInfo.x)*0.5)*0.45;",
    "vBUv = uv; vSide = 1.0 - abs(normal.y);",
    "vSpark = pow(max(0.0, sin(uTime*0.6 + aInfo.z*517.0)), 60.0);"
  ].join("\n");

  function patchColor(shader, U) {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = VS_DECL + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VS_BEGIN);
    shader.fragmentShader = [
      "uniform vec3 uLime;",
      "varying float vRise; varying float vGlow; varying vec2 vBUv; varying float vSide; varying float vSpark;"
    ].join("\n") + "\n" + shader.fragmentShader
      .replace("#include <color_fragment>", [
        "#include <color_fragment>",
        "float sxe = vSide > 0.5 ? min(vBUv.x, 1.0 - vBUv.x) : min(min(vBUv.x, 1.0 - vBUv.x), min(vBUv.y, 1.0 - vBUv.y));",
        "diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 0.14, sxe));",
        "diffuseColor.rgb *= mix(0.18, 1.0, smoothstep(0.0, 0.25, vRise));"
      ].join("\n"))
      .replace("#include <emissivemap_fragment>", [
        "#include <emissivemap_fragment>",
        "totalEmissiveRadiance += uLime*(vGlow*0.9 + vSpark*0.35);"
      ].join("\n"));
  }
  function patchDepth(shader, U) {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = VS_DECL + "\n" + shader.vertexShader.replace("#include <begin_vertex>", VS_BEGIN);
  }

  var SCAN_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
  var SCAN_FS = [
    "uniform vec3 uLime; uniform float uOp; varying vec2 vUv;",
    "void main(){",
    "  float ends = smoothstep(0.0, 0.12, vUv.x)*smoothstep(1.0, 0.88, vUv.x);",
    "  float up = pow(1.0 - vUv.y, 3.0)*0.55 + exp(-vUv.y*40.0)*0.9;",
    "  float lines = 0.85 + 0.15*sin(vUv.y*120.0);",
    "  float a = up*ends*lines*uOp;",
    "  gl_FragColor = vec4(uLime*a, a);",
    "}"
  ].join("\n");

  function mount(el, opts) {
    opts = opts || {};
    if (!window.THREE || !el) return null;
    var renderer;
    try {
      var tc = document.createElement("canvas");
      if (!(tc.getContext("webgl2") || tc.getContext("webgl"))) return null;
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return null; }

    var reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var cv = renderer.domElement;
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    el.appendChild(cv);

    var cap = document.createElement("div");
    cap.className = "p3d-cap";
    cap.style.cssText = "position:absolute;right:2.2%;bottom:3%;max-width:min(440px,42%);text-align:right;" +
      "font-size:clamp(11px,1.05vw,14px);line-height:1.4;color:rgba(242,244,238,.62);pointer-events:none;" +
      "text-shadow:0 1px 8px rgba(0,0,0,.8);";
    cap.textContent = capText();
    if (opts.caption !== false) el.appendChild(cap);

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG, 260, 620);
    var camera = new THREE.PerspectiveCamera(34, 16 / 9, 1, 1500);

    var disposables = [];
    function track(o) { disposables.push(o); return o; }

    scene.add(new THREE.HemisphereLight(0xcfdcff, 0x241f16, 0.75));
    var sun = new THREE.DirectionalLight(0xfff1dc, 1.35);
    sun.position.set(-90, 150, 70);
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    var sc = sun.shadow.camera;
    sc.left = -140; sc.right = 140; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 450;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.25;
    scene.add(sun);
    var rim = new THREE.DirectionalLight(0x9fd8ff, 0.35);
    rim.position.set(120, 60, -140);
    scene.add(rim);

    // dark ground with a faint lime grid
    var gGeo = track(new THREE.PlaneGeometry(1400, 1400));
    gGeo.rotateX(-Math.PI / 2);
    var ground = new THREE.Mesh(gGeo, track(new THREE.MeshStandardMaterial({ color: 0x0b0d0b, roughness: 1, metalness: 0 })));
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);
    var grid = new THREE.GridHelper(600, 60, 0x2a3314, 0x161b10);
    grid.position.y = -0.01;
    grid.material.transparent = true; grid.material.opacity = 0.55;
    track(grid.geometry); track(grid.material);
    scene.add(grid);

    var LIMEc = new THREE.Color(0xd4ff3a);
    var U = {
      uScan: { value: -1e4 }, uRise: { value: 16 }, uShim: { value: -1e4 }, uTime: { value: 0 },
      uBack: { value: reduce ? 0 : 1 },
      uLime: { value: new THREE.Vector3(LIMEc.r, LIMEc.g, LIMEc.b) }
    };

    // scan curtain + ground line
    var DIR = new THREE.Vector2(1, 0.32).normalize();
    var scanOp = { value: 0 };
    var scanMat = track(new THREE.ShaderMaterial({
      uniforms: { uLime: U.uLime, uOp: scanOp }, vertexShader: SCAN_VS, fragmentShader: SCAN_FS,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    }));
    var scanGeo = track(new THREE.PlaneGeometry(300, 34));
    scanGeo.translate(0, 17, 0);
    var scan = new THREE.Mesh(scanGeo, scanMat);
    scan.rotation.y = Math.atan2(DIR.x, DIR.y);
    scan.visible = false;
    scene.add(scan);

    var mesh = null, sMin = -120, sMax = 120, ready = false;
    var MAPW = COLS, MAPH = 155;

    function build(gridData) {
      var cells = gridData.cells, n = cells.length;
      MAPW = gridData.cols; MAPH = gridData.rows;
      var geo = track(new THREE.BoxGeometry(0.84, 1, 0.84));
      geo.translate(0, 0.5, 0);
      var info = new Float32Array(n * 3);
      var mat = track(new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.04, emissive: 0x000000 }));
      mat.onBeforeCompile = function (s) { patchColor(s, U); };
      mat.customProgramCacheKey = function () { return "sxp-voxel"; };
      mesh = new THREE.InstancedMesh(geo, mat, n);
      var dm = track(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
      dm.onBeforeCompile = function (s) { patchDepth(s, U); };
      dm.customProgramCacheKey = function () { return "sxp-voxel-depth"; };
      mesh.customDepthMaterial = dm;
      mesh.castShadow = true; mesh.receiveShadow = true;
      var m4 = new THREE.Matrix4(), col = new THREE.Color();
      sMin = 1e9; sMax = -1e9;
      for (var i = 0; i < n; i++) {
        var c = cells[i];
        var x = c.c - gridData.cols / 2 + 0.5, z = c.r - gridData.rows / 2 + 0.5;
        var h = 0.35 + 9 * Math.pow(c.v, 1.6);
        m4.makeScale(1, h, 1); m4.setPosition(x, 0, z);
        mesh.setMatrixAt(i, m4);
        col.copy(c.p.col);
        mesh.setColorAt(i, col);
        var s = x * DIR.x + z * DIR.y;
        info[i * 3] = s; info[i * 3 + 1] = c.v; info[i * 3 + 2] = Math.random();
        if (s < sMin) sMin = s; if (s > sMax) sMax = s;
      }
      geo.setAttribute("aInfo", new THREE.InstancedBufferAttribute(info, 3));
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      ready = true;
      if (running) startIntro();
    }

    var classes = (window.SEABED && SEABED.classes) || DEF_CLASSES;
    var T = window.SX_TEX || {};
    if (T.classes) {
      decode(T.classes, function (cls) {
        if (!cls) return;
        if (!T.ndvi2025) { build(buildGrid(cls, null, classes)); return; }
        decode(T.ndvi2025, function (nd) { build(buildGrid(cls, nd, classes)); });
      });
    }

    var lensShift = 0.24;
    function applyLens() {
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = -lensShift;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    var W = 0, H = 0;
    function resize() {
      var w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
      if (w === W && h === H) return;
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      lensShift = camera.aspect > 1.5 ? 0.34 : 0.24;
      applyLens();
    }

    // camera orbit (spherical around the map centre). Intro: low and close -> higher and wider.
    var TGT = new THREE.Vector3(0, 0, 4);
    var INTRO = reduce ? 3 : 9;      // camera move
    var SCAN_T = reduce ? 2.2 : 5.6; // scan sweep
    function camAt(te) {
      var k = ease(te / INTRO);
      var az = lerp(-0.6, -0.22, k), el_ = lerp(0.44, 0.7, k), rad = lerp(205, 275, k);
      if (reduce) { az = -0.25; el_ = 0.68; rad = 270; }
      if (te > INTRO && !reduce) {
        var it = te - INTRO;
        az += Math.sin(it * 0.07) * 0.16;
        el_ += Math.sin(it * 0.05) * 0.035;
        rad += Math.sin(it * 0.04) * 8;
      }
      var fit = camera.aspect < 1.5 ? 1.1 : 1;   // 4:3 needs a bit more distance
      rad *= fit;
      camera.position.set(TGT.x + Math.sin(az) * Math.cos(el_) * rad, Math.sin(el_) * rad, TGT.z + Math.cos(az) * Math.cos(el_) * rad);
      camera.lookAt(TGT);
    }

    var raf = 0, t0 = 0, running = false, introStart = 0;
    function startIntro() { introStart = performance.now(); }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var te = (now - t0) / 1000;
      U.uTime.value = te;
      camAt(te);
      if (ready) {
        var ti = (now - introStart) / 1000;
        var span = sMax - sMin + U.uRise.value + 6;
        var k = Math.min(1, ti / SCAN_T);
        var kk = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
        U.uScan.value = sMin - 4 + span * kk;
        var pos = U.uScan.value;
        scan.visible = k < 1 || ti < SCAN_T + 1.2;
        scanOp.value = k < 1 ? Math.min(1, ti / 0.5) : Math.max(0, 1 - (ti - SCAN_T) / 1.2);
        scan.position.set(DIR.x * pos, 0, DIR.y * pos);
        // idle shimmer: a faint glow band every ~11 s
        if (!reduce && ti > SCAN_T + 2) {
          var ph = ((ti - SCAN_T - 2) % 11) / 3.2;
          U.uShim.value = ph < 1 ? lerp(sMin - 20, sMax + 20, ph) : -1e4;
        } else U.uShim.value = -1e4;
      }
      renderer.render(scene, camera);
    }

    var ctl = {
      play: function () {
        resize();
        cancelAnimationFrame(raf);
        t0 = performance.now();
        startIntro();
        U.uScan.value = -1e4;
        running = true;
        raf = requestAnimationFrame(frame);
      },
      pause: function () { running = false; cancelAnimationFrame(raf); raf = 0; },
      resize: function () { W = H = 0; resize(); },
      relabel: function () { cap.textContent = capText(); },
      dispose: function () {
        ctl.pause();
        disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
        if (mesh) try { mesh.dispose(); } catch (e) {}
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) {}
        if (cv.parentNode) cv.parentNode.removeChild(cv);
        if (cap.parentNode) cap.parentNode.removeChild(cap);
      }
    };
    resize();
    return ctl;
  }

  window.SXP.voxel = { mount: mount };
})();
