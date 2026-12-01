'use strict';
/* Capa 3D (Three.js). La lógica del juego sigue siendo 2D: (x, y) del juego -> (X, Z) del mundo 3D.
   Escala: 1 px del juego = 0.1 m. Si WebGL no está disponible, el juego usa el modo 2D de siempre. */

const _LM = {}, _BM = {};
const lm = (c) => _LM[c] || (_LM[c] = new THREE.MeshLambertMaterial({ color: c }));
const bm = (c) => _BM[c] || (_BM[c] = new THREE.MeshBasicMaterial({ color: c }));
let BOXG = null, CYLG = null, SHG = null, SHM = null;

function B(w, h, d, mat, x, y, z, parent) {
  const m = new THREE.Mesh(BOXG, mat); m.scale.set(w, h, d); m.position.set(x, y, z);
  if (parent) parent.add(m);
  return m;
}
function shadow(sx, sz) {
  const m = new THREE.Mesh(SHG, SHM); m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.scale.set(sx, sz, 1); return m;
}

/* ---------- Constructor de geometría fusionada (muchas cajas en un solo dibujo) ---------- */
class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.v = 0; }
  quad(a, b, c, d, nx, ny, nz, col, uvs) {
    for (const q of [a, b, c, d]) this.p.push(q[0], q[1], q[2]);
    for (let k = 0; k < 4; k++) { this.n.push(nx, ny, nz); this.c.push(col.r, col.g, col.b); }
    this.u.push(...uvs);
    const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
  }
  box(x, y, z, w, h, d, color, tex) {
    const col = color.isColor ? color : new THREE.Color(color), x1 = x + w, y1 = y + h, z1 = z + d;
    const roof = tex ? [0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03] : [0, 0, 1, 0, 1, 1, 0, 1];
    const side = (L) => (tex ? [0, 0, L / 12.8, 0, L / 12.8, h / 12.8, 0, h / 12.8] : [0, 0, 1, 0, 1, 1, 0, 1]);
    this.quad([x, y1, z1], [x1, y1, z1], [x1, y1, z], [x, y1, z], 0, 1, 0, col, roof);
    this.quad([x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1], 0, 0, 1, col, side(w));
    this.quad([x1, y, z], [x, y, z], [x, y1, z], [x1, y1, z], 0, 0, -1, col, side(w));
    this.quad([x1, y, z1], [x1, y, z], [x1, y1, z], [x1, y1, z1], 1, 0, 0, col, side(d));
    this.quad([x, y, z], [x, y, z1], [x, y1, z1], [x, y1, z], -1, 0, 0, col, side(d));
  }
  flat(x, z, w, d, y, color) {
    const col = color.isColor ? color : new THREE.Color(color);
    this.quad([x, y, z + d], [x + w, y, z + d], [x + w, y, z], [x, y, z], 0, 1, 0, col, [0, 0, 1, 0, 1, 1, 0, 1]);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.v > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

function winTex(emissive) {
  const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128;
  const g = cv2.getContext('2d'), rng = mulberry32(emissive ? 7 : 3);
  g.fillStyle = emissive ? '#000' : '#dfe8f4'; g.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = c * 32 + 7, y = r * 32 + 8, lit = rng() < 0.4;
    if (emissive) { if (lit) { g.fillStyle = rng() < 0.55 ? '#ffd98a' : '#bfe0ff'; g.fillRect(x, y, 18, 16); } }
    else { g.fillStyle = '#233a58'; g.fillRect(x, y, 18, 16); }
  }
  const t = new THREE.CanvasTexture(cv2); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function labelTex(text, bg, fg, w = 256, h = 96, font = 'bold 46px monospace') {
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
  const g = c2.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  return new THREE.CanvasTexture(c2);
}

/* ---------- Modelos ---------- */
function makePerson(o = {}) {
  const g = new THREE.Group(), u = g.userData;
  const pants = lm(o.pants || '#2c3a52'), shirt = o.torsoMat || lm(o.shirt || '#8da2be'), skin = lm(o.skin || '#e0b48f');
  u.legL = new THREE.Group(); u.legL.position.set(0, 0.82, -0.13); B(0.2, 0.82, 0.22, pants, 0, -0.41, 0, u.legL); g.add(u.legL);
  u.legR = new THREE.Group(); u.legR.position.set(0, 0.82, 0.13); B(0.2, 0.82, 0.22, pants, 0, -0.41, 0, u.legR); g.add(u.legR);
  u.torso = B(0.3, 0.62, 0.52, shirt, 0, 1.13, 0, g);
  B(0.26, 0.26, 0.26, skin, 0, 1.6, 0, g);
  u.armL = new THREE.Group(); u.armL.position.set(0, 1.4, -0.33); B(0.14, 0.58, 0.14, o.armMat || shirt, 0, -0.29, 0, u.armL); g.add(u.armL);
  u.armR = new THREE.Group(); u.armR.position.set(0, 1.4, 0.33); B(0.14, 0.58, 0.14, o.armMat || shirt, 0, -0.29, 0, u.armR); g.add(u.armR);
  if (o.police) {
    B(0.33, 0.08, 0.54, lm('#1a1a1a'), 0, 0.86, 0, g);
    B(0.31, 0.2, 0.2, lm('#e8f3ff'), 0.01, 1.3, 0, g);
    B(0.3, 0.1, 0.3, lm(o.helm || (o.riot ? '#e8edf5' : '#10204a')), 0, 1.77, 0, g);
    B(0.1, 0.03, 0.26, lm('#0a0a0a'), 0.15, 1.72, 0, g);
  }
  if (o.riot) {
    B(0.34, 0.2, 0.34, lm(o.helm || '#e8edf5'), 0, 1.7, 0, g);
    u.shield = B(0.06, 1.15, 0.72, new THREE.MeshLambertMaterial({ color: '#8fc3ff', transparent: true, opacity: 0.8 }), 0.5, 1.0, 0, g);
    B(0.06, 0.5, 0.06, lm('#111'), 0.3, 1.0, 0.36, g);
  }
  u.shadow = shadow(0.5, 0.5); g.add(u.shadow);
  // marcador de objetivo
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 20), new THREE.MeshBasicMaterial({ color: '#ffb020', side: THREE.DoubleSide, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.visible = false; g.add(ring); u.ring = ring;
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), new THREE.MeshBasicMaterial({ color: '#ffb020', fog: false }));
  arrow.rotation.x = Math.PI; arrow.position.y = 2.5; arrow.visible = false; g.add(arrow); u.arrow = arrow;
  return g;
}
function animPerson(g, speed, t, phase) {
  const u = g.userData, a = Math.min(1, speed / 3) * 0.75 * Math.sin(t * (4 + speed * 1.6) + phase);
  u.legL.rotation.z = a; u.legR.rotation.z = -a;
  if (!u.raise) { u.armL.rotation.z = -a * 0.8; u.armR.rotation.z = a * 0.8; }
}
function makeCar(color, police) {
  const g = new THREE.Group(), u = g.userData, body = lm(color);
  B(3.9, 0.7, 1.8, body, 0, 0.62, 0, g);
  B(2.0, 0.58, 1.64, lm('#0e1b2c'), -0.25, 1.24, 0, g);
  B(1.7, 0.08, 1.66, body, -0.25, 1.57, 0, g);
  for (const sx of [-1.25, 1.25]) for (const sz of [-0.92, 0.92]) {
    const w = new THREE.Mesh(CYLG, lm('#0b0f16')); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.36, sz); g.add(w);
  }
  for (const sz of [-0.6, 0.6]) { B(0.06, 0.18, 0.34, bm('#fff6b8'), 1.96, 0.72, sz, g); B(0.06, 0.18, 0.34, bm('#ff2e44'), -1.96, 0.72, sz, g); }
  if (police) {
    B(3.92, 0.2, 1.84, lm('#1d4fd8'), 0, 0.62, 0, g);
    u.barR = B(0.26, 0.14, 0.55, bm('#5a2b33'), -0.25, 1.7, -0.38, g);
    u.barB = B(0.26, 0.14, 0.55, bm('#233a66'), -0.25, 1.7, 0.38, g);
    u.lR = new THREE.PointLight(0xff2a40, 0, 20); u.lR.position.set(-0.25, 2.4, -0.7); g.add(u.lR);
    u.lB = new THREE.PointLight(0x2a6bff, 0, 20); u.lB.position.set(-0.25, 2.4, 0.7); g.add(u.lB);
  }
  g.add(shadow(2.5, 1.35));
  return g;
}

