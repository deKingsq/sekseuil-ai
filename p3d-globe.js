/* SEKSEUIL AI - presentation scene: Earth from space + Landsat-like satellite, marker on the Aral Sea.
   API:  var ctl = SXP.globe.mount(el, opts)     // null if WebGL is unavailable
         ctl.play("intro" | "outro"); ctl.pause(); ctl.resize(); ctl.dispose();
   opts: { label: true (coordinate label at the marker), shift: number (horizontal composition shift, 0..0.3) }
   Textures: window.SX_EARTH = {day, lights, clouds} data URIs (data/earth-tex.js, pipeline/08_earth_tex.ps1).
   Classic script, no modules, no fetch - works via file:// and GitHub Pages. Needs global THREE (r158). */
(function () {
  "use strict";
  var SXP = window.SXP = window.SXP || {};

  var LIME = 0xd4ff3a, BG = 0x070807;
  var ARAL = { lat: 45.5, lon: 60.0 };
  var RO = 1.3;                         // orbit radius (stylised, Earth radius = 1)
  var WSAT = Math.PI * 2 / 38;          // orbit angular speed, rad/s (stylised)
  var SUN = new THREE.Vector3(1.0, 0.42, 0.5).normalize();

  // Camera shots. d = distance, el/az = camera elevation/azimuth (rad, az 0 = the Aral meridian),
  // tg = look-at point as fraction of the Aral surface vector, rot = extra Earth rotation (rad).
  var SHOTS = {
    intro: { dur: 8.0, from: { d: 17, el: 0.16, az: -0.6, tg: 0.0, rot: -2.6 },
             to: { d: 2.65, el: 0.50, az: 0.05, tg: 0.92, rot: 0 }, markerAt: 5.1, gridAt: 5.5, satPass: 8.8 },
    outro: { dur: 7.0, from: { d: 6.6, el: 0.30, az: 0.45, tg: 0.10, rot: 0.5 },
             to: { d: 4.7, el: 0.40, az: 0.06, tg: 0.22, rot: 0 }, markerAt: 0.5, gridAt: -1, satPass: 4.2 }
  };

  // --- math helpers ---
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function ioCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function oCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function oBack(t) { var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  // lat/lon -> point on THREE.SphereGeometry (u=0 at lon -180, north = +Y)
  function ll2v(lat, lon, r) {
    var phi = (lon + 180) / 180 * Math.PI, th = (90 - lat) / 180 * Math.PI;
    return new THREE.Vector3(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)).multiplyScalar(r || 1);
  }

  // --- canvas textures (allowed under file://, no taint) ---
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
  function radialTex(stops) {
    var s = 128, c = canvas(s, s), g = c.getContext("2d");
    var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (var i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return new THREE.CanvasTexture(c);
  }
  function foilTex() {
    var s = 256, c = canvas(s, s), g = c.getContext("2d"), i;
    g.fillStyle = "#a87a2a"; g.fillRect(0, 0, s, s);
    var rnd = mulberry(7);
    for (i = 0; i < 1400; i++) {
      var x = rnd() * s, y = rnd() * s, r = 6 + rnd() * 22;
      g.fillStyle = "hsla(" + (36 + rnd() * 12) + "," + (55 + rnd() * 30) + "%," + (28 + rnd() * 50) + "%,0.55)";
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
      g.lineTo(x + (rnd() - 0.5) * r * 2, y + (rnd() - 0.5) * r * 2);
      g.closePath(); g.fill();
    }
    g.strokeStyle = "rgba(60,35,5,0.35)"; g.lineWidth = 1;
    for (i = 0; i < 60; i++) { g.beginPath(); g.moveTo(rnd() * s, rnd() * s); g.lineTo(rnd() * s, rnd() * s); g.stroke(); }
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function panelTex() {
    var w = 512, h = 128, c = canvas(w, h), g = c.getContext("2d"), cx = 16, cy = 4, i, j;
    g.fillStyle = "#c9ced6"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#06102a"; g.fillRect(4, 4, w - 8, h - 8);
    var cw = (w - 8) / cx, ch = (h - 8) / cy;
    for (i = 0; i < cx; i++) for (j = 0; j < cy; j++) {
      var gr = g.createLinearGradient(0, 4 + j * ch, 0, 4 + (j + 1) * ch);
      gr.addColorStop(0, "#1b3d7a"); gr.addColorStop(1, "#0b1c44");
      g.fillStyle = gr; g.fillRect(4 + i * cw + 1.5, 4 + j * ch + 1.5, cw - 3, ch - 3);
    }
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function labelTex(lines) {
    var c = canvas(512, 128), g = c.getContext("2d");
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = "#d4ff3a";
    g.font = "700 54px Montserrat, 'Onest', 'Segoe UI', Arial, sans-serif"; g.textBaseline = "alphabetic";
    g.shadowColor = "rgba(0,0,0,0.8)"; g.shadowBlur = 10;
    g.fillText(lines[0], 6, 58);
    g.font = "500 30px 'IBM Plex Mono', Consolas, monospace"; g.fillStyle = "rgba(240,244,230,0.92)";
    g.fillText(lines[1], 8, 104);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // --- shaders ---
  var EARTH_VS = [
    "varying vec2 vUv; varying vec3 vN; varying vec3 vNL; varying vec3 vW;",
    "void main(){ vUv=uv; vNL=normal; vN=normalize(mat3(modelMatrix)*normal);",
    " vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }"
  ].join("\n");
  var EARTH_FS = [
    "uniform sampler2D uDay; uniform sampler2D uNight; uniform float uHasDay; uniform float uHasNight;",
    "uniform vec3 uSun; uniform vec3 uAral; uniform float uGrid;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vNL; varying vec3 vW;",
    "void main(){",
    " vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW); vec3 L=normalize(uSun);",
    " float ndl=dot(N,L); float day=smoothstep(-0.16,0.22,ndl);",
    " vec3 dc = uHasDay>0.5 ? texture2D(uDay,vUv).rgb : mix(vec3(0.05,0.12,0.25),vec3(0.35,0.3,0.2),step(0.5,fract(vUv.x*8.0)));",
    " vec3 col = dc*(0.035+1.12*pow(max(ndl,0.0),0.75));",
    // night side: city lights + faint continents
    " vec3 nl = uHasNight>0.5 ? texture2D(uNight,vUv).rgb : vec3(0.0);",
    " col += (nl*vec3(1.0,0.78,0.45)*1.5 + dc*vec3(0.03,0.04,0.06))*(1.0-day);",
    // ocean sun glint
    " float ocean=smoothstep(0.02,0.10,dc.b-dc.r)*(1.0-smoothstep(0.30,0.55,dc.g));",
    " float rv=max(dot(reflect(-L,N),V),0.0);",
    " col += vec3(1.0,0.94,0.82)*(pow(rv,70.0)*0.9+pow(rv,10.0)*0.10)*ocean*day;",
    // atmospheric haze on the limb, lime tint at the terminator
    " float fr=pow(1.0-max(dot(N,V),0.0),2.6);",
    " col += vec3(0.31,0.70,1.0)*fr*(0.08+0.95*smoothstep(-0.25,0.5,ndl));",
    " col += vec3(0.83,1.0,0.23)*fr*exp(-ndl*ndl*18.0)*0.45;",
    // target graticule around the Aral (2 deg)
    " if(uGrid>0.001){",
    "  float dA=dot(normalize(vNL),uAral); float m=smoothstep(0.970,0.992,dA)*uGrid;",
    "  vec2 g=vec2(vUv.x*180.0, vUv.y*90.0); vec2 f=abs(fract(g-0.5)-0.5)/max(fwidth(g),vec2(1e-4));",
    "  float ln=1.0-min(min(f.x,f.y),1.0);",
    "  col=mix(col, vec3(0.83,1.0,0.23), ln*m*0.38);",
    "  col += vec3(0.83,1.0,0.23)*m*0.02;",
    " }",
    " gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");
  var CLOUD_FS = [
    "uniform sampler2D uClouds; uniform vec3 uSun; uniform vec3 uAralW;",
    "varying vec2 vUv; varying vec3 vN; varying vec3 vNL; varying vec3 vW;",
    "void main(){",
    " vec3 N=normalize(vN); float ndl=dot(N,normalize(uSun));",
    " float c=texture2D(uClouds,vUv).r;",
    " float clear=1.0-smoothstep(0.986,0.997,dot(N,uAralW));",   // keep the sky over the Aral clear
    " float a=c*0.78*clear*(0.18+0.82*smoothstep(-0.25,0.2,ndl));",
    " vec3 col=vec3(1.0)*(0.04+0.96*smoothstep(-0.12,0.45,ndl));",
    " gl_FragColor=vec4(col,a);",
    "}"
  ].join("\n");
  var ATM_VS = [
    "varying vec3 vN; varying vec3 vW;",
    "void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz;",
    " gl_Position=projectionMatrix*viewMatrix*w; }"
  ].join("\n");
  var ATM_FS = [
    "uniform vec3 uSun; uniform float uK; varying vec3 vN; varying vec3 vW;",
    "void main(){",
    " vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW);",
    " float d=-dot(N,V); float g=pow(clamp(d*2.0,0.0,1.0),3.0);",
    " float ndl=dot(N,normalize(uSun)); float lit=smoothstep(-0.45,0.5,ndl);",
    " vec3 c=mix(vec3(0.83,1.0,0.23),vec3(0.31,0.70,1.0),smoothstep(-0.25,0.35,ndl));",
    " gl_FragColor=vec4(c*g*(0.10+1.25*lit)*uK,1.0);",
    "}"
  ].join("\n");
  var STAR_VS = [
    "attribute float aSize; attribute float aPh; attribute vec3 aCol; uniform float uTime; uniform float uDpr; uniform float uTw;",
    "varying vec3 vC; varying float vA;",
    "void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv;",
    " gl_PointSize=aSize*uDpr; vA=1.0-uTw*(0.45+0.45*sin(uTime*(0.7+aPh*1.6)+aPh*40.0)); vC=aCol; }"
  ].join("\n");
  var STAR_FS = [
    "varying vec3 vC; varying float vA;",
    "void main(){ float r=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,r); a*=a; gl_FragColor=vec4(vC*a*vA,1.0); }"
  ].join("\n");
  // orbit line / ground swath: aTh = orbit angle of vertex, uSat = satellite angle (moves toward smaller angles)
  var TRAIL_VS = [
    "attribute float aTh; attribute float aX; varying float vB; varying float vX; uniform float uSat;",
    "void main(){ vB=mod(aTh-uSat,6.2831853); vX=aX; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }"
  ].join("\n");
  var ORBIT_FS = [
    "varying float vB; varying float vX; uniform float uA;",
    "void main(){ float a=0.13+0.85*exp(-vB*1.4); vec3 c=mix(vec3(0.75,0.85,0.9),vec3(0.83,1.0,0.23),exp(-vB*0.9));",
    " gl_FragColor=vec4(c*a*uA,1.0); }"
  ].join("\n");
  var SWATH_FS = [
    "varying float vB; varying float vX; uniform float uA;",
    "void main(){ if(vB>6.2) discard; float a=exp(-vB*2.2)*(0.35+0.65*smoothstep(0.55,1.0,abs(vX)));",
    " a*=0.75+0.25*sin(vB*700.0);",
    " gl_FragColor=vec4(vec3(0.83,1.0,0.23)*a*0.36*uA,1.0); }"
  ].join("\n");
  var BEAM_VS = "attribute float aV; varying float vV; void main(){ vV=aV; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
  var BEAM_FS = [
    "varying float vV; uniform float uTime; uniform float uA;",
    "void main(){ float b=0.55+0.45*sin(vV*26.0-uTime*7.0); float a=(0.04+0.26*vV*vV)*b;",
    " gl_FragColor=vec4(vec3(0.83,1.0,0.23)*a*uA,1.0); }"
  ].join("\n");

  function addMat(o) { o.transparent = true; o.depthWrite = false; o.blending = THREE.AdditiveBlending; return new THREE.ShaderMaterial(o); }
  function basicAdd(color, op) {
    return new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: op == null ? 1 : op, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  }

  // --- satellite built from primitives (model units, scaled later) ---
  function buildSatellite(envMap) {
    var g = new THREE.Group();
    var foil = new THREE.MeshStandardMaterial({ map: foilTex(), color: 0xffffff, metalness: 0.85, roughness: 0.32, envMap: envMap, envMapIntensity: 1.4 });
    var white = new THREE.MeshStandardMaterial({ color: 0xe8ebef, metalness: 0.2, roughness: 0.45, envMap: envMap, envMapIntensity: 0.8 });
    var dark = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.6, roughness: 0.3, envMap: envMap });
    var silver = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25, envMap: envMap });
    var pmat = new THREE.MeshStandardMaterial({ map: panelTex(), metalness: 0.55, roughness: 0.22, envMap: envMap, envMapIntensity: 1.2 });
    function box(w, h, d, m, x, y, z) { var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x || 0, y || 0, z || 0); g.add(b); return b; }
    box(0.56, 0.5, 0.95, foil);                        // bus
    box(0.6, 0.06, 0.98, white, 0, 0.28, 0);           // top deck
    box(0.36, 0.3, 0.42, white, 0, -0.4, 0.18);        // OLI instrument
    box(0.26, 0.2, 0.26, foil, 0, -0.36, -0.26);       // TIRS
    var lens = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.1, 24), dark); lens.position.set(0, -0.6, 0.18); g.add(lens);
    var glow = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.1, 32), basicAdd(LIME, 0.9));
    glow.rotation.x = Math.PI / 2; glow.position.set(0, -0.656, 0.18); g.add(glow);
    // wings
    for (var s = -1; s <= 1; s += 2) {
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 10), silver);
      arm.rotation.z = Math.PI / 2; arm.position.set(s * 0.48, 0.05, 0); g.add(arm);
      var wing = new THREE.Group(); wing.position.set(s * 0.69, 0.05, 0); wing.rotation.x = 0.35; g.add(wing);
      var pn = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.014, 0.5), pmat); pn.position.x = s * 0.85; wing.add(pn);
      var fr = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.02, 0.02), silver); fr.position.set(s * 0.85, 0, 0); wing.add(fr);
    }
    // antennas
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), silver); rod.position.set(0.15, 0.5, -0.36); g.add(rod);
    var dish = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 8, 0, Math.PI * 2, 0, 0.75), white);
    dish.material = white; dish.position.set(-0.12, -0.42, -0.5); dish.rotation.x = Math.PI; g.add(dish);
    var dishRod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), silver); dishRod.position.set(-0.12, -0.3, -0.5); g.add(dishRod);
    var blink = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), basicAdd(LIME, 1)); blink.position.set(0.15, 0.76, -0.36); g.add(blink);
    g.userData.blink = blink;
    return g;
  }

  function mount(el, opts) {
    opts = opts || {};
    if (!el || !window.THREE) return null;
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    } catch (e) { return null; }
    if (!renderer || !renderer.getContext()) return null;

    var reduce = false;
    try { reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(BG, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    var cv = renderer.domElement;
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    el.appendChild(cv);

    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(35, 16 / 9, 0.01, 400);

    // Aral vectors
    var aralL = ll2v(ARAL.lat, ARAL.lon, 1);
    var rotF = -Math.atan2(aralL.x, aralL.z);                 // Earth rotation that faces the Aral to +Z
    var aralF = aralL.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), rotF); // its world direction then

    // textures
    var TEX = window.SX_EARTH || {};
    var loader = new THREE.TextureLoader(), texs = [], aniso = renderer.capabilities.getMaxAnisotropy();
    function loadTex(uri, cb) {
      if (!uri) return null;
      var t = loader.load(uri, function () { cb && cb(); if (!running && played) renderOnce(); });
      t.anisotropy = Math.min(8, aniso); texs.push(t); return t;
    }

    // Earth
    var earthG = new THREE.Group(); scene.add(earthG);
    var eu = {
      uDay: { value: null }, uNight: { value: null }, uHasDay: { value: 0 }, uHasNight: { value: 0 },
      uSun: { value: SUN }, uAral: { value: aralL }, uGrid: { value: 0 }
    };
    eu.uDay.value = loadTex(TEX.day, function () { eu.uHasDay.value = 1; });
    eu.uNight.value = loadTex(TEX.lights, function () { eu.uHasNight.value = 1; });
    var earthMat = new THREE.ShaderMaterial({ uniforms: eu, vertexShader: EARTH_VS, fragmentShader: EARTH_FS });
    earthMat.extensions = { derivatives: true };
    var earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), earthMat);
    earthG.add(earth);

    var clouds = null, cu = null;
    if (TEX.clouds) {
      cu = { uClouds: { value: null }, uSun: { value: SUN }, uAralW: { value: new THREE.Vector3() } };
      cu.uClouds.value = loadTex(TEX.clouds);
      clouds = new THREE.Mesh(new THREE.SphereGeometry(1.008, 128, 80),
        new THREE.ShaderMaterial({ uniforms: cu, vertexShader: EARTH_VS, fragmentShader: CLOUD_FS, transparent: true, depthWrite: false }));
      earthG.add(clouds);
    }

    // atmosphere shell + wide halo
    var atmU = { uSun: { value: SUN }, uK: { value: 1 } };
    var atm = new THREE.Mesh(new THREE.SphereGeometry(1.16, 96, 64), addMat({ uniforms: atmU, vertexShader: ATM_VS, fragmentShader: ATM_FS, side: THREE.BackSide }));
    scene.add(atm);
    var haloTex = radialTex([[0, "rgba(79,179,255,0.0)"], [0.5, "rgba(79,179,255,0.20)"], [0.62, "rgba(79,179,255,0.10)"], [0.8, "rgba(79,179,255,0.03)"], [1, "rgba(79,179,255,0)"]]);
    var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    halo.scale.set(3.9, 3.9, 1); scene.add(halo);

    // starfield
    var NS = reduce ? 2200 : 3600, rnd = mulberry(42);
    var sp = new Float32Array(NS * 3), ss = new Float32Array(NS), sph = new Float32Array(NS), sc = new Float32Array(NS * 3);
    for (var i = 0; i < NS; i++) {
      var u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = 90 + rnd() * 60, q = Math.sqrt(1 - u * u);
      sp[i * 3] = q * Math.cos(a) * r; sp[i * 3 + 1] = u * r; sp[i * 3 + 2] = q * Math.sin(a) * r;
      var big = rnd(); ss[i] = big > 0.985 ? 3.2 + rnd() * 1.6 : 0.9 + Math.pow(rnd(), 2.0) * 2.6; sph[i] = rnd();
      var k = rnd(), cr = 1, cg = 1, cb = 1;
      if (k < 0.12) { cr = 0.7; cg = 0.85; cb = 1; } else if (k < 0.18) { cr = 1; cg = 0.88; cb = 0.7; } else if (k < 0.2) { cr = 0.85; cg = 1; cb = 0.45; }
      var br = 0.55 + rnd() * 0.45; sc[i * 3] = cr * br; sc[i * 3 + 1] = cg * br; sc[i * 3 + 2] = cb * br;
    }
    var sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    sg.setAttribute("aSize", new THREE.BufferAttribute(ss, 1));
    sg.setAttribute("aPh", new THREE.BufferAttribute(sph, 1));
    sg.setAttribute("aCol", new THREE.BufferAttribute(sc, 3));
    var starU = { uTime: { value: 0 }, uDpr: { value: dpr }, uTw: { value: reduce ? 0 : 1 } };
    var stars = new THREE.Points(sg, addMat({ uniforms: starU, vertexShader: STAR_VS, fragmentShader: STAR_FS }));
    stars.frustumCulled = false; scene.add(stars);

    // lights (for the satellite)
    var sunL = new THREE.DirectionalLight(0xfff4e6, 3.2); sunL.position.copy(SUN).multiplyScalar(10); scene.add(sunL);
    scene.add(new THREE.HemisphereLight(0x8fb8e0, 0x0a1020, 0.35));

    // environment for metallic satellite
    var envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { uSun: { value: SUN } },
      vertexShader: "varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 uSun; varying vec3 vD; void main(){ vec3 d=normalize(vD); float s=max(dot(d,uSun),0.0);" +
        " vec3 c=vec3(0.015,0.02,0.03)+vec3(1.0,0.95,0.85)*(pow(s,80.0)*30.0+pow(s,6.0)*0.6)+vec3(0.12,0.35,0.7)*0.35*smoothstep(0.3,-0.7,d.y)" +
        "+vec3(0.6,0.75,0.9)*0.15*smoothstep(0.0,0.9,d.y); gl_FragColor=vec4(c,1.0); }"
    })));
    var pmrem = new THREE.PMREMGenerator(renderer);
    var envRT = pmrem.fromScene(envScene, 0.03);
    pmrem.dispose();

    // orbit frame: great circle through the (final) Aral direction, slightly tilted from polar
    var e1 = aralF.clone();
    var e2 = new THREE.Vector3(0, 1, 0).sub(e1.clone().multiplyScalar(e1.y)).normalize().applyAxisAngle(e1, 0.17);
    var en = new THREE.Vector3().crossVectors(e1, e2).normalize();
    function orbitPt(th, r, out) { return (out || new THREE.Vector3()).copy(e1).multiplyScalar(Math.cos(th) * r).addScaledVector(e2, Math.sin(th) * r); }

    var NO = 512, op = new Float32Array((NO + 1) * 3), oth = new Float32Array(NO + 1), ox = new Float32Array(NO + 1), tmp = new THREE.Vector3();
    for (i = 0; i <= NO; i++) { var th = i / NO * Math.PI * 2; orbitPt(th, RO, tmp); op[i * 3] = tmp.x; op[i * 3 + 1] = tmp.y; op[i * 3 + 2] = tmp.z; oth[i] = th; }
    var og = new THREE.BufferGeometry();
    og.setAttribute("position", new THREE.BufferAttribute(op, 3)); og.setAttribute("aTh", new THREE.BufferAttribute(oth, 1)); og.setAttribute("aX", new THREE.BufferAttribute(ox, 1));
    var orbU = { uSat: { value: 0 }, uA: { value: 1 } };
    var orbit = new THREE.Line(og, addMat({ uniforms: orbU, vertexShader: TRAIL_VS, fragmentShader: ORBIT_FS }));
    scene.add(orbit);

    // ground swath ribbon (scanned strip behind the satellite)
    var HW = 0.032, RS = 1.012, wp = [], wth = [], wx = [], wi = [];
    for (i = 0; i <= NO; i++) {
      var t2 = i / NO * Math.PI * 2, c0 = orbitPt(t2, 1, new THREE.Vector3());
      for (var sgn = -1; sgn <= 1; sgn += 2) {
        var p = c0.clone().addScaledVector(en, sgn * HW).normalize().multiplyScalar(RS);
        wp.push(p.x, p.y, p.z); wth.push(t2); wx.push(sgn);
      }
      if (i < NO) { var b0 = i * 2; wi.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
    }
    var wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute("aTh", new THREE.Float32BufferAttribute(wth, 1)); wg.setAttribute("aX", new THREE.Float32BufferAttribute(wx, 1));
    wg.setIndex(wi);
    var swU = { uSat: { value: 0 }, uA: { value: 1 } };
    var swath = new THREE.Mesh(wg, addMat({ uniforms: swU, vertexShader: TRAIL_VS, fragmentShader: SWATH_FS, side: THREE.DoubleSide }));
    scene.add(swath);

    // satellite
    var satRoot = new THREE.Group(); scene.add(satRoot);
    var satModel = buildSatellite(envRT.texture); satModel.scale.setScalar(0.05); satRoot.add(satModel);
    // scanning beam: thin pyramid from the sensor to a cross-track line on the ground
    var gy = -(RO - RS) + 0.002, ay = -0.033, HT = 0.005;
    var bpos = [], bv = [];
    var corners = [[-HW, -HT], [HW, -HT], [HW, HT], [-HW, HT]];
    for (i = 0; i < 4; i++) {
      var c1 = corners[i], c2 = corners[(i + 1) % 4];
      bpos.push(0, ay, 0.009, c1[0], gy, c1[1], c2[0], gy, c2[1]); bv.push(0, 1, 1);
    }
    var bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bpos, 3)); bg.setAttribute("aV", new THREE.Float32BufferAttribute(bv, 1));
    var beamU = { uTime: { value: 0 }, uA: { value: 1 } };
    var beam = new THREE.Mesh(bg, addMat({ uniforms: beamU, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, side: THREE.DoubleSide }));
    satRoot.add(beam);
    var foot = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 0.012), basicAdd(LIME, 0.95));
    foot.rotation.x = -Math.PI / 2; foot.position.y = gy + 0.001; satRoot.add(foot);
    var footGlowTex = radialTex([[0, "rgba(212,255,58,0.7)"], [0.4, "rgba(212,255,58,0.18)"], [1, "rgba(212,255,58,0)"]]);
    var footGlow = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2.6, 0.06), new THREE.MeshBasicMaterial({ map: footGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    footGlow.rotation.x = -Math.PI / 2; footGlow.position.y = gy + 0.0005; satRoot.add(footGlow);
    var satGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTex([[0, "rgba(255,250,230,0.55)"], [0.25, "rgba(212,255,58,0.12)"], [1, "rgba(212,255,58,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    satGlow.scale.set(0.22, 0.22, 1); satRoot.add(satGlow);

    // Aral marker (child of the Earth, tangent to the surface)
    var mk = new THREE.Group();
    mk.position.copy(aralL).multiplyScalar(1.014);
    mk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aralL);
    earthG.add(mk);
    var mkIn = new THREE.Group(); mk.add(mkIn);
    var core = new THREE.Mesh(new THREE.CircleGeometry(0.008, 24), basicAdd(LIME, 1)); mkIn.add(core);
    var coreGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshBasicMaterial({ map: radialTex([[0, "rgba(212,255,58,0.95)"], [0.25, "rgba(212,255,58,0.35)"], [1, "rgba(212,255,58,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    mkIn.add(coreGlow);
    var ret = new THREE.Group(); mkIn.add(ret);
    ret.add(new THREE.Mesh(new THREE.RingGeometry(0.031, 0.0345, 64), basicAdd(LIME, 0.95)));
    for (i = 0; i < 4; i++) {
      var tk = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.0028), basicAdd(LIME, 0.95));
      var ang = i * Math.PI / 2; tk.position.set(Math.cos(ang) * 0.043, Math.sin(ang) * 0.043, 0); tk.rotation.z = ang; ret.add(tk);
    }
    var pulses = [];
    for (i = 0; i < 3; i++) { var pr = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.0, 72), basicAdd(LIME, 0)); mkIn.add(pr); pulses.push(pr); }
    var pinG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0.1)]);
    var pin = new THREE.Line(pinG, new THREE.LineBasicMaterial({ color: LIME, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
    mkIn.add(pin);
    var label = null, labelLines = ["АРАЛ", "45.5°N  60.0°E"];
    if (opts.label !== false) {
      label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(labelLines), transparent: true, depthWrite: false, toneMapped: false }));
      label.center.set(0, 0.2); label.scale.set(0.16, 0.04, 1); label.position.set(0.006, 0, 0.1); mkIn.add(label);
      try { document.fonts && document.fonts.ready.then(function () { if (!label) return; var old = label.material.map; label.material.map = labelTex(labelLines); old.dispose(); if (!running && played) renderOnce(); }); } catch (e) {}
    }

    // --- state ---
    var variant = "intro", running = false, played = false, raf = 0, t0 = 0, W = 1, H = 1, aspK = 1;
    var tv = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3(), rt = new THREE.Vector3(), mtx = new THREE.Matrix4(), tgt = new THREE.Vector3();

    function layout() {
      W = Math.max(1, el.clientWidth); H = Math.max(1, el.clientHeight);
      var asp = W / H;
      var shift = opts.shift != null ? opts.shift : asp >= 1.5 ? 0.2 : asp >= 1.2 ? 0.15 : 0;
      aspK = asp >= 1.5 ? 1 : asp >= 1.2 ? 1.1 : 1.6;
      renderer.setSize(W, H, false);
      cam.aspect = asp;
      cam.setViewOffset(W, H, -shift * W, 0, W, H);
      cam.updateProjectionMatrix();
    }

    function update(t) {
      var S = SHOTS[variant], F = S.from, T = S.to;
      var k = clamp01(t / S.dur), e = ioCubic(k), eo = oCubic(clamp01(t / (S.dur * 0.9)));
      var u = Math.max(0, t - S.dur), w = reduce ? 0 : sstep(0, 5, u);
      var d = F.d * Math.pow(T.d / F.d, e) * aspK * (1 + 0.03 * Math.sin(u * 0.07) * w);
      var el_ = lerp(F.el, T.el, e) + 0.03 * Math.sin(u * 0.083) * w;
      var az = lerp(F.az, T.az, e) + 0.07 * Math.sin(u * 0.11) * w;
      var rot = rotF + lerp(F.rot, T.rot, eo) + 0.05 * Math.sin(u * 0.05) * w;
      earthG.rotation.y = rot;
      if (clouds) clouds.rotation.y = reduce ? 0 : t * 0.005;
      cam.position.set(Math.sin(az) * Math.cos(el_), Math.sin(el_), Math.cos(az) * Math.cos(el_)).multiplyScalar(d);
      tgt.copy(aralF).multiplyScalar(lerp(F.tg, T.tg, e));
      cam.lookAt(tgt);

      // marker
      mk.updateMatrixWorld(true);
      var mA = clamp01((t - S.markerAt) / 0.9), ms = oBack(mA) * Math.min(1.8, Math.max(1, d / 2.8));
      mk.visible = mA > 0.001;
      mkIn.scale.setScalar(Math.max(ms, 0.0001));
      var tp = reduce ? 0.35 : t;
      for (var i = 0; i < 3; i++) {
        var ph = (tp * 0.42 + i / 3) % 1;
        pulses[i].scale.setScalar(0.014 + ph * 0.095);
        pulses[i].material.opacity = Math.pow(1 - ph, 1.6) * 0.85 * mA;
      }
      ret.rotation.z = reduce ? 0 : t * 0.25;
      coreGlow.scale.setScalar(1 + 0.25 * Math.sin(tp * 3.2));
      if (label) label.material.opacity = clamp01((t - S.markerAt - 0.6) / 0.8);
      eu.uGrid.value = S.gridAt >= 0 ? sstep(S.gridAt, S.gridAt + 1.6, t) : 0;
      if (cu) cu.uAralW.value.copy(aralL).applyAxisAngle(up.set(0, 1, 0), rot);

      // satellite
      var th = -(t - S.satPass) * WSAT;
      orbitPt(th, RO, satRoot.position);
      up.copy(satRoot.position).normalize();
      fw.copy(e1).multiplyScalar(Math.sin(th)).addScaledVector(e2, -Math.cos(th)).normalize(); // velocity dir
      rt.crossVectors(up, fw).normalize();
      mtx.makeBasis(rt, up, fw); satRoot.quaternion.setFromRotationMatrix(mtx);
      var thm = ((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      orbU.uSat.value = thm; swU.uSat.value = thm;
      var lit = sstep(-0.3, 0.2, up.dot(SUN));
      beamU.uA.value = 0.35 + 0.65 * lit; beamU.uTime.value = t;
      satModel.userData.blink.visible = reduce || (t % 1.6) < 0.12;
      var fade = variant === "intro" ? sstep(0.3, 2.0, t) : sstep(0, 1.2, t);
      orbU.uA.value = fade; swU.uA.value = fade;

      starU.uTime.value = t;
      stars.rotation.y = reduce ? 0 : t * 0.002;
      atmU.uK.value = 1;
    }

    function renderOnce() { renderer.render(scene, cam); }
    function frame(now) {
      raf = requestAnimationFrame(frame);
      update((now - t0) / 1000);
      renderer.render(scene, cam);
    }

    var ro = null;
    if (window.ResizeObserver) { ro = new ResizeObserver(function () { ctl.resize(); }); ro.observe(el); }

    var ctl = {
      play: function (v) {
        variant = SHOTS[v] ? v : "intro";
        cancelAnimationFrame(raf); raf = 0;
        layout(); played = true;
        if (reduce) { running = false; update(SHOTS[variant].dur + 0.01); renderOnce(); return; }
        running = true; t0 = performance.now();
        raf = requestAnimationFrame(frame);
      },
      pause: function () { running = false; cancelAnimationFrame(raf); raf = 0; },
      resize: function () {
        if (!renderer) return;
        var w0 = W, h0 = H; layout();
        if (!running && played && (w0 !== W || h0 !== H)) { if (reduce) update(SHOTS[variant].dur + 0.01); renderOnce(); }
      },
      dispose: function () {
        ctl.pause();
        if (ro) ro.disconnect();
        scene.traverse(function (o) {
          if (o.geometry) o.geometry.dispose();
          var m = o.material; if (!m) return;
          (Array.isArray(m) ? m : [m]).forEach(function (mm) {
            for (var key in mm) if (mm[key] && mm[key].isTexture) mm[key].dispose();
            if (mm.uniforms) for (var un in mm.uniforms) { var vv = mm.uniforms[un].value; if (vv && vv.isTexture) vv.dispose(); }
            mm.dispose();
          });
        });
        envScene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        texs.forEach(function (t) { t.dispose(); });
        envRT.dispose();
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) {}
        if (cv.parentNode) cv.parentNode.removeChild(cv);
        renderer = null; label = null;
      }
    };
    // test hooks (not part of the contract): render a still frame at time t
    ctl._seek = function (v, t) { ctl.pause(); variant = SHOTS[v] ? v : "intro"; layout(); played = true; update(t); renderOnce(); };
    ctl._dbg = { cam: cam, render: renderOnce, eu: eu, mk: mk };
    layout();
    return ctl;
  }

  SXP.globe = { mount: mount, version: "1.0" };
})();
