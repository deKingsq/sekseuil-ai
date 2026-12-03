/* SEKSEUIL AI — 3D-сцена для слайда «Как работает ИИ».
   Визуальная метафора: Random Forest = 200 деревьев решений → 200 саксаулов, вырастающих из песка.
   Всё процедурное (без картинок), классический <script>, работает через file:// и на GitHub Pages.
   API: SXP.forest.mount(el, opts) → { play, pause, resize, dispose, relabel } или null (нет WebGL). */
(function () {
  "use strict";
  window.SXP = window.SXP || {};

  var N_TREES = 200;          // ровно 200, как в модели (n_estimators = 200)
  var N_VARIANTS = 10;        // разных форм саксаула (инстансинг)
  var LIME = 0xd4ff3a, BG = 0x070807, FOG = 0x2a1a0e;

  var STR = {
    ru: { p3d_forest_cap: "Метафора: модель Random Forest — это 200 деревьев решений, которые голосуют.", p3d_forest_cnt: "деревьев решений" },
    kk: { p3d_forest_cap: "Метафора: Random Forest моделі — дауыс беретін 200 шешім ағашы.", p3d_forest_cnt: "шешім ағашы" }
  };
  if (window.SX && SX.addI18n) SX.addI18n(STR);
  function tr(k) {
    if (window.SX && SX.t) { var s = SX.t(k); if (s && s !== k) return s; }
    return STR.ru[k];
  }

  // ---------- детерминированный ГПСЧ и шум ----------
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hash2(x, y) { var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { var s = 0, a = 0.5, f = 1; for (var i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
  // профиль дюн: пологий наветренный склон, крутой подветренный
  function height(x, z) {
    var w = fbm(x * 0.012 + 3.1, z * 0.012 - 1.7);
    var d = (x * 0.045 + z * 0.02 + w * 3.2) / (Math.PI * 2);
    var s = d - Math.floor(d);
    var prof = s < 0.72 ? s / 0.72 : (1 - s) / 0.28;
    prof = prof * prof * (3 - 2 * prof);
    var amp = 1.6 + 2.2 * fbm(x * 0.02, z * 0.02);
    var hill = (fbm(x * 0.006 - 4, z * 0.006 + 2) - 0.5) * 9;
    return prof * amp + hill;
  }

  // ---------- геометрия ----------
  function mergeGeoms(list) {
    var total = 0, i, parts = [];
    for (i = 0; i < list.length; i++) { var g = list[i].index ? list[i].toNonIndexed() : list[i]; parts.push(g); total += g.attributes.position.count; }
    var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), o = 0;
    for (i = 0; i < parts.length; i++) {
      var p = parts[i].attributes.position.array, n = parts[i].attributes.normal.array;
      pos.set(p, o); nor.set(n, o); o += p.length;
      parts[i].dispose(); if (parts[i] !== list[i]) list[i].dispose();
    }
    var out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.computeBoundingSphere();
    return out;
  }

  var UP = new THREE.Vector3(0, 1, 0);
  // один вариант саксаула: несколько стволов от земли, узловатые ветки, кисти «хвои» на концах
  function makeSaxaul(seed) {
    var R = rng(seed), wood = [], leaf = [];
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    function seg(a, b, r0, r1) {
      var dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
      var g = new THREE.CylinderGeometry(r1, r0, len, 5, 1, false);
      q.setFromUnitVectors(UP, dir.normalize());
      m.compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, sc);
      g.applyMatrix4(m); wood.push(g);
    }
    // кисть саксаула: плотное ядро + свисающие тонкие «прутики» (у саксаула вместо листьев — зелёные членистые веточки)
    var needle = new THREE.ConeGeometry(0.035, 1, 3, 1); needle.rotateX(Math.PI); needle.translate(0, -0.5, 0); // основание у ветки, остриё наружу
    function tuft(p, size) {
      var i, g, off;
      for (i = 0; i < 2; i++) {
        g = new THREE.IcosahedronGeometry(size * (0.45 + R() * 0.35), 0);
        q.setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6));
        off = new THREE.Vector3((R() - 0.5) * size, (R() - 0.3) * size * 0.6, (R() - 0.5) * size);
        m.compose(off.add(p), q, new THREE.Vector3(1.2, 0.7, 1.1));
        g.applyMatrix4(m); leaf.push(g);
      }
      var n = 9 + Math.floor(R() * 6);
      for (i = 0; i < n; i++) {
        var a = R() * Math.PI * 2, out = 0.35 + R() * 0.9;
        // направление «вниз и наружу» — плакучие веточки
        var dir = new THREE.Vector3(Math.cos(a) * Math.sin(out), -Math.cos(out) * 0.9 + 0.25, Math.sin(a) * Math.sin(out)).normalize();
        q.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
        off = new THREE.Vector3((R() - 0.5) * size * 1.4, (R() - 0.2) * size * 0.8, (R() - 0.5) * size * 1.4).add(p);
        var len = size * (1.6 + R() * 1.6);
        g = needle.clone();
        m.compose(off, q, new THREE.Vector3(0.8 + R() * 0.6, len, 0.8 + R() * 0.6));
        g.applyMatrix4(m); leaf.push(g);
      }
    }
    function bend(dir, amt) {
      var axis = new THREE.Vector3(R() - 0.5, 0, R() - 0.5).normalize();
      return dir.clone().applyAxisAngle(axis, (R() - 0.5) * amt).normalize();
    }
    function branch(p, dir, len, rad, depth) {
      // ветка из двух колен — узловатость
      var mid = p.clone().addScaledVector(bend(dir, 0.6), len * 0.5);
      var d2 = bend(dir, 0.7);
      var end = mid.clone().addScaledVector(d2, len * 0.5);
      seg(p, mid, rad, rad * 0.85); seg(mid, end, rad * 0.85, rad * 0.68);
      if (depth <= 0) { tuft(end, 0.2 + R() * 0.08); return; }
      var kids = depth >= 2 ? 2 + Math.floor(R() * 2) : 2 + Math.floor(R() * 2);
      for (var k = 0; k < kids; k++) {
        var ang = (k / kids) * Math.PI * 2 + R() * 1.2;
        var spread = 0.45 + R() * 0.5;
        var nd = d2.clone().multiplyScalar(Math.cos(spread)).add(new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(Math.sin(spread)));
        nd.y += 0.35; nd.normalize();
        branch(end, nd, len * (0.62 + R() * 0.16), rad * 0.62, depth - 1);
      }
      if (depth <= 1 && R() < 0.7) tuft(mid, 0.17);
    }
    var stems = 2 + Math.floor(R() * 3);
    for (var s = 0; s < stems; s++) {
      var a = (s / stems) * Math.PI * 2 + R();
      var tilt = 0.15 + R() * 0.35;
      var dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
      var base = new THREE.Vector3(Math.cos(a) * 0.08, -0.15, Math.sin(a) * 0.08);
      branch(base, dir, 1.0 + R() * 0.5, 0.075 + R() * 0.04, 3);
    }
    var wg = mergeGeoms(wood), lg = mergeGeoms(leaf); needle.dispose();
    lg.computeBoundingBox();
    return { wood: wg, leaf: lg, top: lg.boundingBox.max.y };
  }

  function sandBump() {
    var c = document.createElement("canvas"); c.width = c.height = 256;
    var g = c.getContext("2d"), img = g.createImageData(256, 256), d = img.data;
    for (var y = 0; y < 256; y++) for (var x = 0; x < 256; x++) {
      var w = Math.sin((x / 256) * Math.PI * 2 * 9 + Math.sin((y / 256) * Math.PI * 2 * 2) * 1.6 + Math.sin((y / 256) * Math.PI * 2 * 5) * 0.4);
      var v = 128 + w * 70 + (Math.random() - 0.5) * 60;
      var i = (y * 256 + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70);
    return t;
  }
  function dotTex() {
    var c = document.createElement("canvas"); c.width = c.height = 64;
    var g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.35, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function easeOutBack(x) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  function mount(el, opts) {
    opts = opts || {};
    if (!window.THREE) return null;
    var renderer;
    try {
      var cv = document.createElement("canvas");
      var ok = cv.getContext("webgl2") || cv.getContext("webgl");
      if (!ok) return null;
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (e) { return null; }

    var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    var cvs = renderer.domElement;
    cvs.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    el.appendChild(cvs);

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(FOG, 35, 150);
    var camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 900);
    var disposables = [];
    function keep(x) { disposables.push(x); return x; }

    // --- небо: тёмный верх, тёплая дымка у горизонта, свечение низкого солнца ---
    var sunDir = new THREE.Vector3(-0.75, 0.16, -0.62).normalize();
    var skyMat = keep(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: sunDir }, uHor: { value: new THREE.Color(FOG) }, uTop: { value: new THREE.Color(BG) }, uSunC: { value: new THREE.Color(0xff9a4a) } },
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }",
      fragmentShader: "uniform vec3 uSun,uHor,uTop,uSunC; varying vec3 vD; void main(){ vec3 d=normalize(vD); float h=clamp(d.y,0.0,1.0);" +
        " vec3 c=mix(uHor,uTop,smoothstep(0.0,0.32,h)); float s=max(dot(d,uSun),0.0);" +
        " c+=uSunC*(pow(s,6.0)*0.22+pow(s,60.0)*0.55+pow(s,900.0)*2.5)*smoothstep(-0.05,0.05,d.y+0.02);" +
        " if(d.y<0.0) c=uHor; gl_FragColor=vec4(c,1.0);\n" +
        " #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }"
    }));
    var sky = new THREE.Mesh(keep(new THREE.SphereGeometry(600, 32, 16)), skyMat);
    sky.renderOrder = -1; sky.frustumCulled = false;
    scene.add(sky);

    // --- свет ---
    var hemi = new THREE.HemisphereLight(0xa9b8d6, 0x7a5228, 1.0); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xffb26b, 3.4);
    sun.position.copy(sunDir).multiplyScalar(90);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 10; sc.far = 220;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun); scene.add(sun.target);
    var fill = new THREE.DirectionalLight(0x6f87b5, 0.35); fill.position.set(40, 30, 50); scene.add(fill);

    // --- барханы ---
    var SIZE = 420, SEG = 220;
    var gg = keep(new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG));
    gg.rotateX(-Math.PI / 2);
    var gp = gg.attributes.position, col = new Float32Array(gp.count * 3);
    var cA = new THREE.Color(0xd2a35f), cB = new THREE.Color(0xb98a4e), cC = new THREE.Color(0xe7c48a), tmpC = new THREE.Color();
    for (var i = 0; i < gp.count; i++) {
      var x = gp.getX(i), z = gp.getZ(i), h = height(x, z);
      gp.setY(i, h);
      var n = fbm(x * 0.05 + 9, z * 0.05);
      tmpC.copy(cA).lerp(cB, clamp01(n * 1.4 - 0.3)).lerp(cC, clamp01((h - 1.2) * 0.25));
      col[i * 3] = tmpC.r; col[i * 3 + 1] = tmpC.g; col[i * 3 + 2] = tmpC.b;
    }
    gg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    gg.computeVertexNormals();
    var bump = keep(sandBump());
    var groundMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, bumpMap: bump, bumpScale: 0.6 }));
    var ground = new THREE.Mesh(gg, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // --- 200 саксаулов ---
    var variants = [];
    for (var v = 0; v < N_VARIANTS; v++) variants.push(makeSaxaul(1013 + v * 7919));
    var R = rng(20261205), trees = [], tries = 0;
    var RAD = 50, MIN_D = 3.7;
    while (trees.length < N_TREES && tries < 40000) {
      tries++;
      var a = R() * Math.PI * 2, r = Math.sqrt(R()) * RAD;
      var tx = Math.cos(a) * r * 1.25, tz = Math.sin(a) * r * 0.95;
      // посадки рядами-«полосами», как на реальных лесополосах, но с хаосом
      var okp = true;
      for (var j = 0; j < trees.length; j++) { var dx = trees[j].x - tx, dz = trees[j].z - tz; if (dx * dx + dz * dz < MIN_D * MIN_D) { okp = false; break; } }
      if (!okp) continue;
      trees.push({ x: tx, z: tz, y: height(tx, tz), v: Math.floor(R() * N_VARIANTS), s: 0.75 + R() * 0.6, rot: R() * Math.PI * 2, ph: R() * 6.28, delay: 0, glow: 0, glowT: -99 });
    }
    // если по какой-то причине не хватило места — добиваем без проверки дистанции (должно быть ровно 200)
    while (trees.length < N_TREES) { var aa = R() * 6.28, rr = Math.sqrt(R()) * RAD; var xx = Math.cos(aa) * rr, zz = Math.sin(aa) * rr; trees.push({ x: xx, z: zz, y: height(xx, zz), v: Math.floor(R() * N_VARIANTS), s: 0.8, rot: R() * 6.28, ph: R() * 6.28, delay: 0, glow: 0, glowT: -99 }); }

    // волна роста: от ближнего к камере края — вглубь
    var zMax = -1e9, zMin = 1e9;
    trees.forEach(function (t) { zMax = Math.max(zMax, t.z); zMin = Math.min(zMin, t.z); });
    var WAVE = reduce ? 2.0 : 5.6, GROW = reduce ? 1.0 : 1.7;
    trees.forEach(function (t) { t.delay = 0.5 + ((zMax - t.z) / (zMax - zMin)) * WAVE + R() * 0.7 + Math.abs(t.x) * 0.012; });

    var woodMat = keep(new THREE.MeshStandardMaterial({ color: 0x6e5a45, roughness: 0.9, flatShading: true }));
    var leafMat = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }));
    // «голос»: подсвечиваем крону лаймом через instanceColor + эмиссию по яркости
    leafMat.onBeforeCompile = function (sh) {
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += max(vColor - vec3(1.0), 0.0) * 0.9;\n#endif");
    };
    var groups = []; // по варианту: { wood: InstancedMesh, leaf: InstancedMesh, ids: [] }
    for (v = 0; v < N_VARIANTS; v++) {
      var ids = trees.map(function (t, k) { return t.v === v ? k : -1; }).filter(function (k) { return k >= 0; });
      if (!ids.length) { groups.push(null); continue; }
      var wm = new THREE.InstancedMesh(variants[v].wood, woodMat, ids.length);
      var lm = new THREE.InstancedMesh(variants[v].leaf, leafMat, ids.length);
      wm.castShadow = lm.castShadow = true; wm.receiveShadow = lm.receiveShadow = true;
      wm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      lm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ids.length * 3), 3);
      lm.instanceColor.setUsage(THREE.DynamicDrawUsage);
      wm.frustumCulled = lm.frustumCulled = false;
      ids.forEach(function (k, slot) { trees[k].slot = slot; trees[k].base = new THREE.Color().setHSL(0.2 + R() * 0.07, 0.3 + R() * 0.15, 0.4 + R() * 0.1); });
      scene.add(wm); scene.add(lm);
      groups.push({ wood: wm, leaf: lm, ids: ids });
    }
    variants.forEach(function (vv) { disposables.push(vv.wood, vv.leaf); });

    // лучи «голосов»
    var beamGeo = keep(new THREE.CylinderGeometry(0.16, 0.5, 1, 12, 1, true)); beamGeo.translate(0, 0.5, 0);
    var beamMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uC: { value: new THREE.Color(LIME) } },
      vertexShader: "varying float vY; void main(){ vY=position.y;\n#ifdef USE_INSTANCING\n gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);\n#else\n gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#endif\n }",
      fragmentShader: "uniform vec3 uC; varying float vY; void main(){ float a=pow(1.0-vY,2.2)*0.4; gl_FragColor=vec4(uC,a); }"
    }));
    var BEAMS = 14;
    var beams = new THREE.InstancedMesh(beamGeo, beamMat, BEAMS);
    beams.instanceMatrix.setUsage(THREE.DynamicDrawUsage); beams.frustumCulled = false;
    scene.add(beams);
    var dot = keep(dotTex());
    var haloMat = keep(new THREE.SpriteMaterial({ map: dot, color: LIME, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    var halos = [];
    for (i = 0; i < BEAMS; i++) { var hs = new THREE.Sprite(haloMat.clone()); disposables.push(hs.material); hs.visible = false; scene.add(hs); halos.push(hs); }

    // пыль/песок в воздухе
    var NP = reduce ? 500 : 1600, pg = keep(new THREE.BufferGeometry()), pp = new Float32Array(NP * 3), pv = new Float32Array(NP);
    for (i = 0; i < NP; i++) { pp[i * 3] = (Math.random() - 0.5) * 140; pp[i * 3 + 1] = Math.random() * 9; pp[i * 3 + 2] = (Math.random() - 0.5) * 140; pv[i] = 0.6 + Math.random(); }
    pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
    var pMat = keep(new THREE.PointsMaterial({ map: dot, color: 0xf0c890, size: 0.22, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    var dust = new THREE.Points(pg, pMat); dust.frustumCulled = false;
    scene.add(dust);

    // --- подпись (внутри el, справа внизу) ---
    var cap = document.createElement("div");
    cap.style.cssText = "position:absolute;right:clamp(16px,3vw,48px);bottom:clamp(14px,3vh,36px);max-width:min(360px,46%);text-align:right;pointer-events:none;z-index:2;color:rgba(242,239,232,.72);font:400 13px/1.4 var(--sans,'Onest',system-ui,sans-serif);text-shadow:0 1px 8px rgba(0,0,0,.8)";
    var cnt = document.createElement("div");
    cnt.style.cssText = "font:800 clamp(34px,4.4vw,64px)/1 var(--display,'Montserrat',system-ui,sans-serif);color:#d4ff3a;letter-spacing:-.02em;font-variant-numeric:tabular-nums";
    var cntL = document.createElement("div");
    cntL.style.cssText = "font:600 12px/1.3 var(--sans,'Onest',system-ui,sans-serif);text-transform:uppercase;letter-spacing:.12em;color:rgba(242,239,232,.8);margin:4px 0 10px";
    var capT = document.createElement("div");
    cap.appendChild(cnt); cap.appendChild(cntL); cap.appendChild(capT);
    el.appendChild(cap);
    function relabel() { cntL.textContent = tr("p3d_forest_cnt"); capT.textContent = tr("p3d_forest_cap"); }
    relabel(); cnt.textContent = "0";

    // --- камера / размер ---
    var W = 1, H = 1;
    function resize() {
      W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
      renderer.setSize(W, H, false);
      var asp = W / H;
      camera.aspect = asp;
      camera.fov = asp < 1.5 ? 44 : 38;
      // сдвигаем центр кадра вправо: слева у хоста крупный текст
      var shift = asp < 1.5 ? 0.12 : 0.17;
      camera.setViewOffset(W, H, -W * shift, 0, W, H);
      camera.updateProjectionMatrix();
    }
    resize();

    var m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), vp = new THREE.Vector3(), vs = new THREE.Vector3();
    var lime = new THREE.Color(LIME), tc = new THREE.Color();
    var raf = 0, t0 = 0, last = 0, playing = false, nextVote = 0, beamSlot = 0;
    var target = new THREE.Vector3();

    function cameraAt(t) {
      var k = reduce ? 1 : easeOutCubic(clamp01(t / 11));
      var ang = 1.18 + (reduce ? 0 : 0.55 * k) + t * (reduce ? 0.006 : 0.028);
      var rad = 64 - 20 * k;
      var y = 2.4 + 9.5 * k;
      var cx = Math.cos(ang) * rad, cz = Math.sin(ang) * rad;
      var gy = height(cx, cz);
      camera.position.set(cx, Math.max(gy + 1.6, y + gy * 0.4), cz);
      target.set(Math.cos(ang) * 2, 1.2 + 0.8 * (1 - k), Math.sin(ang) * 2 - 4);
      camera.lookAt(target);
    }

    function vote(t) {
      var cand = [];
      for (var i = 0; i < 12; i++) { var k = Math.floor(Math.random() * N_TREES); if (t - trees[k].delay > GROW && t - trees[k].glowT > 3) cand.push(k); }
      if (!cand.length) return;
      var tr0 = trees[cand[0]]; tr0.glowT = t;
      var b = beamSlot++ % BEAMS; tr0.beam = b;
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      var t = (now - t0) / 1000, dtv = Math.min(0.05, (now - last) / 1000); last = now;
      cameraAt(t);
      var grown = 0;
      // голосование: во время роста реже, потом — размеренно
      if (t > 2.2 && t > nextVote) { vote(t); nextVote = t + (reduce ? 1.6 : (t < 9 ? 0.28 : 0.55 + Math.random() * 0.5)); }
      for (var b = 0; b < BEAMS; b++) { halos[b].visible = false; m4.makeScale(0, 0, 0); beams.setMatrixAt(b, m4); }

      for (var gi = 0; gi < groups.length; gi++) {
        var g = groups[gi]; if (!g) continue;
        for (var s = 0; s < g.ids.length; s++) {
          var tr1 = trees[g.ids[s]];
          var p = clamp01((t - tr1.delay) / GROW);
          if (t >= tr1.delay) grown++;
          var gy = reduce ? easeOutCubic(p) : easeOutBack(p);
          var gxz = easeOutCubic(clamp01(p * 1.3)) * 0.85 + 0.15 * (p > 0 ? 1 : 0);
          var sway = reduce ? 0.006 : 0.022;
          var wind = Math.sin(t * 1.3 + tr1.ph + tr1.x * 0.08) * sway + Math.sin(t * 2.9 + tr1.ph * 2) * sway * 0.3;
          ee.set(wind * 0.6, tr1.rot, wind + 0.01, "YXZ"); qq.setFromEuler(ee);
          vp.set(tr1.x, tr1.y - 0.05, tr1.z);
          var S = tr1.s * (p > 0 ? 1 : 0);
          vs.set(S * Math.max(0.001, gxz), S * Math.max(0.001, gy), S * Math.max(0.001, gxz));
          m4.compose(vp, qq, vs); g.wood.setMatrixAt(s, m4);
          var lp = reduce ? easeOutCubic(clamp01((p - 0.3) / 0.7)) : easeOutBack(clamp01((p - 0.45) / 0.55));
          vs.set(S * Math.max(0.001, lp * gxz), S * Math.max(0.001, gy * Math.min(1, lp + 0.0001) ), S * Math.max(0.001, lp * gxz));
          // крона сидит на ветках: масштаб по y как у ствола, по xz — пульсация кроны
          vs.y = S * Math.max(0.001, gy) * (lp > 0 ? 1 : 0.001);
          m4.compose(vp, qq, vs); g.leaf.setMatrixAt(s, m4);
          // свечение «голоса»
          var ga = t - tr1.glowT, gl = ga >= 0 && ga < 1.8 ? Math.sin(Math.PI * Math.min(1, ga / 1.8)) : 0;
          if (ga >= 0 && ga < 0.25) gl = Math.max(gl, ga / 0.25);
          tc.copy(tr1.base).lerp(lime, gl * 0.85).multiplyScalar(1 + gl * 2.2);
          g.leaf.setColorAt(s, tc);
          if (gl > 0.01 && tr1.beam != null) {
            var top = variants[gi].top * S;
            if (!reduce) {
              qq.identity(); vp.set(tr1.x, tr1.y + top * 0.6, tr1.z);
              vs.set(1 + gl * 0.3, (14 + 10 * gl) * gl, 1 + gl * 0.3);
              m4.compose(vp, qq, vs); beams.setMatrixAt(tr1.beam, m4);
            }
            var hh = halos[tr1.beam]; hh.visible = true;
            hh.position.set(tr1.x, tr1.y + top * 0.85, tr1.z);
            hh.scale.setScalar((reduce ? 3 : 5) * gl * S);
            hh.material.opacity = 0.75 * gl;
          }
        }
        g.wood.instanceMatrix.needsUpdate = true; g.leaf.instanceMatrix.needsUpdate = true; g.leaf.instanceColor.needsUpdate = true;
      }
      beams.instanceMatrix.needsUpdate = true;
      cnt.textContent = String(grown);

      // пыль дрейфует по ветру вокруг камеры
      var arr = pg.attributes.position.array, sp = reduce ? 0.6 : 2.4;
      for (var i = 0; i < NP; i++) {
        var ix = i * 3;
        arr[ix] += sp * pv[i] * dtv; arr[ix + 2] += sp * 0.35 * pv[i] * dtv;
        arr[ix + 1] += Math.sin(t * 2 + i) * 0.004;
        var rx = arr[ix] - target.x, rz = arr[ix + 2] - target.z;
        if (rx > 70) arr[ix] -= 140; else if (rx < -70) arr[ix] += 140;
        if (rz > 70) arr[ix + 2] -= 140; else if (rz < -70) arr[ix + 2] += 140;
      }
      pg.attributes.position.needsUpdate = true;
      dust.position.y = 0; // точки в мировых координатах; высота — около рельефа камеры
      renderer.render(scene, camera);
    }

    function play() {
      pause();
      trees.forEach(function (t) { t.glowT = -99; t.beam = null; });
      t0 = last = performance.now(); nextVote = 0;
      raf = requestAnimationFrame(frame); playing = true;
    }
    function pause() { if (raf) cancelAnimationFrame(raf); raf = 0; playing = false; }
    function dispose() {
      pause();
      scene.traverse(function (o) { if (o.isInstancedMesh && o.dispose) o.dispose(); });
      disposables.forEach(function (d) { if (d && d.dispose) d.dispose(); });
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
      if (cvs.parentNode) cvs.parentNode.removeChild(cvs);
      if (cap.parentNode) cap.parentNode.removeChild(cap);
    }
    // начальное положение камеры (кадр не рисуем до play)
    cameraAt(0);
    return { play: play, pause: pause, resize: resize, dispose: dispose, relabel: relabel, get playing() { return playing; } };
  }

  SXP.forest = { mount: mount };
})();