/* ---------- Motor 3D ---------- */
const R3D = {
  on: false, S: 0.1, yaw: -Math.PI / 2, manual: 0, shake: 0, last: 0, t: 0, scenes: {}, cur: null,
  pool: new Map(), prev: { x: 0, y: 0 }, drag: null, uip: null,

  init() {
    try {
      if (!window.THREE) return;
      const canvas = document.getElementById('g3d');
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
      this.camera = new THREE.PerspectiveCamera(62, 1.6, 0.3, 320);
      BOXG = new THREE.BoxGeometry(1, 1, 1); CYLG = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10); SHG = new THREE.CircleGeometry(1, 14);
      SHM = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
      this.mBld = new THREE.MeshLambertMaterial({ vertexColors: true, map: winTex(false), emissive: 0xffffff, emissiveIntensity: 0.8, emissiveMap: winTex(true) });
      this.mFlat = new THREE.MeshLambertMaterial({ vertexColors: true });
      this.mGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
      this.numTex = [1, 2, 3, 4].map((n) => labelTex(String(n), '#ffb020', '#10202f', 64, 64, 'bold 44px monospace'));
      this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
      canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.scenes = {}; this.cur = null; this.pool.clear(); });
      document.body.classList.remove('no3d'); this.on = true;
      this.resize(); this.initDrag();
    } catch (e) { this.on = false; document.body.classList.add('no3d'); }
  },
  /* Calidad: 0 baja, 1 media, 2 alta. En automático se ajusta según los fotogramas por segundo. */
  setQuality(q) {
    this.q = q; this.level = q === 'auto' ? (this.level === undefined ? 2 : this.level) : { alta: 2, media: 1, baja: 0 }[q];
    this.dTraffic = [700, 1100, 1600][this.level]; this.dPed = [500, 800, 1100][this.level]; this.lastLevelT = this.t;
    this.resize();
  },
  autoTune(dt) {
    if (this.q !== 'auto') return;
    this.ema = (this.ema || 0.016) * 0.96 + dt * 0.04;
    if (this.t - (this.lastLevelT || 0) < 4) return;
    if (this.ema > 1 / 24 && this.level > 0) { this.level--; this.setQuality('auto'); }
    else if (this.ema < 1 / 55 && this.level < 2 && this.t - this.lastLevelT > 12) { this.level++; this.setQuality('auto'); }
  },
  resize() {
    if (!this.on) return;
    const lv = this.level === undefined ? 2 : this.level;
    this.renderer.setPixelRatio([0.7, 1, Math.min(window.devicePixelRatio || 1, 1.5)][lv]);
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  },
  /* girar la cámara arrastrando (ratón o dedo) mientras se patrulla */
  initDrag() {
    const cv0 = document.getElementById('game');
    cv0.addEventListener('pointerdown', (e) => { if (['patrol', 'uip', 'geo'].includes(G.scene) && ['play', 'uip', 'geo'].includes(G.mode)) this.drag = { x: e.clientX, id: e.pointerId }; });
    cv0.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      this.yaw += (e.clientX - d.x) * 0.007; d.x = e.clientX; this.manual = 2.5;
    });
    const end = (e) => { if (this.drag && this.drag.id === e.pointerId) this.drag = null; };
    cv0.addEventListener('pointerup', end); cv0.addEventListener('pointercancel', end);
  },
  reset() {
    for (const o of this.pool.values()) if (o.parent) o.parent.remove(o);
    this.pool.clear(); this.yaw = -Math.PI / 2; this.manual = 0; this.shake = 0; this.snapCam = true;
  },

  /* ---------- Ciudad ---------- */
  buildPatrol() {
    const S = this.S, { N, C, R, SW } = World, sc = new THREE.Scene(), bg = 0x0a1a2e;
    sc.background = new THREE.Color(bg); sc.fog = new THREE.FogExp2(bg, 0.0105);
    sc.add(new THREE.HemisphereLight(0xa9c8ff, 0x1a2433, 1.05));
    const dl = new THREE.DirectionalLight(0xcfe0ff, 0.55); dl.position.set(-60, 100, -40); sc.add(dl);
    const half = World.W * S / 2;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(World.W * S + 400, World.W * S + 400), lm('#16222f')); ground.rotation.x = -Math.PI / 2; ground.position.set(half, 0, half); sc.add(ground);
    const chunks = new Map();
    const chunk = (pxX, pxY) => {
      const ci = clamp(Math.floor(pxX / C / 4), 0, 3), cj = clamp(Math.floor(pxY / C / 4), 0, 3), k = ci * 10 + cj;
      if (!chunks.has(k)) chunks.set(k, { bld: new Mesher(), flat: new Mesher(), glow: new Mesher() });
      return chunks.get(k);
    };
    const rand = mulberry32(99), col = new THREE.Color();
    for (const colm of World.blocks) for (const b of colm) {
      const ch = chunk(b.x, b.y);
      const walk = b.type === 'parque' ? '#17402f' : b.type === 'plaza' ? '#34506f' : '#2a3e58';
      ch.flat.box(b.x * S, 0, b.y * S, b.w * S, 0.18, b.h * S, walk);
      for (const q of b.bld) {
        const H = q.H || (q.label ? 13 : 9 + q.seed * 30);
        if (q.col) col.set(q.col); else if (q.label) col.set('#6f94ee'); else col.setHSL(0.58 + (q.seed - 0.5) * 0.07, 0.2 + q.seed * 0.18, 0.5 + q.seed * 0.18);
        (q.notex ? ch.flat : ch.bld).box(q.x * S, 0.18, q.y * S, q.w * S, H, q.h * S, col, !q.notex);
        if (!q.label && !q.col && q.seed > 0.55) ch.flat.box((q.x + q.w * 0.3) * S, 0.18 + H, (q.y + q.h * 0.3) * S, 2.4, 1.2, 2.4, '#44566f');
      }
      for (const d of b.decals) ch.flat.flat(d.x * S, d.y * S, d.w * S, d.h * S, 0.2, d.col);
      for (const p of b.props) ch.flat.box(p.x * S, 0.18 + p.z0, p.y * S, Math.max(0.12, p.w * S), p.H, Math.max(0.12, p.h * S), p.col);
      if (b.sign) { const sg = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(b.sign.text, b.sign.col, '#fff', 320, 80, 'bold 36px monospace'), fog: false })); sg.scale.set(11, 2.8, 1); sg.position.set((b.x + b.w / 2) * S, b.sign.y, (b.y + b.h * 0.5) * S); sc.add(sg); }
      for (const t of b.trees) { ch.flat.box(t.x * S - 0.15, 0.18, t.y * S - 0.15, 0.3, 2.2, 0.3, '#5a3d28'); ch.flat.box(t.x * S - t.r * 0.14, 2.4, t.y * S - t.r * 0.14, t.r * 0.28, t.r * 0.26, t.r * 0.28, '#2f8f5e'); }
      if (b.type === 'edificio') for (const [tx, ty] of [[b.x + 7, b.y + 7], [b.x + b.w - 7, b.y + 7], [b.x + 7, b.y + b.h - 7], [b.x + b.w - 7, b.y + b.h - 7]]) if (rand() < 0.4) {
        ch.flat.box(tx * S - 0.12, 0.18, ty * S - 0.12, 0.24, 1.8, 0.24, '#5a3d28'); ch.flat.box(tx * S - 0.9, 1.9, ty * S - 0.9, 1.8, 1.7, 1.8, '#2f8f5e');
      }
      if (b.type === 'plaza') { ch.flat.box((b.x + b.w / 2) * S - 3.5, 0.18, (b.y + b.h / 2) * S - 3.5, 7, 0.6, 7, '#7da8d6'); ch.flat.box((b.x + b.w / 2) * S - 0.5, 0.18, (b.y + b.h / 2) * S - 0.5, 1, 3.2, 1, '#cfe6ff'); }
    }
    // líneas de calzada discontinuas
    for (let k = 0; k <= N; k++) {
      for (let s = -R / 2; s < World.W + R / 2; s += 40) {
        const m = ((s + 11) % C + C) % C, dd = Math.min(m, C - m);
        if (dd < R / 2 + 6) continue;
        chunk(k * C, s).flat.flat(k * C * S - 0.1, s * S, 0.2, 2.2, 0.03, '#d9c36a');
        chunk(s, k * C).flat.flat(s * S, k * C * S - 0.1, 2.2, 0.2, 0.03, '#d9c36a');
      }
    }
    // farolas en las esquinas de cada cruce
    const off = R / 2 + 4;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const px = i * C + dx * off, py = j * C + dy * off; if (px < -R || py < -R || px > World.W + R || py > World.W + R) continue;
      const ch = chunk(px, py);
      ch.flat.box(px * S - 0.08, 0.18, py * S - 0.08, 0.16, 6.2, 0.16, '#3b4a5f'); ch.glow.box(px * S - 0.3, 6.3, py * S - 0.3, 0.6, 0.18, 0.6, '#ffe9a8');
    }
    // pasos de cebra y líneas de detención en cada cruce
    const cw = '#e4ebf5', SD = 7.7;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) {
      const cxp = i * C, cyp = j * C, F = chunk(cxp, cyp).flat, aN = j > 0, aS = j < N, aW = i > 0, aE = i < N;
      for (const [sy, ok] of [[1, aS], [-1, aN]]) if (ok) { const zc = (cyp + sy * 59) * S; for (let k = -4; k <= 4; k++) F.flat(cxp * S + k * 1.05 - 0.27, zc - 1.2, 0.54, 2.4, 0.035, cw); }
      for (const [sx, ok] of [[1, aE], [-1, aW]]) if (ok) { const xc = (cxp + sx * 59) * S; for (let k = -4; k <= 4; k++) F.flat(xc - 1.2, cyp * S + k * 1.05 - 0.27, 2.4, 0.54, 0.035, cw); }
      if (aN) F.flat((cxp - 48) * S, cyp * S - SD - 0.3, 4.8, 0.3, 0.035, cw);
      if (aS) F.flat(cxp * S, cyp * S + SD, 4.8, 0.3, 0.035, cw);
      if (aW) F.flat(cxp * S - SD - 0.3, cyp * S, 0.3, 4.8, 0.035, cw);
      if (aE) F.flat(cxp * S + SD, (cyp - 48) * S, 0.3, 4.8, 0.035, cw);
    }
    for (const ch of chunks.values()) {
      sc.add(new THREE.Mesh(ch.bld.geo(), this.mBld)); sc.add(new THREE.Mesh(ch.flat.geo(), this.mFlat)); sc.add(new THREE.Mesh(ch.glow.geo(), this.mGlow));
    }
    // cartel de la comisaría
    const sp = World.spawn, sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('COMISARÍA', '#1b46a0', '#fff'), fog: false }));
    sign.scale.set(12, 4.5, 1); sign.position.set(sp.x * S, 16.5, (sp.y - 150) * S); sc.add(sign);
    // vehículo y agente del jugador (se crean ya para no recompilar luces después)
    this.patrolCar = makeCar('#f3f7ff', true); this.patrolCar.visible = false; sc.add(this.patrolCar);
    this.officer = makePerson({ shirt: '#1b2b55', pants: '#101a33', police: true }); this.officer.visible = false; sc.add(this.officer);
    this.arrow = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 4), new THREE.MeshBasicMaterial({ color: '#ffb020', fog: false })); cone.rotation.z = -Math.PI / 2; this.arrow.add(cone); this.arrow.visible = false; sc.add(this.arrow);
    return sc;
  },

  /* ---------- Estadio (accesos y grada) ---------- */
  buildUip() {
    const sc = new THREE.Scene(), bg = 0x0c1b30;
    sc.background = new THREE.Color(bg); sc.fog = new THREE.FogExp2(bg, 0.009);
    sc.add(new THREE.HemisphereLight(0xc4d8ff, 0x1a2433, 1.15));
    const dl = new THREE.DirectionalLight(0xdfe9ff, 0.7); dl.position.set(30, 80, 60); sc.add(dl);
    const out = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), lm('#141f2e')); out.rotation.x = -Math.PI / 2; out.position.set(50, -0.05, 0); sc.add(out);
    const mk = () => new THREE.Group(); this.gateGrp = mk(); this.standGrp = mk(); sc.add(this.gateGrp); sc.add(this.standGrp);
    // --- accesos ---
    const m = new Mesher(), f = new Mesher(), gl = new Mesher();
    const pav = document.createElement('canvas'); pav.width = pav.height = 128; const pg = pav.getContext('2d');
    pg.fillStyle = '#2a3b52'; pg.fillRect(0, 0, 128, 128); pg.strokeStyle = '#34486a'; pg.lineWidth = 3; pg.strokeRect(0, 0, 128, 128);
    const pt = new THREE.CanvasTexture(pav); pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(14, 14);
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshLambertMaterial({ map: pt })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.01, 4); this.gateGrp.add(plaza);
    m.box(-30, 0, -28, 60, 15, 4, '#aeb7c6');
    for (let i = 0; i < 12; i++) m.box(-28 + i * 4.8, 3, -28.2, 2.2, 8, 0.4, '#8793a6');
    m.box(-31, 15, -28.5, 62, 1.2, 5, '#2f6fd0'); m.box(-31, 16.2, -28.5, 62, 0.6, 5, '#e8eef7');
    f.box(-5.5, 0, -28.4, 11, 7, 1, '#1a2a44'); f.box(-6, 6.6, -29, 12, 1, 3, '#d34a3a');
    for (const x of [-3.2, 0, 3.2]) { f.box(x - 0.6, 0, -12.4, 1.2, 1.2, 0.5, '#8895a8'); f.box(x - 0.05, 1.2, -12.4, 0.1, 0.8, 0.5, '#c9d1dc'); }
    f.box(-5, 0, -9.7, 10, 1, 0.9, '#3a4c66');
    for (let z = -8; z < 22; z += 2) for (const x of [-2.3, 2.3]) f.box(x - 0.06, 0, z, 0.12, 1.0, 0.12, '#c9d1dc');
    f.box(-2.36, 0.9, -8, 0.1, 0.08, 30, '#ffb020'); f.box(2.26, 0.9, -8, 0.1, 0.08, 30, '#ffb020');
    for (const [x, z] of [[-24, -22], [24, -22], [-24, 14], [24, 14]]) { f.box(x - 0.2, 0, z - 0.2, 0.4, 22, 0.4, '#3b4a5f'); gl.box(x - 1.5, 22, z - 1.5, 3, 0.5, 3, '#fff3c4'); }
    for (const x of [-12, 12]) { f.box(x - 0.1, 0, -26.4, 0.2, 9, 0.2, '#8a97a8'); f.box(x + 0.1, 6.5, -26.4, 2.4, 1.4, 0.1, x < 0 ? '#2f6fd0' : '#c0282f'); }
    for (let i = 0; i < 18; i++) { const x = -26 + i * 3.1; f.box(x, 0, -20.5, 0.3, 1.8, 0.3, '#5a3d28'); f.box(x - 0.6, 1.5, -20.9, 1.5, 1.5, 1.5, '#2f8f5e'); }
    this.gateGrp.add(new THREE.Mesh(m.geo(), this.mBld)); this.gateGrp.add(new THREE.Mesh(f.geo(), this.mFlat)); this.gateGrp.add(new THREE.Mesh(gl.geo(), this.mGlow));
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.8), new THREE.MeshBasicMaterial({ map: labelTex('ESTADIO MUNICIPAL', '#12306a', '#fff', 512, 96, 'bold 40px monospace') })); sign.position.set(0, 8.4, -26.9); this.gateGrp.add(sign);
    // --- grada ---
    const pt2 = document.createElement('canvas'); pt2.width = 256; pt2.height = 160; const g2 = pt2.getContext('2d');
    for (let i = 0; i < 10; i++) { g2.fillStyle = i % 2 ? '#2d7a44' : '#34894e'; g2.fillRect(i * 25.6, 0, 25.6, 160); }
    g2.strokeStyle = '#e9f1ea'; g2.lineWidth = 3; g2.strokeRect(10, 10, 236, 140); g2.beginPath(); g2.moveTo(128, 10); g2.lineTo(128, 150); g2.stroke(); g2.beginPath(); g2.arc(128, 80, 22, 0, TAU); g2.stroke();
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(68, 42), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(pt2) })); pitch.rotation.x = -Math.PI / 2; pitch.position.set(100, 0.02, 0); this.standGrp.add(pitch);
    const s1 = new Mesher(), s2 = new Mesher(), s3 = new Mesher(), rnd2 = mulberry32(21), col = new THREE.Color();
    for (const side of [-1, 1]) for (let k = 0; k < 8; k++) {
      const z = side * (23 + k * 1.6), h = 0.9 + k * 0.9; s1.box(60, 0, side > 0 ? z : z - 1.6, 80, h, 1.6, '#4a5a74');
      for (let x = 62; x < 138; x += 1.5) { const away = x > 118; col.set(rnd2() < 0.15 ? '#e8eef7' : away ? '#c0282f' : '#2f6fd0'); s2.box(x, h, z - (side > 0 ? 0 : 0) - (side > 0 ? 0.2 : 1.2), 0.7, 0.8 + rnd2() * 0.2, 0.7, col); }
    }
    for (const [x, z] of [[62, -30], [138, -30], [62, 30], [138, 30]]) { s1.box(x - 0.2, 0, z - 0.2, 0.4, 24, 0.4, '#3b4a5f'); s3.box(x - 1.5, 24, z - 1.5, 3, 0.5, 3, '#fff3c4'); }
    s1.box(64, 0, -2.4, 0.2, 2.4, 4.8, '#e9f1ea'); s1.box(135.8, 0, -2.4, 0.2, 2.4, 4.8, '#e9f1ea');
    this.standGrp.add(new THREE.Mesh(s1.geo(), this.mFlat)); this.standGrp.add(new THREE.Mesh(s2.geo(), this.mFlat)); this.standGrp.add(new THREE.Mesh(s3.geo(), this.mGlow));
    this.standGrp.visible = false;
    return sc;
  },

  use(name) {
    if (this.cur !== name) {
      if (!this.scenes[name]) this.scenes[name] = name === 'patrol' ? this.buildPatrol() : name === 'uip' ? this.buildUip() : this.buildGeo();
      this.cur = name; this.scene = this.scenes[name]; this.pool.clear(); this.lastLevelT = this.t;
    }
  },
  obj(key, factory, seen, active) {
    let o = this.pool.get(key);
    if (!active) { if (o) { o.visible = false; seen.add(key); } return null; }
    if (!o) { o = factory(); this.scene.add(o); this.pool.set(key, o); }
    o.visible = true; seen.add(key); return o;
  },
  sweep(seen) { for (const [k, o] of this.pool) if (!seen.has(k)) { this.scene.remove(o); this.pool.delete(k); } },
  frame() {
    const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; this.t += dt; this.autoTune(dt); return dt;
  },

  /* ---------- Patrulla ---------- */
  renderMenu() {
    this.use('patrol'); const dt = this.frame(), sp = World.spawn, S = this.S, a = this.t * 0.12;
    this.scene.children.forEach((c) => { if (c === this.patrolCar || c === this.officer || c === this.arrow) c.visible = false; });
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset();
    this.camera.position.set(sp.x * S + Math.cos(a) * 55, 26, sp.y * S + Math.sin(a) * 55); this.camera.lookAt(sp.x * S, 6, sp.y * S);
    this.camera.fov = 62; this.camera.updateProjectionMatrix(); void dt;
    this.renderer.render(this.scene, this.camera);
  },
  renderPatrol() {
    if (this.lost) return;
    this.use('patrol'); const dt = this.frame();
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset();
    this.syncPatrol(dt); this.camPatrol(dt);
    this.renderer.render(this.scene, this.camera);
  },
  syncPatrol(dt) {
    const S = this.S, P = G.p, car = G.car, t = this.t; if (!P || !car) return;
    const seen = new Set(), near = (e, r) => Math.hypot(e.x - P.x, e.y - P.y) < r;
    // coche patrulla
    const pc = this.patrolCar, u = pc.userData; pc.visible = true;
    pc.position.set(car.x * S, 0, car.y * S); pc.rotation.y = -car.a;
    const fl = Math.floor(t * 8) % 2;
    u.barR.material = bm(car.siren && fl === 0 ? '#ff3d55' : '#5a2b33'); u.barB.material = bm(car.siren && fl === 1 ? '#3d8bff' : '#233a66');
    u.lR.intensity = car.siren && fl === 0 ? 2.4 : 0; u.lB.intensity = car.siren && fl === 1 ? 2.4 : 0;
    // agente
    const of = this.officer; of.visible = !P.inCar; of.position.set(P.x * S, 0, P.y * S); of.rotation.y = -P.a;
    const spd = Math.hypot(P.x - this.prev.x, P.y - this.prev.y) / Math.max(dt, 0.001) / 10; this.prev.x = P.x; this.prev.y = P.y;
    animPerson(of, Math.min(spd, 8), t, 0);
    // tráfico
    const targets = new Set(); for (const c of G.calls) if (c.car) targets.add(c.car);
    for (const c of G.traffic) {
      const o = this.obj(c, () => makeCar(c.color, false), seen, near(c, this.dTraffic || 1600)); if (!o) continue;
      o.position.set((c.x + (c.sx || 0)) * S, 0, (c.y + (c.sy || 0)) * S); o.rotation.y = -c.a;
    }
    // peatones
    for (const q of G.peds) {
      const o = this.obj(q, () => {
        const g = makePerson({ shirt: pick(['#8da2be', '#c9a46c', '#7a9e8a', '#b97b7b', '#a9a2c9', '#d9d2c0', '#6f7f99', '#d35c4a', '#3f6fb5']), pants: pick(['#2c3a52', '#3a3a3a', '#4a3b2c', '#2a4d6e']), skin: pick(['#e0b48f', '#c89a76', '#f0c8a8', '#8d5f43']) });
        g.scale.setScalar(q.scale || 1);
        if (q.look < 0.3) B(0.22, 0.5, 0.34, lm(pick(['#2f6fd0', '#444', '#a33'])), -0.24, 1.2, 0, g);
        else if (q.look < 0.5) B(0.32, 0.1, 0.32, lm(pick(['#2f6fd0', '#222', '#c9a46c'])), 0, 1.76, 0, g);
        return g;
      }, seen, near(q, this.dPed || 1100)); if (!o) continue;
      const ud = o.userData, down = q.state === 'down';
      o.position.set(q.x * S, down ? 0.25 : 0, q.y * S); o.rotation.y = -q.a; o.rotation.z = down ? Math.PI / 2 : 0;
      ud.raise = q.state === 'surrender'; if (ud.raise) { ud.armL.rotation.z = Math.PI * 0.95; ud.armR.rotation.z = Math.PI * 0.95; }
      else if (q.state === 'fight') { ud.armL.rotation.z = Math.sin(t * 14 + q.x) * 1.1; ud.armR.rotation.z = Math.cos(t * 14 + q.y) * 1.1; }
      animPerson(o, q.state === 'fight' ? 0 : (q.v || 0) / 10, t, q.x);
      const isT = G.calls.some((c) => c.npcs.includes(q)); ud.ring.visible = isT; ud.arrow.visible = isT;
      if (isT) { const hot = q.state === 'flee'; ud.ring.material.color.set(hot ? '#ff4d5e' : '#ffb020'); ud.arrow.material.color.set(hot ? '#ff4d5e' : '#ffb020'); ud.arrow.position.y = 2.5 + Math.sin(t * 6) * 0.15; }
    }
    // semáforos de los cruces cercanos
    const LC = { g: '#35ff7a', y: '#ffd24a', r: '#ff3d4a' }, ci = Math.round(P.x / World.C), cj = Math.round(P.y / World.C);
    for (let gi = ci - 2; gi <= ci + 2; gi++) for (let gj = cj - 2; gj <= cj + 2; gj++) {
      if (gi < 0 || gj < 0 || gi > World.N || gj > World.N) continue;
      const o = this.obj('tl' + gi + ',' + gj, () => {
        const g = new THREE.Group(); g.userData.bulbs = [];
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const x = (gi * World.C + dx * (World.R / 2 + 4)) * S, z = (gj * World.C + dy * (World.R / 2 + 4)) * S;
          B(0.36, 0.95, 0.36, lm('#161b24'), x, 3.1, z, g);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), bm('#ff3d4a')); bulb.position.set(x, 3.3, z); g.add(bulb);
          g.userData.bulbs.push({ mesh: bulb, axis: dx * dy > 0 ? 'ew' : 'ns' });
        }
        return g;
      }, seen, true);
      const ns = lightState(gi, gj, 'ns', G.t), ew = lightState(gi, gj, 'ew', G.t);
      for (const b of o.userData.bulbs) b.mesh.material = bm(LC[b.axis === 'ns' ? ns : ew]);
    }
    // balizas de los avisos
    const sel = selCall();
    G.calls.forEach((c, i) => {
      const o = this.obj(c, () => {
        const g = new THREE.Group();
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 90, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        beam.position.y = 45; g.add(beam); g.userData.beam = beam;
        const r = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 28), new THREE.MeshBasicMaterial({ color: '#ffb020', side: THREE.DoubleSide, fog: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.12; g.add(r); g.userData.ring = r;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.numTex[0], depthTest: false, fog: false })); s.scale.set(4, 4, 1); s.position.y = 14; s.renderOrder = 12; g.add(s); g.userData.spr = s;
        return g;
      }, seen, true);
      o.position.set(c.x * S, 0, c.y * S);
      const isSel = c === sel, colr = c.prio === 'alta' ? '#ff4d5e' : c.prio === 'media' ? '#ffb020' : '#35d39a', ud = o.userData;
      ud.beam.material.color.set(colr); ud.beam.material.opacity = isSel ? 0.42 : 0.18; ud.beam.scale.set(isSel ? 1.5 : 1, 1, isSel ? 1.5 : 1);
      ud.ring.material.color.set(colr); ud.ring.scale.setScalar(1 + (isSel ? Math.sin(t * 4) * 0.12 : 0));
      ud.spr.material.map = this.numTex[Math.min(i, 3)]; ud.spr.scale.setScalar(isSel ? 5.5 : 3.6);
    });
    this.sweep(seen);
    // flecha de guía sobre el jugador hacia el aviso seleccionado
    const ar = this.arrow;
    if (sel && G.mode === 'play') {
      const bx = P.inCar ? car.x : P.x, by = P.inCar ? car.y : P.y, ang = Math.atan2(sel.y - by, sel.x - bx), d = Math.hypot(sel.x - bx, sel.y - by);
      ar.visible = d > 120; ar.position.set(bx * S + Math.cos(ang) * 3.6, 0.4 + Math.sin(t * 5) * 0.08, by * S + Math.sin(ang) * 3.6); ar.rotation.y = -ang;
    } else ar.visible = false;
  },
  camPatrol(dt) {
    const S = this.S, P = G.p, car = G.car, cam = this.camera, inCar = P.inCar;
    this.manual = Math.max(0, this.manual - dt);
    if (this.manual <= 0) {
      if (inCar) { if (car.v > 15) this.yaw += angDiff(this.yaw, car.a) * Math.min(1, 3.4 * dt); }
      else if (P.moving) this.yaw += angDiff(this.yaw, P.mvA) * Math.min(1, 1.4 * dt);
    }
    const tx = (inCar ? car.x : P.x) * S, tz = (inCar ? car.y : P.y) * S;
    const dist = inCar ? 10.5 + Math.abs(car.v) * 0.011 : 6.4, h = inCar ? 4.7 : 3.2, lead = inCar ? 6 : 2.2;
    const k = this.snapCam ? 1 : 1 - Math.exp(-13 * dt); this.snapCam = false;
    // la cámara no atraviesa edificios: se acerca si detrás hay una pared
    let dd = dist;
    for (let i = 0; i < 7; i++) { if (!World.blocked((tx - Math.cos(this.yaw) * dd) / S, (tz - Math.sin(this.yaw) * dd) / S, 7)) break; dd *= 0.72; }
    const dx = tx - Math.cos(this.yaw) * dd, dz = tz - Math.sin(this.yaw) * dd;
    cam.position.x += (dx - cam.position.x) * k; cam.position.y += (h - cam.position.y) * k; cam.position.z += (dz - cam.position.z) * k;
    if (this.shake > 0) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake * 0.6; this.shake = Math.max(0, this.shake - dt * 2.2); }
    cam.lookAt(tx + Math.cos(this.yaw) * lead, 1.5, tz + Math.sin(this.yaw) * lead);
    if (this.debugCam) { const d = this.debugCam; cam.position.set(d[0], d[1], d[2]); cam.lookAt(d[3], d[4], d[5]); }
    const fov = inCar ? 62 + clamp(Math.abs(car.v) / 330, 0, 1) * 16 : 62;
    if (Math.abs(cam.fov - fov) > 0.2) { cam.fov += (fov - cam.fov) * 0.1; cam.updateProjectionMatrix(); }
  },
  /* proyección 2D del juego -> pantalla (para las flechas de los avisos) */
  toScreen(x, y, hgt) {
    const v = new THREE.Vector4(x * this.S, hgt, y * this.S, 1).applyMatrix4(this.camera.matrixWorldInverse).applyMatrix4(this.camera.projectionMatrix);
    const behind = v.w <= 0, w = Math.abs(v.w) || 1e-6; let nx = v.x / w, ny = v.y / w;
    if (behind) { nx = -nx; ny = -ny; }
    return { x: (nx * 0.5 + 0.5) * innerWidth, y: (-ny * 0.5 + 0.5) * innerHeight, behind };
  },

  /* ---------- UIP ---------- */
  renderUip() {
    this.use('uip'); const dt = this.frame(), S = UIP.S; if (!S) return;
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset();
    const t = this.t, seen = new Set(), cam = this.camera, ph = S.phase;
    this.gateGrp.visible = ph === 1; this.standGrp.visible = ph === 2;
    const tp = ph === 1 ? [Math.sin(t * 0.22) * 0.9, 3.4, 4.2] : [100 + Math.sin(t * 0.12) * 5, 22, 22], lk = ph === 1 ? [0, 1.3, -9.5] : [100, 4, -18];
    const k = this.snapCam || this.lastPh !== ph ? (this.lastPh !== undefined && this.lastPh !== ph ? 1 : 1) : 1 - Math.exp(-3 * dt);
    this.snapCam = false; this.lastPh = ph;
    cam.position.x += (tp[0] - cam.position.x) * k; cam.position.y += (tp[1] - cam.position.y) * k; cam.position.z += (tp[2] - cam.position.z) * k;
    cam.lookAt(lk[0], lk[1], lk[2]); const fov = ph === 1 ? 62 : 56; if (Math.abs(cam.fov - fov) > 0.2) { cam.fov += (fov - cam.fov) * 0.2; cam.updateProjectionMatrix(); }
    if (ph === 1) {
      // agentes del control
      for (const [i, x] of [[0, -3.3], [1, 3.3]]) { const o = this.obj('guard' + i, () => makePerson({ shirt: '#14213d', pants: '#0d1730', police: true, riot: true }), seen, true); o.position.set(x, 0, -9.9); o.rotation.y = -Math.PI / 2; o.userData.shield.visible = false; o.userData.arrow.visible = false; animPerson(o, 0, t, i); }
      const all = [...S.queue, ...(S.moving || [])];
      for (const p of all) {
        const o = this.obj(p, () => {
          const g = makePerson({ shirt: p.col, pants: pick(['#2c3a52', '#3a3a3a', '#4a3b2c']), skin: pick(['#e0b48f', '#c89a76', '#f0c8a8', '#8d5f43']) });
          if (p.item || p.prof === 'turista' || p.prof === 'joven') B(0.2, 0.5, 0.34, lm(p.item ? '#3a3328' : '#6b5a3a'), -0.26, 1.25, 0, g);
          if (p.prof === 'familia') g.scale.setScalar(0.92); return g;
        }, seen, true);
        const ud = o.userData; o.position.set(p.x, 0, p.z); o.rotation.y = -(p.a === undefined ? -Math.PI / 2 : p.a); o.rotation.z = p.drunk && p.st !== 'out' ? Math.sin(t * 3 + p.i) * 0.09 : 0;
        animPerson(o, p.walk ? 2.2 : 0, t, p.i); ud.arrow.visible = p === S.front; ud.arrow.material.color.set('#ffb020'); ud.arrow.position.y = 2.4 + Math.sin(t * 6) * 0.1;
      }
    } else {
      S.inci.forEach((inc, idx) => {
        const o = this.obj(inc, () => {
          const g = new THREE.Group(), n = { pelea: 4, navaja: 3, bengala: 3, petardos: 2, objeto: 2, invasion: 1, menor: 1, indispuesto: 2 }[inc.k] || 2; g.userData.fig = [];
          for (let i = 0; i < n; i++) { const pp = makePerson({ shirt: pick(['#2f6fd0', '#c0282f', '#e8eef7', '#1b1b22']), pants: '#2c3a52' }); pp.position.set(Math.cos(i * 2) * 0.8, 0, Math.sin(i * 2) * 0.8); if (inc.k === 'menor') pp.scale.setScalar(0.6); g.add(pp); g.userData.fig.push(pp); }
          if (inc.k === 'bengala') { const sm = new THREE.Mesh(new THREE.SphereGeometry(1.4, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3d4a', transparent: true, opacity: 0.35, depthWrite: false })); sm.position.y = 1.8; g.add(sm); g.userData.sm = sm; }
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: inc.d.grave ? '#ff4d5e' : '#ffb020', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 20; g.add(beam);
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.numTex[0], depthTest: false, fog: false })); s.scale.set(3.2, 3.2, 1); s.position.y = 6; s.renderOrder = 12; g.add(s); g.userData.spr = s; return g;
        }, seen, true);
        o.position.set(inc.k === 'invasion' ? 100 + Math.sin(t * 0.5) * 16 : inc.x, inc.k === 'invasion' ? 0 : inc.y, inc.k === 'invasion' ? Math.cos(t * 0.4) * 10 : inc.z);
        o.userData.spr.material.map = this.numTex[Math.min(idx, 3)];
        o.userData.fig.forEach((pp, i) => { const fight = inc.k === 'pelea' || inc.k === 'navaja'; pp.rotation.z = inc.k === 'indispuesto' && i === 0 ? Math.PI / 2 : 0; animPerson(pp, inc.k === 'invasion' ? 5 : fight ? 2 : 0, t, i * 2); if (fight) { pp.userData.armL.rotation.z = Math.sin(t * 12 + i) * 1.2; pp.userData.armR.rotation.z = Math.cos(t * 12 + i) * 1.2; pp.userData.raise = true; } });
        if (o.userData.sm) o.userData.sm.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
      });
    }
    this.sweep(seen);
    this.renderer.render(this.scene, cam);
  },

  /* ---------- GEO ---------- */
  geoReset() {
    const old = this.scenes.geo;
    if (old) old.traverse((o) => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
    delete this.scenes.geo; this.cur = null; this.pool.clear(); this.geoDoors = {}; this.snapCam = true;
  },
  buildGeo() {
    const sc = new THREE.Scene(), bg = 0x0b1320, L = GEO.L, LY = GEO.LY, cx = LY.w / 2, cz = LY.h / 2;
    sc.background = new THREE.Color(bg); sc.fog = new THREE.FogExp2(bg, 0.011);
    sc.add(new THREE.HemisphereLight(0xdfe9ff, 0x2a3446, 1.3));
    const dl = new THREE.DirectionalLight(0xdfe9ff, 0.5); dl.position.set(30, 60, -20); sc.add(dl);
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), lm('#1b3a2b')); gr.rotation.x = -Math.PI / 2; gr.position.set(cx, -0.02, cz); sc.add(gr);
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(LY.w + 10, LY.h + 8), lm('#2a3242')); ap.rotation.x = -Math.PI / 2; ap.position.set(cx, 0, cz); sc.add(ap);
    const m = new Mesher();
    for (const r of LY.rooms) m.flat(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0, 0.03, r.col);
    for (const w of L.walls) if (!w.glass) m.box(w.x0, 0, w.z0, w.x1 - w.x0, 2.3, w.z1 - w.z0, '#c9d1dc');
    for (const f of L.furn) m.box(f.x0, 0, f.z0, f.x1 - f.x0, f.h, f.z1 - f.z0, f.col);
    const rand = mulberry32(11);
    for (let i = 0; i < 16; i++) { const x = -14 + rand() * (LY.w + 28), z = -14 + rand() * (LY.h + 28); if (x > -5 && x < LY.w + 5 && z > -5 && z < LY.h + 5) continue; m.box(x - 0.15, 0, z - 0.15, 0.3, 2.2, 0.3, '#5a3d28'); m.box(x - 1, 2, z - 1, 2, 2, 2, '#2f8f5e'); }
    sc.add(new THREE.Mesh(m.geo(), this.mFlat));
    const glassMat = new THREE.MeshLambertMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.35 });
    for (const w of L.walls) if (w.glass) B(w.x1 - w.x0, 2.3, w.z1 - w.z0, glassMat, (w.x0 + w.x1) / 2, 1.15, (w.z0 + w.z1) / 2, sc);
    this.geoDoors = {};
    for (const d of L.doors) {
      const mat = d.glass ? new THREE.MeshLambertMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.45 }) : lm(d.locked ? '#6b3b2a' : '#9a7650');
      const mesh = d.o === 'h' ? B(1.2, d.glass ? 1.4 : 2.1, 0.14, mat, d.x, d.glass ? 1.2 : 1.05, d.z, sc) : B(0.14, 2.1, 1.2, mat, d.x, 1.05, d.z, sc);
      mesh.userData.base = mesh.position.clone(); this.geoDoors[d.id] = mesh;
    }
    this.gfx = Array.from({ length: 10 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bm('#ffd24a')); s.visible = false; sc.add(s); return s; });
    return sc;
  },
  renderGeo() {
    this.use('geo'); const dt = this.frame(), S = GEO.S; if (!S) return;
    if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset();
    const P = S.p, t = this.t, seen = new Set(), cam = this.camera;
    this.manual = Math.max(0, this.manual - dt);
    if (this.manual <= 0 && P.moving) this.yaw += angDiff(this.yaw, P.mvA) * Math.min(1, 1.6 * dt);
    const k = this.snapCam ? 1 : 1 - Math.exp(-12 * dt); this.snapCam = false;
    cam.position.x += (P.x - Math.cos(this.yaw) * 4.8 - cam.position.x) * k; cam.position.y += (9.6 - cam.position.y) * k; cam.position.z += (P.z - Math.sin(this.yaw) * 4.8 - cam.position.z) * k;
    if (this.shake > 0) { cam.position.x += (Math.random() - 0.5) * this.shake; this.shake = Math.max(0, this.shake - dt * 2.2); }
    cam.lookAt(P.x + Math.cos(this.yaw) * 1.4, 0.6, P.z + Math.sin(this.yaw) * 1.4);
    if (Math.abs(cam.fov - 60) > 0.2) { cam.fov += (60 - cam.fov) * 0.1; cam.updateProjectionMatrix(); }
    const op = (key, o, mate) => this.obj(key, () => { const g = makePerson(Object.assign({ police: true, riot: true, helm: '#15181f', shirt: '#171c28', pants: '#10131b' }, o)); return g; }, seen, true);
    const me = op('player', {}), mu = me.userData;
    me.position.set(P.x, 0, P.z); me.rotation.y = -P.a; mu.shield.visible = P.shield; mu.shield.scale.set(0.06, 1.5, 0.9); mu.arrow.visible = true; mu.arrow.material.color.set('#ffb020'); mu.arrow.position.y = 2.5 + Math.sin(t * 6) * 0.12; animPerson(me, P.moving ? 3 : 0, t, 0);
    S.team.forEach((m2, i) => { const o = op('team' + i, {}); o.userData.shield.visible = false; o.position.set(m2.x, 0, m2.z); o.rotation.y = -m2.a; animPerson(o, 2, t, i); });
    for (const e of S.enemies) {
      const vis = GEO.visible(e), o = this.obj(e, () => { const g = makePerson({ shirt: e.type === 'cabecilla' ? '#3b1414' : e.type === 'nervioso' ? '#6f3a1c' : '#5a2626', pants: '#2a2a2a', skin: '#c89a76', police: e.type === 'cabecilla', helm: '#111' }); B(0.5, 0.12, 0.1, lm('#111'), 0.4, 1.25, 0.2, g); return g; }, seen, vis); if (!o) continue;
      const ud = o.userData, down = e.state === 'down', cuffed = e.state === 'cuffed';
      o.position.set(e.x, down ? 0.25 : 0, e.z); o.rotation.y = -e.a; o.rotation.z = down ? Math.PI / 2 : (e.stun > 0 ? Math.sin(t * 20) * 0.15 : 0); o.scale.y = cuffed ? 0.75 : 1;
      ud.raise = e.state === 'surrender'; if (ud.raise) { ud.armL.rotation.z = Math.PI * 0.95; ud.armR.rotation.z = Math.PI * 0.95; }
      animPerson(o, e.state === 'alert' && !down ? 2 : 0, t, e.x);
      ud.ring.visible = e === S.target; if (ud.ring.visible) ud.ring.material.color.set(e.state === 'surrender' ? '#ffffff' : '#ff4d5e');
    }
    for (const h of S.hostages) {
      const vis = (h.state === 'held' || h.state === 'dead' || h.state === 'secured') && (h.reveal > 0 || GEO.visible(h)), o = this.obj(h, () => makePerson({ shirt: '#d8c07a', pants: '#4a4a5a' }), seen, vis); if (!o) continue;
      const ud = o.userData, dead = h.state === 'dead';
      o.position.set(h.x, dead ? 0.25 : 0, h.z); o.rotation.y = -h.a; o.rotation.z = dead ? Math.PI / 2 : 0; o.scale.y = h.state === 'held' ? 0.88 : 1; ud.armL.rotation.z = -0.5; ud.armR.rotation.z = -0.5;
      ud.arrow.visible = h.state === 'held'; ud.arrow.material.color.set('#46d3ff'); ud.arrow.position.y = 2.4 + Math.sin(t * 5) * 0.1;
    }
    for (const d of GEO.L.doors) {
      const dm = this.geoDoors[d.id]; if (!dm) continue; dm.visible = d.state !== 'broken';
      const b0 = dm.userData.base, open = d.state === 'open';
      if (open) { dm.rotation.y = Math.PI / 2; dm.position.set(d.o === 'h' ? d.x - 0.6 : d.x + 0.6, b0.y, d.o === 'h' ? d.z + 0.6 : d.z - 0.6); } else { dm.rotation.y = 0; dm.position.copy(b0); }
    }
    this.gfx.forEach((s, i) => { const f = S.fx[i]; if (!f) { s.visible = false; return; } s.visible = true; s.position.set(f.x, f.type === 'grenade' ? 0.3 : 1.3, f.z); s.material = bm(f.type === 'grenade' ? '#c9d1dc' : '#ffd24a'); });
    this.sweep(seen);
    this.renderer.render(this.scene, cam);
  },
};

function camShake(a) { if (R3D.on && Settings.d.shake) R3D.shake = Math.max(R3D.shake, a); }
