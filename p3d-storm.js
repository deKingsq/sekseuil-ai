/* p3d-storm.js - SXP.storm: salt storm over the dried Aral seabed (Problem slide).
   Pure illustration (procedural), no data. three r158 UMD (global THREE), classic script, works via file://.
   API: var ctl = SXP.storm.mount(el, opts) -> { play, pause, resize, dispose } or null without WebGL. */
(function () {
  "use strict";
  window.SXP = window.SXP || {};

  var STREAM_N = 60000, VORTEX_N = 34000, HAZE_N = 900;
  var VORTEX = [6, 0, -7];
  var BG = 0x070807;

  function rnd4(n) {
    var a = new Float32Array(n * 4);
    for (var i = 0; i < a.length; i++) a[i] = Math.random();
    return a;
  }
  function pointsGeo(n) {
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(rnd4(n), 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e5); // positions are computed in the shader
    return g;
  }
  function ease(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  /* ---------------------------------------------------------------- shaders */
  var COMMON = [
    "uniform float uTime; uniform float uBuild; uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uFog; uniform float uDens;",
    "float fogF(float d){ return 1.0 - exp(-pow(d*uDens, 1.35)); }"
  ].join("\n");

  var SKY_VS = [
    "varying vec3 vDir;",
    "void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }"
  ].join("\n");
  var SKY_FS = [
    COMMON,
    "varying vec3 vDir;",
    "uniform vec3 uTop;",
    "void main(){",
    "  vec3 d = normalize(vDir);",
    "  float h = d.y;",
    "  vec3 col = mix(uFog, uTop, smoothstep(-0.02, 0.42, h));",
    "  col = mix(col, uFog*0.92, smoothstep(0.0, -0.3, h));",
    "  float g = max(dot(d, uSun), 0.0);",
    "  float dim = mix(1.0, 0.55, uBuild);",
    "  col += vec3(1.0,0.74,0.45)*(pow(g,5.0)*0.16 + pow(g,40.0)*0.22)*dim;",
    "  col += vec3(1.0,0.86,0.66)*smoothstep(0.9990,0.9997,g)*0.12*dim + vec3(1.0,0.7,0.4)*pow(g,12.0)*0.1*dim;",
    // faint moving dust bands near horizon once the storm is up
    "  float band = sin(d.x*9.0 + uTime*0.25 + sin(d.x*23.0 - uTime*0.4)*0.6)*0.5+0.5;",
    "  col += vec3(0.32,0.27,0.2)*band*uBuild*0.18*smoothstep(0.35,0.02,h)*smoothstep(-0.05,0.03,h);",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  var GROUND_VS = [
    "varying vec3 vW;",
    "void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }"
  ].join("\n");
  var GROUND_FS = [
    COMMON,
    "varying vec3 vW;",
    "vec2 h2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }",
    "float h1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }",
    "float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);",
    "  return mix(mix(h1(i),h1(i+vec2(1,0)),u.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),u.x), u.y); }",
    "float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return s; }",
    // Voronoi border distance (two-pass, Quilez)
    "float voro(vec2 x){",
    "  vec2 n=floor(x), f=fract(x), mg, mr; float md=8.0;",
    "  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+h2(n+g)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }",
    "  md=8.0;",
    "  for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(float(i),float(j)); vec2 r=g+h2(n+g)-f;",
    "    if(dot(mr-r,mr-r)>0.00001) md=min(md, dot(0.5*(mr+r), normalize(r-mr))); }",
    "  return md;",
    "}",
    "void main(){",
    "  vec2 p = vW.xz;",
    "  float dist = length(vW - uCam);",
    "  vec2 w = vec2(fbm(p*0.08), fbm(p*0.08+5.3))*1.6;",
    "  vec2 q1 = p*0.42 + w;",
    "  float e1 = voro(q1);",
    "  float fw1 = fwidth(q1.x)+fwidth(q1.y);",
    "  float c1 = 1.0 - smoothstep(0.006, 0.028 + fw1*0.8, e1);",
    "  vec2 q2 = p*1.5 + w*2.0;",
    "  float e2 = voro(q2);",
    "  float fw2 = fwidth(q2.x)+fwidth(q2.y);",
    "  float c2 = (1.0 - smoothstep(0.004, 0.022 + fw2*0.8, e2)) * 0.55;",
    "  float far = smoothstep(18.0, 75.0, dist);",
    "  c1 *= 1.0 - far*0.85; c2 *= 1.0 - smoothstep(6.0, 30.0, dist);",
    "  float m = fbm(p*0.05);",
    "  vec3 salt = vec3(0.86,0.84,0.79), sand = vec3(0.76,0.64,0.45);",
    "  vec3 col = mix(salt, sand, smoothstep(0.35, 0.75, m));",
    "  col *= 0.9 + 0.12*vn(p*3.1);",
    "  float rim = smoothstep(0.22, 0.04, e1)*(1.0-far);",
    "  col += vec3(0.07)*rim;",                                // raised salt ridges along cracks
    "  col = mix(col, vec3(0.27,0.22,0.17), max(c1*0.9, c2));",
    // cloud shadows drifting with the wind, darker as the storm builds
    "  float cl = fbm(p*0.03 + vec2(-uTime*0.12, uTime*0.03));",
    "  float light = (0.62 + 0.38*smoothstep(0.3, 0.7, cl)) * mix(0.95, 0.62, uBuild);",
    "  col *= light;",
    // blowing salt streaks skimming the surface
    "  float st = fbm(vec2(p.x*0.09 - uTime*1.6, p.y*0.7 + sin(p.x*0.05)*2.0));",
    "  col += vec3(0.95,0.93,0.88)*smoothstep(0.55, 0.85, st)*0.28*uBuild*(1.0-far*0.6);",
    // warm sheen toward the low sun
    "  vec3 vd = normalize(vW - uCam);",
    "  col += vec3(0.5,0.34,0.18)*pow(max(dot(vd, uSun),0.0), 6.0)*0.35;",
    "  col = mix(col, uFog, fogF(dist));",
    "  gl_FragColor = vec4(col, 1.0);",
    "}"
  ].join("\n");

  var P_VS_HEAD = [
    COMMON,
    "attribute vec4 aSeed;",
    "uniform float uScale; uniform vec3 uVortex; uniform float uMaxPx;",
    "varying float vA; varying vec3 vC;",
    "#define TAU 6.2831853",
    "vec3 flow(vec3 p, float t){",
    "  return vec3(sin(p.y*1.1 + t*0.9 + p.z*0.7) + 0.5*sin(p.z*1.7 - t*1.3),",
    "              0.6*sin(p.x*0.9 + t*0.7) + 0.4*cos(p.z*1.3 + t*1.1),",
    "              cos(p.x*0.8 - t*0.8 + p.y*1.2) + 0.5*sin(p.y*1.9 + t*1.7));",
    "}"
  ].join("\n");

  var P_VS_MAIN = [
    "void main(){",
    "  vec4 s = aSeed; vec3 pos; vec3 pos0; float a = 1.0; float size; float lift;",
    "#if defined(VORTEX)",
    "  float hp = fract(s.y + uTime*(0.03 + 0.03*s.w));",
    "  bool skirt = fract(s.y*7.31 + s.z*3.7) < 0.22;",
    "  float h = skirt ? -log(1.0 - hp*0.95)*1.2 : hp*34.0;",
    "  float r = skirt ? 2.0 + s.z*s.z*18.0 : (1.1 + 12.0*pow(hp,1.5)) * (s.z < 0.75 ? mix(0.88, 1.1, s.z/0.75) : mix(0.4, 1.6, (s.z-0.75)*4.0));",
    "  float ang = s.x*TAU + uTime*(2.6/(0.6 + r*0.3)) - hp*2.0;",
    "  vec3 axis = uVortex + vec3(sin(h*0.12 + uTime*0.35)*3.5 + h*0.12, 0.0, cos(h*0.1 + uTime*0.27)*2.2);",
    "  pos = axis + vec3(cos(ang)*r, h, sin(ang)*r);",
    "  pos += flow(pos*0.22, uTime)*(0.25 + 0.9*hp);",
    "  float gr = 2.0 + s.z*16.0;",
    "  pos0 = uVortex + vec3(cos(s.x*TAU)*gr, 0.05, sin(s.x*TAU)*gr);",
    "  a = skirt ? smoothstep(0.0, 0.1, hp)*smoothstep(1.0, 0.5, hp)*0.8 : smoothstep(0.0, 0.06, hp)*smoothstep(1.0, 0.6, hp);",
    "  size = mix(0.06, 0.2, s.w*s.w);",
    "  lift = smoothstep(s.w*0.5, s.w*0.5 + 0.5, uBuild);",
    "  vec3 base = vec3(0.95,0.93,0.88);",
    "#elif defined(HAZE)",
    "  float span = 260.0;",
    "  float x = mod(s.x*span + uTime*(1.5 + s.y*3.5), span) - span*0.5;",
    "  bool nearV = s.w > 0.55;",
    "  pos = nearV ? uVortex + vec3(x*0.2, 1.0 + s.y*22.0, (s.z-0.5)*26.0)",
    "              : vec3(x, 0.6 + pow(s.y,2.0)*9.0, mix(-100.0, 6.0, s.z));",
    "  pos.y += sin(uTime*0.3 + s.x*30.0)*0.6;",
    "  pos0 = vec3(pos.x, 0.3, pos.z);",
    "  a = smoothstep(0.0, 0.08, fract(s.x + uTime*(1.5 + s.y*3.5)/span))*smoothstep(1.0, 0.92, fract(s.x + uTime*(1.5 + s.y*3.5)/span));",
    "  size = mix(5.0, 16.0, s.y);",
    "  lift = uBuild;",
    "  vec3 base = vec3(0.62,0.56,0.47);",
    "#else",
    // 55% of particles travel in shared curly ribbons (filaments), the rest is diffuse dust
    "  bool rib = s.y < 0.55;",
    "  float rid = floor(s.z*170.0);",
    "  vec4 rr = fract(sin(vec4(rid*12.9898, rid*78.233, rid*37.719, rid*91.37))*43758.5453);",
    "  float spd = rib ? mix(0.018, 0.034, rr.z) : mix(0.016, 0.045, s.y);",
    "  float p = rib ? fract(rr.w + uTime*spd) + (s.x - 0.5)*0.16 : fract(s.x + uTime*spd);",
    "  float pf = fract(p);",
    "  float hb = rib ? -log(1.0 - rr.y*0.97)*2.3 + (s.w-0.5)*0.25 : -log(1.0 - s.w*0.985)*1.8;",
    "  float z0 = rib ? mix(-70.0, 10.0, rr.x) + (fract(s.w*7.7)-0.5)*0.5 : mix(-85.0, 14.0, s.z);",
    "  pos = vec3(mix(-120.0, 120.0, pf), hb, z0);",
    "  float ca = rib ? pf*TAU*mix(4.0, 10.0, rr.z) + rr.x*40.0 - uTime*1.1 : pf*TAU*mix(3.0, 9.0, s.y) + s.z*60.0 - uTime*0.9;",
    "  float cr = rib ? mix(0.8, 3.2, rr.y)*(0.5 + hb*0.25) : mix(0.3, 2.4, fract(s.y*7.31))*(0.35 + hb*0.3);",
    "  pos.y += sin(ca)*cr; pos.z += cos(ca)*cr*0.8;",
    "  p = pf;",
    "  pos += flow(pos*vec3(0.11, 0.3, 0.11), uTime*0.8)*vec3(3.0, 1.0, 3.0);",
    "  vec2 d = pos.xz - uVortex.xz; float dl = length(d);",
    "  float sw = 2.2*exp(-dl*0.055)*uBuild; float c = cos(sw), sn = sin(sw);",
    "  pos.xz = uVortex.xz + mat2(c, -sn, sn, c)*d;",
    "  pos.y += 9.0*exp(-dl*0.07)*fract(s.y*3.7)*uBuild;",
    "  pos.y = abs(pos.y) + 0.03;",
    "  pos0 = vec3(mix(-120.0, 120.0, s.x), 0.03, z0);",
    "  a = smoothstep(0.0, 0.04, p)*smoothstep(1.0, 0.96, p);",
    "  size = mix(0.045, 0.15, pow(fract(s.w*13.7), 2.0));",
    "  lift = smoothstep(s.w*0.55, s.w*0.55 + 0.45, uBuild);",
    "  vec3 base = mix(vec3(0.95,0.93,0.88), vec3(0.86,0.75,0.57), fract(s.y*11.7));",
    "#endif",
    "  vec3 P = mix(pos0, pos, lift);",
    "  vec4 mv = viewMatrix*vec4(P, 1.0);",
    "  float dist = max(-mv.z, 0.05);",
    "  gl_Position = projectionMatrix*mv;",
    "  float px = size*uScale/dist;",
    "  gl_PointSize = clamp(px, 1.0, uMaxPx);",
    "  float sub = clamp(px/1.2, 0.0, 1.0);",
    "  vec3 col = base;",
    "  float glint = step(0.986, fract(s.x*37.13 + s.z*3.1));",
    "#ifndef HAZE",
    "  col = mix(col, vec3(1.0,0.72,0.36)*1.7*(0.6 + 0.4*sin(uTime*7.0 + s.y*90.0)), glint);",
    "#endif",
    "  vec3 vd = normalize(P - uCam);",
    "  float ph = pow(max(dot(vd, uSun), 0.0), 7.0);",
    "  col *= 1.0 + ph*vec3(1.2, 0.95, 0.7);",
    "  float fog = 1.0 - fogF(dist);",
    "  float nearF = smoothstep(1.5, 6.0, dist);",
    "#if defined(HAZE)",
    "  vA = a*0.07*lift*fog*smoothstep(2.0, 12.0, dist);",
    "#else",
    "#if defined(VORTEX)",
    "  vA = a*mix(0.18, 1.0 + glint*0.4, lift)*fog*nearF*sub;",
    "#else",
    "  vA = a*mix(0.18, 0.8 + glint*0.4, lift)*fog*nearF*sub;",
    "#endif",
    "#endif",
    "  vC = col;",
    "}"
  ].join("\n");

  var P_FS = [
    "varying float vA; varying vec3 vC;",
    "void main(){",
    "  float d = length(gl_PointCoord - 0.5)*2.0;",
    "  float a = 1.0 - smoothstep(0.0, 1.0, d);",
    "  a *= a;",
    "  if (a*vA < 0.002) discard;",
    "#if defined(HAZE)",
    "  gl_FragColor = vec4(vC, a*vA);",
    "#else",
    "  gl_FragColor = vec4(vC*a*vA, a*vA);",
    "#endif",
    "}"
  ].join("\n");

  /* ---------------------------------------------------------------- mount */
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
    var cv = renderer.domElement;
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    el.appendChild(cv);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 900);

    var FOG = new THREE.Color(0.2, 0.172, 0.14);
    var U = {
      uTime: { value: 0 }, uBuild: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Vector3(0.28, 0.1, -1).normalize() },
      uFog: { value: new THREE.Vector3(FOG.r, FOG.g, FOG.b) },
      uDens: { value: 0.015 },
      uTop: { value: new THREE.Vector3(0.027, 0.031, 0.027) },
      uScale: { value: 500 },
      uMaxPx: { value: 40 },
      uVortex: { value: new THREE.Vector3(VORTEX[0], VORTEX[1], VORTEX[2]) }
    };

    var disposables = [];
    function track(o) { disposables.push(o); return o; }

    // sky dome follows the camera
    var sky = new THREE.Mesh(track(new THREE.SphereGeometry(500, 48, 24)),
      track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false })));
    sky.renderOrder = -10;
    scene.add(sky);

    var groundGeo = track(new THREE.PlaneGeometry(700, 700, 1, 1));
    groundGeo.rotateX(-Math.PI / 2);
    var ground = new THREE.Mesh(groundGeo, track(new THREE.ShaderMaterial({
      uniforms: U, vertexShader: GROUND_VS, fragmentShader: GROUND_FS, extensions: { derivatives: true }
    })));
    scene.add(ground);

    function pts(n, define, blending, maxPx) {
      var defs = {}; if (define) defs[define] = "";
      var uni = Object.assign({}, U, { uMaxPx: { value: maxPx } });
      var m = track(new THREE.ShaderMaterial({
        uniforms: uni, defines: defs, vertexShader: P_VS_HEAD + "\n" + P_VS_MAIN, fragmentShader: P_FS,
        transparent: true, depthWrite: false, blending: blending
      }));
      var o = new THREE.Points(track(pointsGeo(n)), m);
      o.frustumCulled = false;
      scene.add(o);
      return o;
    }
    var k = reduce ? 0.6 : 1;
    var haze = pts(HAZE_N, "HAZE", THREE.NormalBlending, 700);
    haze.renderOrder = 1;
    var stream = pts(Math.round(STREAM_N * k), null, THREE.AdditiveBlending, 16);
    stream.renderOrder = 2;
    var vortex = pts(Math.round(VORTEX_N * k), "VORTEX", THREE.AdditiveBlending, 18);
    vortex.renderOrder = 3;

    // camera path: low, looking slightly up at the vortex; slow dolly forward
    var CAM_A = new THREE.Vector3(-11, 1.25, 27), CAM_B = new THREE.Vector3(-6, 1.9, 15);
    var TARGET = new THREE.Vector3(VORTEX[0] + 1, 8.5, VORTEX[2]);
    var lensShift = 0.28;

    function applyLens() {
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] = -lensShift; // move the optical centre right: hero sits center-right
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }

    var W = 0, H = 0;
    function resize() {
      var w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
      if (w === W && h === H) return;
      W = w; H = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      lensShift = camera.aspect > 1.5 ? 0.28 : 0.2;
      applyLens();
      var pr = renderer.getPixelRatio();
      var sc = 0.5 * h * pr / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      U.uScale.value = sc;
      [stream, vortex, haze].forEach(function (o) { o.material.uniforms.uScale.value = sc; });
    }

    var raf = 0, t0 = 0, last = 0, simT = 0, running = false;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      var te = (now - t0) / 1000;
      var dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now;
      var build = ease(te / (reduce ? 6 : 4));
      simT += dt * (0.25 + 0.75 * build) * (reduce ? 0.45 : 1);
      U.uTime.value = simT;
      U.uBuild.value = build;

      var dk = reduce ? 0.15 : 1 - Math.exp(-te / 22);
      camera.position.lerpVectors(CAM_A, CAM_B, dk);
      if (!reduce) {
        camera.position.y += Math.sin(te * 0.35) * 0.12;
        camera.position.x += Math.sin(te * 0.21) * 0.4;
      }
      camera.lookAt(TARGET);
      U.uCam.value.copy(camera.position);
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
    }

    var ctl = {
      play: function () {
        resize();
        cancelAnimationFrame(raf);
        t0 = last = performance.now();
        simT = 0;
        running = true;
        raf = requestAnimationFrame(frame);
      },
      pause: function () { running = false; cancelAnimationFrame(raf); raf = 0; },
      resize: function () { W = H = 0; resize(); if (!running) return; },
      dispose: function () {
        ctl.pause();
        disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) {}
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }
    };
    resize();
    return ctl;
  }

  window.SXP.storm = { mount: mount };
})();
