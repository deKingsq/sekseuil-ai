/* SEKSEUIL AI — 3D-столбцы для слайда «Цифры».
   Значения берутся только из window.SEABED (классы 2, 3, 6 и high_potential_ha), высоты пропорциональны гектарам.
   Классический <script>, без fetch и внешних ресурсов. Отражение пола — зеркальные копии (без аддонов three.js).
   API: SXP.bars.mount(el, opts) → { play, pause, resize, dispose, relabel } или null (нет WebGL). */
(function () {
  "use strict";
  window.SXP = window.SXP || {};

  var BG = 0x070807;
  var STR = {
    ru: { p3d_b_gain: "Зарастание / прижилось", p3d_b_loss: "Гибель растительности", p3d_b_salt: "Солончаки — очаги солевых бурь",
          p3d_b_pot: "ИИ рекомендует под посадку", p3d_b_total: "всё бывшее дно в анализе", p3d_b_ha: "га" },
    kk: { p3d_b_gain: "Көгеру / тамыр алды", p3d_b_loss: "Өсімдіктің жойылуы", p3d_b_salt: "Сортаңдар — тұзды дауыл ошақтары",
          p3d_b_pot: "ЖИ отырғызуға ұсынады", p3d_b_total: "талданған бұрынғы түбі", p3d_b_ha: "га" }
  };
  if (window.SX && SX.addI18n) SX.addI18n(STR);
  function tr(k) {
    if (window.SX && SX.t) { var s = SX.t(k); if (s && s !== k) return s; }
    return STR.ru[k];
  }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function spring(x) { return x <= 0 ? 0 : 1 - Math.exp(-5.2 * x) * Math.cos(8.5 * x); }

  function roundRect(w, d, r) {
    var s = new THREE.Shape(), x = -w / 2, y = -d / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }

  function mount(el, opts) {
    opts = opts || {};
    var D = opts.D || window.SEABED;
    if (!window.THREE || !D || !D.classes) return null;
    var renderer;
    try {
      var tcv = document.createElement("canvas");
      if (!(tcv.getContext("webgl2") || tcv.getContext("webgl"))) return null;
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch (e) { return null; }

    function cls(k) { for (var i = 0; i < D.classes.length; i++) if (D.classes[i].k === k) return D.classes[i].ha; return 0; }
    var COLS = [
      { key: "p3d_b_gain", ha: cls(2), color: 0x22c55e, emi: 0.10 },
      { key: "p3d_b_loss", ha: cls(3), color: 0xef4444, emi: 0.10 },
      { key: "p3d_b_salt", ha: cls(6), color: 0xf5f5f0, emi: 0.03 },
      { key: "p3d_b_pot", ha: D.high_potential_ha, color: 0xd4ff3a, emi: 0.10 }
    ];
    var TOTAL = D.seabed_ha;

    var reduce = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(BG, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    var cvs = renderer.domElement;
    cvs.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    el.appendChild(cvs);

    var disposables = [];
    function keep(x) { disposables.push(x); return x; }
    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG, 26, 70);
    var camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 400);

    // --- окружение для глянца: «студия» со световыми полосами, собранная из простых мешей ---
    (function () {
      var env = new THREE.Scene();
      var room = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x0c0d0c, side: THREE.BackSide }));
      env.add(room);
      function strip(x, y, z, w, h, d, c, k) {
        var mm = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mm); m.position.set(x, y, z); env.add(m);
      }
      strip(0, 14, 0, 40, 0.5, 4, 0xffffff, 3.2);       // верхний софтбокс
      strip(-22, 6, -10, 0.6, 14, 1.2, 0xffffff, 4.5);  // вертикальные полосы → блики на гранях
      strip(22, 6, 6, 0.6, 14, 1.2, 0xffffff, 3.0);
      strip(6, 5, -28, 18, 1.2, 0.6, 0xd4ff3a, 0.9);    // лаймовая полоса сзади
      strip(-8, 3, 28, 22, 0.8, 0.6, 0xffd9a0, 1.2);
      var pm = new THREE.PMREMGenerator(renderer);
      var rt = pm.fromScene(env, 0.03);
      scene.environment = rt.texture; disposables.push(rt);
      pm.dispose();
      env.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    })();

    var key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-8, 16, 12); scene.add(key);
    var rim = new THREE.DirectionalLight(0xd4ff3a, 0.6); rim.position.set(10, 6, -14); scene.add(rim);
    scene.add(new THREE.AmbientLight(0xffffff, 0.12));

    // --- масштаб: самая высокая из четырёх — 6 единиц; всё пропорционально га ---
    var maxHa = Math.max.apply(null, COLS.map(function (c) { return c.ha; }));
    var UNIT = 6 / maxHa;
    var W0 = 2.3, RR = 0.42, BEV = 0.2, GAP = 4.1;

    var bodyGeo = keep(new THREE.ExtrudeGeometry(roundRect(W0, W0, RR), { depth: 1, bevelEnabled: false, curveSegments: 8 }));
    bodyGeo.rotateX(-Math.PI / 2);
    var capGeo = keep(new THREE.ExtrudeGeometry(roundRect(W0 - 2 * BEV, W0 - 2 * BEV, RR - BEV), { depth: 0.001, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 6, curveSegments: 8 }));
    capGeo.rotateX(-Math.PI / 2);
    var ringPts = roundRect(W0 + 0.01, W0 + 0.01, RR).getSpacedPoints(80).map(function (p) { return new THREE.Vector3(p.x, 0, -p.y); });
    var ringGeo = keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ringPts, true), 120, 0.022, 5, true));

    // Fresnel-кромка (светящиеся рёбра)
    function rimify(mat, colr) {
      mat.userData.rim = { value: 0 };
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uRim = mat.userData.rim; sh.uniforms.uRimC = { value: new THREE.Color(colr) };
        sh.fragmentShader = "uniform float uRim; uniform vec3 uRimC;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\n float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);\n totalEmissiveRadiance += uRimC * fr * uRim;");
      };
      return mat;
    }
    // зеркальная копия: темнеет с глубиной под полом
    function mirrorify(mat) {
      mat.onBeforeCompile = function (sh) {
        sh.vertexShader = "varying float vMirY;\n" + sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n vMirY = (modelMatrix * vec4(transformed, 1.0)).y;");
        sh.fragmentShader = "varying float vMirY;\n" + sh.fragmentShader.replace("#include <dithering_fragment>", "gl_FragColor.rgb *= 0.8 * smoothstep(-5.0, 0.0, vMirY);\n#include <dithering_fragment>");
      };
      return mat;
    }

    var world = new THREE.Group(), mirror = new THREE.Group();
    mirror.scale.y = -1;
    scene.add(world); scene.add(mirror);

    var poolMat0 = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uC: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 uC; uniform float uA; varying vec2 vUv; void main(){ float d=length(vUv-0.5)*2.0; float a=pow(max(0.0,1.0-d),2.2)*uA; gl_FragColor=vec4(uC,a); }"
    });
    disposables.push(poolMat0);
    var poolGeo = keep(new THREE.PlaneGeometry(1, 1)); poolGeo.rotateX(-Math.PI / 2);

    var x0 = -GAP * (COLS.length - 1) / 2;
    COLS.forEach(function (c, i) {
      c.H = c.ha * UNIT;
      c.x = x0 + i * GAP; c.z = (i % 2) * -0.35;
      var mat = rimify(keep(new THREE.MeshPhysicalMaterial({ color: c.color, roughness: 0.2, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, emissive: c.color, emissiveIntensity: c.emi, envMapIntensity: 1.25 })), c.color);
      var mmat = mirrorify(keep(new THREE.MeshPhysicalMaterial({ color: c.color, roughness: 0.25, metalness: 0.05, clearcoat: 1, emissive: c.color, emissiveIntensity: c.emi })));
      var neon = keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c.color).multiplyScalar(2.2), transparent: true, opacity: 1, toneMapped: false }));
      c.mat = mat; c.neon = neon;
      function build(group, m, withNeon) {
        var g = new THREE.Group(); g.position.set(c.x, 0, c.z);
        var body = new THREE.Mesh(bodyGeo, m), capm = new THREE.Mesh(capGeo, m);
        g.add(body); g.add(capm);
        var ring = null;
        if (withNeon) { ring = new THREE.Mesh(ringGeo, neon); g.add(ring); }
        group.add(g);
        return { g: g, body: body, cap: capm, ring: ring };
      }
      c.real = build(world, mat, true);
      c.mir = build(mirror, mmat, false);
      var pm = poolMat0.clone(); pm.uniforms.uC.value = new THREE.Color(c.color); disposables.push(pm);
      c.pool = new THREE.Mesh(poolGeo, pm); c.pool.position.set(c.x, 0.012, c.z); c.pool.scale.set(9, 1, 9); c.pool.renderOrder = 3;
      scene.add(c.pool);
    });

    // --- «призрак» — всё бывшее дно (851 196 га) в том же масштабе: уходит вверх за кадр ---
    var GH = TOTAL * UNIT, GW = 1.5;
    var ghostGeo = keep(new THREE.ExtrudeGeometry(roundRect(GW, GW, 0.3), { depth: 1, bevelEnabled: false, curveSegments: 6 }));
    ghostGeo.rotateX(-Math.PI / 2);
    var ghostMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { uH: { value: GH }, uK: { value: 0 }, uStep: { value: 100000 * UNIT }, uC: { value: new THREE.Color(0xf2efe8) } },
      vertexShader: "varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=-mv.xyz; vY=(modelMatrix*vec4(position,1.0)).y; gl_Position=projectionMatrix*mv; }",
      fragmentShader: "uniform float uH,uK,uStep; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying float vY;" +
        " void main(){ float top=uH*uK; if(vY>top) discard; float fr=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.0);" +
        " float f=mod(vY,uStep); float tick=1.0-smoothstep(0.0,0.06,min(f,uStep-f));" +
        " float a=(0.045+fr*0.3+tick*0.3)*(1.0-smoothstep(uH*0.5,uH,vY));" +
        " a+= (1.0-smoothstep(0.0,0.12,top-vY))*0.5*step(0.001,uK);" +
        " gl_FragColor=vec4(uC,a); }"
    }));
    var ghost = new THREE.Mesh(ghostGeo, ghostMat);
    ghost.position.set(0.6, 0, -5.2); ghost.scale.y = GH; // сзади, в просвете между «гибелью» и «солончаками» (с учётом ракурса камеры)
    ghost.frustumCulled = false;
    scene.add(ghost);

    // --- пол: тёмное «стекло» + сетка ---
    var floorMat = keep(new THREE.MeshStandardMaterial({ color: 0x050605, roughness: 0.32, metalness: 0.2, transparent: true, opacity: 0.72, envMapIntensity: 0.25 }));
    var floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(240, 240)), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.renderOrder = 1;
    scene.add(floor);
    var gridMat = keep(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uC: { value: new THREE.Color(0xf2efe8) }, uLime: { value: new THREE.Color(0xd4ff3a) }, uT: { value: 0 } },
      vertexShader: "varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vP=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: "uniform vec3 uC,uLime; uniform float uT; varying vec2 vP;" +
        " float grid(vec2 p, float s){ vec2 g=abs(fract(p/s-0.5)-0.5)/fwidth(p/s); return 1.0-min(min(g.x,g.y),1.0); }" +
        " void main(){ float r=length(vP*vec2(1.0,1.3)); float fade=1.0-smoothstep(6.0,30.0,r);" +
        " float g1=grid(vP,1.0)*0.10, g2=grid(vP,5.0)*0.22; float wave=smoothstep(1.2,0.0,abs(r-uT))*0.35;" +
        " float a=(g1+g2)*fade + (g1+g2)*wave*4.0*fade; vec3 c=mix(uC,uLime,clamp(wave*2.0,0.0,1.0));" +
        " gl_FragColor=vec4(c,a); }"
    }));
    var grid = new THREE.Mesh(keep(new THREE.PlaneGeometry(120, 120)), gridMat);
    grid.rotation.x = -Math.PI / 2; grid.position.y = 0.006; grid.renderOrder = 2;
    scene.add(grid);

    // --- парящие частицы ---
    var NP = reduce ? 160 : 420, pg = keep(new THREE.BufferGeometry()), pa = new Float32Array(NP * 3), ps = new Float32Array(NP);
    for (var i = 0; i < NP; i++) { pa[i * 3] = (Math.random() - 0.5) * 34; pa[i * 3 + 1] = Math.random() * 16; pa[i * 3 + 2] = (Math.random() - 0.5) * 24 - 2; ps[i] = 0.2 + Math.random() * 0.6; }
    pg.setAttribute("position", new THREE.BufferAttribute(pa, 3));
    var dc = document.createElement("canvas"); dc.width = dc.height = 64;
    var dg = dc.getContext("2d"), gr = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    dg.fillStyle = gr; dg.fillRect(0, 0, 64, 64);
    var dotT = keep(new THREE.CanvasTexture(dc));
    var pMat = keep(new THREE.PointsMaterial({ map: dotT, color: 0xd4ff3a, size: 0.12, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    var motes = new THREE.Points(pg, pMat); motes.frustumCulled = false; scene.add(motes);

    // --- HTML-подписи (проекция 3D → экран) ---
    var lab = document.createElement("div");
    lab.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden";
    el.appendChild(lab);
    var FONT_D = "var(--display,'Montserrat',system-ui,sans-serif)", FONT_S = "var(--sans,'Onest',system-ui,sans-serif)";
    function mkLabel(colr, big) {
      var d = document.createElement("div");
      d.style.cssText = "position:absolute;left:0;top:0;transform:translate(-50%,-100%);text-align:center;white-space:nowrap;opacity:0;will-change:transform,opacity;text-shadow:0 2px 14px rgba(0,0,0,.85)";
      var v = document.createElement("div");
      v.style.cssText = "font:800 " + (big ? "clamp(17px,2.05vw,32px)" : "clamp(14px,1.5vw,22px)") + "/1 " + FONT_D + ";letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:" + colr;
      var n = document.createElement("div");
      n.style.cssText = "font:500 clamp(10px,.95vw,13px)/1.25 " + FONT_S + ";color:rgba(242,239,232,.78);margin-top:6px;max-width:15ch;white-space:normal;margin-left:auto;margin-right:auto";
      d.appendChild(v); d.appendChild(n); lab.appendChild(d);
      return { el: d, v: v, n: n };
    }
    COLS.forEach(function (c) { c.lab = mkLabel("#" + new THREE.Color(c.color).getHexString(), true); });
    var gLab = mkLabel("rgba(242,239,232,.85)", false);
    gLab.n.style.maxWidth = "18ch";

    function relabel() {
      COLS.forEach(function (c) { c.lab.n.textContent = tr(c.key); });
      gLab.n.textContent = tr("p3d_b_total");
    }
    relabel();
    function setVal(L, n) { L.v.innerHTML = fmt(n) + '<span style="font-size:.5em;font-weight:600;margin-left:.25em;opacity:.85">' + tr("p3d_b_ha") + "</span>"; }

    var W = 1, H = 1, dist = 26;
    function resize() {
      W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
      renderer.setSize(W, H, false);
      var asp = W / H;
      camera.aspect = asp;
      var shift = asp < 1.5 ? 0.15 : 0.2;
      camera.setViewOffset(W, H, -W * shift, 0, W, H);
      camera.updateProjectionMatrix();
      // правые ~55% кадра должны вместить ряд из 4 столбцов
      dist = 29 * Math.max(1, 1.78 / asp);
    }
    resize();

    var target = new THREE.Vector3(0.4, 2.9, 0), vv = new THREE.Vector3();
    function cameraAt(t) {
      var k = reduce ? 1 : easeOutCubic(clamp01(t / 4.5));
      var phi = -0.95 * (1 - k) + (-0.28 + (reduce ? 0 : Math.sin(t * 0.14) * 0.2)) * k;
      var r = dist * (1.25 - 0.25 * k);
      var y = 1.6 + 5.2 * k + (reduce ? 0 : Math.sin(t * 0.21) * 0.4 * k);
      camera.position.set(target.x + Math.sin(phi) * r, y, target.z + Math.cos(phi) * r);
      camera.lookAt(target);
    }

    var raf = 0, t0 = 0, last = 0, playing = false;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var t = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      cameraAt(t);
      camera.updateMatrixWorld();

      // призрак поднимается первым, медленно
      var gk = reduce ? clamp01(t / 1.2) : easeOutCubic(clamp01((t - 0.2) / 3.2));
      ghostMat.uniforms.uK.value = gk;
      gridMat.uniforms.uT.value = reduce ? -10 : (t * 9) % 60 - 2;

      COLS.forEach(function (c, i) {
        var dly = reduce ? 0.2 + i * 0.12 : 0.7 + i * 0.32;
        var x = (t - dly) / (reduce ? 0.9 : 1.15);
        var k = reduce ? easeOutCubic(clamp01(x)) : spring(clamp01(x / 1.4) * 1.4);
        var h = c.H * k, bodyH = Math.max(0, h - BEV);
        [c.real, c.mir].forEach(function (o) {
          o.g.visible = h > 0.002;
          o.body.scale.y = Math.max(0.0001, bodyH);
          o.cap.position.y = bodyH;
          if (o.ring) o.ring.position.y = bodyH;
        });
        var vis = clamp01(x * 2);
        c.mat.userData.rim.value = (1.1 + Math.sin(t * 1.6 + i * 1.3) * 0.25) * vis;
        c.pool.material.uniforms.uA.value = 0.3 * vis * (0.9 + 0.1 * Math.sin(t * 1.3 + i));
        c.neon.opacity = vis;
        // подпись: значение считает до точного числа без «перелёта»
        vv.set(c.x, h + 0.35, c.z).project(camera);
        var sx = (vv.x * 0.5 + 0.5) * W, sy = (-vv.y * 0.5 + 0.5) * H;
        c.lab.el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-100%)";
        c.lab.el.style.opacity = clamp01((x - 0.1) * 2.5).toFixed(3);
        var cv = Math.round(c.ha * easeOutCubic(clamp01(x / 1.1)));
        if (c.lastV !== cv) { setVal(c.lab, cv); c.lastV = cv; }
      });

      // подпись призрака: у верхушки или прижата к верху кадра
      vv.set(ghost.position.x, GH * gk, ghost.position.z).project(camera);
      var gx = (vv.x * 0.5 + 0.5) * W, gy = Math.max(H * 0.13, (-vv.y * 0.5 + 0.5) * H);
      gLab.el.style.transform = "translate(" + gx.toFixed(1) + "px," + gy.toFixed(1) + "px) translate(-50%,-100%)";
      gLab.el.style.opacity = (clamp01((t - 2.2) / 1.0) * 0.95).toFixed(3);
      var gv = Math.round(TOTAL * gk);
      if (gLab.lastV !== gv) { gLab.v.innerHTML = '<span style="font-size:.7em;opacity:.7">↑ </span>' + fmt(gv) + '<span style="font-size:.6em;font-weight:600;margin-left:.25em">' + tr("p3d_b_ha") + "</span>"; gLab.lastV = gv; }

      var arr = pg.attributes.position.array, sp = reduce ? 0.15 : 0.45;
      for (var i = 0; i < NP; i++) { arr[i * 3 + 1] += ps[i] * sp * dt; if (arr[i * 3 + 1] > 16) arr[i * 3 + 1] = 0; }
      pg.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    }

    function play() {
      pause();
      COLS.forEach(function (c) { c.lastV = -1; }); gLab.lastV = -1;
      t0 = last = performance.now();
      raf = requestAnimationFrame(frame); playing = true;
    }
    function pause() { if (raf) cancelAnimationFrame(raf); raf = 0; playing = false; }
    function relabelAll() { relabel(); COLS.forEach(function (c) { c.lastV = -1; }); gLab.lastV = -1; if (!playing) { COLS.forEach(function (c) { if (c.lab.el.style.opacity !== "0") setVal(c.lab, c.ha); }); } }
    function dispose() {
      pause();
      disposables.forEach(function (d) { if (d && d.dispose) d.dispose(); });
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
      if (cvs.parentNode) cvs.parentNode.removeChild(cvs);
      if (lab.parentNode) lab.parentNode.removeChild(lab);
    }
    cameraAt(0);
    return { play: play, pause: pause, resize: resize, dispose: dispose, relabel: relabelAll, get playing() { return playing; } };
  }

  SXP.bars = { mount: mount };
})();
