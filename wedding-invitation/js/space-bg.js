/* space-bg.js  (Three.js r128)
 * Night sky for the wedding invitation:
 *  - stars that shine and dim on a 3-second cycle (random phase per star)
 *  - 13 constellations, incl. a heart and the Gemini twins
 *  - white waning-crescent moon in the upper right
 *  - soft wine/gold nebula glow + occasional shooting stars
 * Load AFTER three.min.js. Creates its own fixed, click-through <canvas>.
 */
(function () {
  'use strict';
  if (!window.THREE) { console.warn('space-bg: Three.js not loaded'); return; }

  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CYCLE = 3;                       // seconds for one shine/dim cycle
  var OMEGA = (Math.PI * 2) / CYCLE;   // radians per second

  // ---------- canvas (CSS gradient doubles as fallback if WebGL fails) ----------
  var canvas = document.createElement('canvas');
  canvas.id = 'space-bg';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed', top: '0', left: '0', width: '100%', height: '100%',
    zIndex: '-1', pointerEvents: 'none',
    background:
      'radial-gradient(ellipse at 15% 8%, #3b1230 0%, transparent 55%),' +
      'radial-gradient(ellipse at 88% 88%, #2a1030 0%, transparent 50%),' +
      'linear-gradient(#08060b, #0d0911 60%, #120a14)'
  });
  document.body.prepend(canvas);

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (e) { console.warn('space-bg: WebGL unavailable', e); return; }

  var PR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(PR);
  renderer.outputEncoding = THREE.sRGBEncoding;

  var scene = new THREE.Scene();
  var FOV = 60;
  var TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  var camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 3000);
  var W = window.innerWidth, H = window.innerHeight, aspect = W / H;
  var isSmall = W < 700;

  function halfH(d) { return d * TAN; }
  function halfW(d) { return d * TAN * aspect; }

  // ---------- helpers ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function glowTexture(color) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 256;
    var g = cv.getContext('2d');
    var c = new THREE.Color(color);
    var rgb = Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255);
    var grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(' + rgb + ',0.55)');
    grad.addColorStop(0.5, 'rgba(' + rgb + ',0.18)');
    grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(cv);
  }

  // white waning crescent (lit on the left, like a "(" shape). Only the crescent
  // is drawn: no full-disc outline, and the glow follows the crescent's shape.
  function crescentTexture() {
    var S = 512, R = S * 0.34, cx = S / 2, cy = S / 2, r = rng(9), i;
    var cv = document.createElement('canvas'); cv.width = cv.height = S;
    var g = cv.getContext('2d');
    var off = document.createElement('canvas'); off.width = off.height = S;
    var og = off.getContext('2d');

    // lit disc: brightest on the outer limb, slightly cooler toward the inside
    var grad = og.createRadialGradient(cx - R * 0.8, cy, 0, cx - R * 0.1, cy, R * 1.25);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#f6f8ff');
    grad.addColorStop(1, '#d4dbf2');
    og.fillStyle = grad;
    og.beginPath(); og.arc(cx, cy, R, 0, Math.PI * 2); og.fill();

    // faint craters, drawn only onto the lit surface
    og.globalCompositeOperation = 'source-atop';
    for (i = 0; i < 40; i++) {
      og.globalAlpha = 0.05 + r() * 0.07;
      og.fillStyle = '#9aa4c4';
      og.beginPath();
      og.arc(cx - R * (0.3 + r() * 0.7), cy + (r() * 2 - 1) * R * 0.9, 3 + r() * 10, 0, Math.PI * 2);
      og.fill();
    }
    og.globalAlpha = 1;

    // carve the shadow with a feathered circle -> thin crescent, soft inner edge
    og.globalCompositeOperation = 'destination-out';
    var cd = R * 0.22, cr = R * 0.95 * 1.04;
    var cg = og.createRadialGradient(cx + cd, cy, 0, cx + cd, cy, cr);
    cg.addColorStop(0, 'rgba(0,0,0,1)');
    cg.addColorStop(0.9, 'rgba(0,0,0,1)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    og.fillStyle = cg;
    og.beginPath(); og.arc(cx + cd, cy, cr, 0, Math.PI * 2); og.fill();

    // soft white bloom around the crescent only, then the crisp crescent on top
    g.save(); g.shadowColor = 'rgba(230,238,255,0.55)'; g.shadowBlur = 46; g.drawImage(off, 0, 0); g.restore();
    g.save(); g.shadowColor = 'rgba(255,255,255,0.9)'; g.shadowBlur = 18; g.drawImage(off, 0, 0); g.restore();
    g.drawImage(off, 0, 0);

    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ---------- layout: everything positioned in screen-relative coords ----------
  var items = []; // {obj, nx, ny, dist, size}
  function track(obj, nx, ny, dist, size, edgeInset) {
    items.push({ obj: obj, nx: nx, ny: ny, dist: dist, size: size, edgeInset: edgeInset });
    scene.add(obj);
  }
  function layout() {
    var k = aspect < 1 ? 0.75 : 1;
    items.forEach(function (it) {
      var rad = it.size * halfH(it.dist) * k;
      var x = it.nx * halfW(it.dist);
      // edge objects (the moon) sit on the right border: centre is edgeInset*radius
      // inside the screen, so the right tips of the crescent are cut off by the edge
      if (typeof it.edgeInset === 'number') x = halfW(it.dist) - rad * it.edgeInset;
      it.obj.position.set(x, it.ny * halfH(it.dist), -it.dist);
      it.obj.scale.setScalar(rad);
    });
  }

  // ---------- star shader: shine and dim every CYCLE seconds ----------
  var uniforms = { uTime: { value: 0 }, uPR: { value: PR } };
  var starMat = new THREE.ShaderMaterial({
    uniforms: uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: [
      'attribute float aSize; attribute float aPhase; attribute vec3 aColor;',
      'uniform float uTime; uniform float uPR;',
      'varying vec3 vColor; varying float vTw;',
      'void main(){',
      '  vColor = aColor;',
      '  vTw = 0.12 + 0.88 * (0.5 + 0.5 * sin(uTime * ' + OMEGA.toFixed(7) + ' + aPhase));',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  float s = aSize * (0.75 + 0.5 * vTw);',
      '  gl_PointSize = clamp(s * uPR * 700.0 / -mv.z, 1.5 * uPR, 10.0 * uPR);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vColor; varying float vTw;',
      'void main(){',
      '  float d = length(gl_PointCoord - 0.5);',
      '  float a = smoothstep(0.5, 0.0, d);',
      '  gl_FragColor = vec4(vColor, a * vTw);',
      '}'
    ].join('\n')
  });

  function makeStars(positions, sizes, colors, phases) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(sizes), 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(colors), 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(phases), 1));
    return new THREE.Points(g, starMat);
  }

  // ---------- background stars ----------
  (function () {
    var N = isSmall ? 900 : 1800, r = rng(7);
    var pos = [], size = [], col = [], ph = [];
    var palette = [[1, 1, 1], [1, 0.92, 0.72], [1, 0.85, 0.6], [1, 0.8, 0.88]];
    var wideAspect = 2.4;
    for (var i = 0; i < N; i++) {
      var d = 200 + r() * 900;
      var hw = d * TAN * wideAspect, hh = d * TAN;
      pos.push((r() * 2 - 1) * hw * 1.15, (r() * 2 - 1) * hh * 1.25, -d);
      size.push(0.7 + Math.pow(r(), 3) * 2.0);
      var c = palette[Math.floor(r() * palette.length)];
      col.push(c[0], c[1], c[2]);
      ph.push(r() * Math.PI * 2);
    }
    scene.add(makeStars(pos, size, col, ph));
  })();

  // ---------- constellations (inspired shapes, y is up) ----------
  var heart = [], heartEdges = [];
  for (var hi = 0; hi < 12; hi++) {
    var ht = (hi / 12) * Math.PI * 2;
    heart.push([
      (16 * Math.pow(Math.sin(ht), 3)) / 17,
      (13 * Math.cos(ht) - 5 * Math.cos(2 * ht) - 2 * Math.cos(3 * ht) - Math.cos(4 * ht)) / 17 + 0.05
    ]);
    heartEdges.push([hi, (hi + 1) % 12]);
  }

  // m: true = also shown on small (phone) screens
  var CONSTELLATIONS = [
    { name: 'Orion', m: true, nx: -0.88, ny: 0.15, size: 0.28, dist: 850,
      pts: [[-0.55, 0.9], [0.5, 0.85], [-0.02, 1.1], [-0.2, 0.05], [0.02, 0], [0.24, -0.05], [-0.45, -0.95], [0.5, -0.9]],
      edges: [[0, 2], [2, 1], [0, 3], [1, 5], [3, 4], [4, 5], [3, 6], [5, 7]] },
    { name: 'Cassiopeia', m: true, nx: -0.32, ny: 0.88, size: 0.12, dist: 800,
      pts: [[-1, 0.2], [-0.5, -0.3], [0, 0.15], [0.5, -0.35], [1, 0.1]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4]] },
    { name: 'Big Dipper', m: true, nx: -0.05, ny: -0.85, size: 0.17, dist: 850,
      pts: [[-1, 0], [-0.55, 0.1], [-0.5, -0.3], [-1.0, -0.4], [-0.1, 0.2], [0.35, 0.25], [0.9, 0.1]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5], [5, 6]] },
    { name: 'Heart', m: true, nx: 0.85, ny: -0.62, size: 0.14, dist: 850,
      pts: heart, edges: heartEdges },
    { name: 'Scorpius', m: true, nx: -0.8, ny: -0.5, size: 0.2, dist: 900,
      pts: [[-0.8, 0.8], [-0.65, 0.5], [-0.7, 1.0], [-0.4, 0.35], [-0.15, 0.1], [0, -0.25], [0.05, -0.65], [0.3, -0.85], [0.6, -0.7], [0.75, -0.4], [0.6, -0.25]],
      edges: [[0, 1], [2, 1], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10]] },
    { name: 'Cygnus', m: true, nx: 0.88, ny: 0.08, size: 0.18, dist: 800,
      pts: [[0, 1], [0, 0.4], [0, -0.3], [0, -0.95], [-0.75, 0.3], [0.75, 0.3]],
      edges: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]] },
    { name: 'Gemini twins', m: true, nx: -0.52, ny: 0.55, size: 0.15, dist: 900,
      pts: [[-0.5, 0.9], [-0.45, 0.4], [-0.4, -0.1], [-0.45, -0.7], [0, 0.8], [0.05, 0.3], [0.15, -0.2], [0.25, -0.6]],
      edges: [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7], [1, 5], [2, 6]] },
    { name: 'Lyra', m: true, nx: 0.5, ny: 0.86, size: 0.12, dist: 850,
      pts: [[-0.1, 0.95], [-0.45, 0.2], [0.15, 0.15], [0.4, -0.6], [-0.2, -0.55]],
      edges: [[1, 2], [2, 3], [3, 4], [4, 1], [0, 1], [0, 2]] },
    { name: 'Leo', nx: 0.75, ny: -0.3, size: 0.14, dist: 900,
      pts: [[-0.9, -0.5], [-0.78, -0.1], [-0.55, 0.3], [-0.3, 0.6], [0, 0.55], [0.25, -0.3], [0.35, 0.25], [0.95, -0.1]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 5], [6, 4]] },
    { name: 'Taurus', nx: 0.42, ny: -0.82, size: 0.14, dist: 900,
      pts: [[-0.9, -0.3], [-0.5, -0.05], [-0.1, 0.2], [0.4, 0.6], [0.95, 0.85], [0.5, -0.05], [0.95, -0.35]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]] },
    { name: 'Southern Cross', nx: -0.45, ny: -0.35, size: 0.1, dist: 800,
      pts: [[0, 1], [0, -1], [-0.6, 0.05], [0.6, -0.1], [0.3, -0.45]],
      edges: [[0, 1], [2, 3]] },
    { name: 'Pegasus', nx: -0.55, ny: -0.85, size: 0.12, dist: 850,
      pts: [[-0.6, 0.5], [0.6, 0.5], [0.6, -0.5], [-0.6, -0.5], [1.1, 0.9], [1.5, 0.7], [-1.2, -0.9]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5], [3, 6]] },
    { name: 'Little Dipper', nx: 0.4, ny: 0.55, size: 0.13, dist: 900,
      pts: [[0.9, 0.9], [0.75, 0.55], [0.55, 0.25], [0.2, -0.05], [-0.2, -0.2], [-0.15, -0.6], [0.25, -0.5]],
      edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] }
  ];

  var constLines = [];
  CONSTELLATIONS.forEach(function (c, idx) {
    if (isSmall && !c.m) return;
    var group = new THREE.Group();
    var lp = [];
    c.edges.forEach(function (e) {
      lp.push(c.pts[e[0]][0], c.pts[e[0]][1], 0, c.pts[e[1]][0], c.pts[e[1]][1], 0);
    });
    var lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lp), 3));
    var lm = new THREE.LineBasicMaterial({
      color: 0xe6c985, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    group.add(new THREE.LineSegments(lg, lm));
    constLines.push({ mat: lm, phase: idx * 1.37 });

    var sp = [], ss = [], sc = [], sph = [], r = rng(100 + idx);
    c.pts.forEach(function (p) {
      sp.push(p[0], p[1], 0);
      ss.push(3.5 + r() * 2.5);
      sc.push(1, 0.95, 0.82);
      sph.push(r() * Math.PI * 2);
    });
    group.add(makeStars(sp, ss, sc, sph));
    track(group, c.nx, c.ny, c.dist, c.size);
  });

  // ---------- soft nebula glow ----------
  [[0xc4476f, -0.5, 0.2, 1.7, 0.4], [0xd9b76b, 0.6, 0.55, 1.9, 0.26], [0x7a2f6a, 0.2, -0.6, 1.6, 0.36]]
    .forEach(function (n) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(n[0]), blending: THREE.AdditiveBlending,
        depthWrite: false, transparent: true, opacity: n[4]
      }));
      track(s, n[1], n[2], 1200, n[3]);
    });

  // ---------- waning crescent moon, upper right (a bit above centre) ----------
  var moonMat;
  (function () {
    moonMat = new THREE.MeshBasicMaterial({
      map: crescentTexture(), transparent: true, depthTest: false, depthWrite: false
    });
    var crescent = new THREE.Mesh(new THREE.PlaneGeometry(2.9412, 2.9412), moonMat);
    crescent.renderOrder = 10;
    crescent.rotation.z = 0.2; // slight tilt
    var moon = new THREE.Group();
    moon.add(crescent);
    track(moon, 0.74, 0.62, 900, 0.2);
  })();

  // ---------- shooting stars ----------
  var shooters = [];
  for (var s = 0; s < 3; s++) {
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    sg.setAttribute('color', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 0, 0, 0]), 3));
    var sm = new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var line = new THREE.Line(sg, sm);
    line.frustumCulled = false;
    scene.add(line);
    shooters.push({ geo: sg, mat: sm, life: -1, dur: 1, head: new THREE.Vector3(), dir: new THREE.Vector3(), next: 2 + Math.random() * 5 });
  }
  function updateShooters(dt) {
    shooters.forEach(function (sh) {
      if (sh.life < 0) {
        sh.next -= dt;
        if (sh.next <= 0) {
          sh.life = 0; sh.dur = 0.8 + Math.random() * 0.5;
          sh.head.set((0.1 + Math.random() * 0.9) * halfW(400), (0.55 + Math.random() * 0.5) * halfH(400), -400);
          sh.dir.set(-1, -0.45 - Math.random() * 0.3, 0).normalize();
        }
        return;
      }
      sh.life += dt;
      if (sh.life >= sh.dur) { sh.life = -1; sh.mat.opacity = 0; sh.next = 3 + Math.random() * 7; return; }
      sh.head.addScaledVector(sh.dir, 420 * dt);
      var tail = sh.head.clone().addScaledVector(sh.dir, -80);
      var a = sh.geo.attributes.position.array;
      a[0] = sh.head.x; a[1] = sh.head.y; a[2] = sh.head.z;
      a[3] = tail.x; a[4] = tail.y; a[5] = tail.z;
      sh.geo.attributes.position.needsUpdate = true;
      sh.mat.opacity = Math.sin(Math.PI * sh.life / sh.dur);
    });
  }

  // ---------- interaction (parallax on pointer + scroll) ----------
  var pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', function (e) {
    pointer.x = e.clientX / W * 2 - 1;
    pointer.y = e.clientY / H * 2 - 1;
  }, { passive: true });

  function scrollProgress() {
    var max = Math.max(1, document.documentElement.scrollHeight - H);
    return Math.min(1, Math.max(0, window.scrollY / max));
  }

  // ---------- resize ----------
  function resize() {
    W = window.innerWidth; H = window.innerHeight; aspect = W / H;
    renderer.setSize(W, H, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    layout();
    if (reduceMotion) renderer.render(scene, camera);
  }
  window.addEventListener('resize', resize);
  resize();

  if (reduceMotion) return; // single static frame

  // ---------- loop ----------
  var clock = new THREE.Clock();
  (function tick() {
    requestAnimationFrame(tick);
    var dt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime;
    uniforms.uTime.value = t;

    // constellation lines also shine and dim on the same 3 s cycle
    constLines.forEach(function (c) {
      c.mat.opacity = 0.14 + 0.28 * (0.5 + 0.5 * Math.sin(t * OMEGA + c.phase));
    });
    if (moonMat) moonMat.opacity = 0.86 + 0.14 * (0.5 + 0.5 * Math.sin(t * OMEGA));
    updateShooters(dt);

    var tx = pointer.x * 18;
    var ty = -pointer.y * 12 - scrollProgress() * 40;
    camera.position.x += (tx - camera.position.x) * 0.04;
    camera.position.y += (ty - camera.position.y) * 0.04;

    renderer.render(scene, camera);
  })();
})();
