'use strict';
/* Modo GEO v2: asalto táctico con planificación. Tres escenarios, tres dificultades, equipo que ayuda,
   minimapa con niebla de guerra y hostiles de varios tipos. Unidades en metros (x, z). */

const GEAR = [
  { id: 'escudo', n: 'Escudo balístico', d: 'Mantén ESCUDO: recibes el 40 % del daño, pero vas más lento.' },
  { id: 'aturdidoras', n: 'Granadas aturdidoras (3)', d: 'ATURDIR lanza una granada: aturde 5 s a quien esté en la sala. También a ti si estás cerca.' },
  { id: 'carga', n: 'Cargas de apertura (2)', d: 'Abren cerraduras en 1,2 s con mucho ruido.' },
  { id: 'ariete', n: 'Ariete', d: 'Abre cerraduras en 3 s con poco ruido.' },
  { id: 'camara', n: 'Cámara bajo la puerta', d: 'CÁMARA: muestra la sala de detrás de una puerta cerrada durante 6 s.' },
  { id: 'franco', n: 'Francotirador / observador', d: 'FRANCO: una vez, informa de todas las posiciones desde el exterior durante 8 s.' },
];
const DIFFS = { facil: { n: 'Fácil', nH: 1, roam: 1, acc: 0.75, exec: 13, hp: 1 }, normal: { n: 'Normal', nH: 2, roam: 1, acc: 1, exec: 9, hp: 1 }, dificil: { n: 'Difícil', nH: 3, roam: 2, acc: 1.3, exec: 6, hp: 2 } };

/* ---------- Escenarios ---------- */
function wallsOf(spec) {
  const T = 0.15, W = [];
  const hw = (z, x0, x1, gaps, glass) => { let c = x0; for (const g of [...gaps].sort((a, b) => a - b)) { if (g - 0.6 > c) W.push({ x0: c, z0: z - T, x1: g - 0.6, z1: z + T, glass }); c = g + 0.6; } if (c < x1) W.push({ x0: c, z0: z - T, x1, z1: z + T, glass }); };
  const vw = (x, z0, z1, gaps, glass) => { let c = z0; for (const g of [...gaps].sort((a, b) => a - b)) { if (g - 0.6 > c) W.push({ x0: x - T, z0: c, x1: x + T, z1: g - 0.6, glass }); c = g + 0.6; } if (c < z1) W.push({ x0: x - T, z0: c, x1: x + T, z1, glass }); };
  spec(hw, vw); return W;
}
const D = (id, x, z, o, extra = {}) => Object.assign({ id, x, z, o, state: 'closed', locked: false, glass: false }, extra);
const FU = (x0, z0, x1, z1, h, col, tall) => ({ x0, z0, x1, z1, h, col, tall: !!tall });

const LAYOUTS = {
  vivienda: {
    n: 'Vivienda', w: 16, h: 12, brief: 'Dos personas retenidas en una vivienda por varios individuos armados.',
    rooms: [
      { id: 'A', n: 'Salón', x0: 0, z0: 0, x1: 7, z1: 6, col: '#8a6a47' }, { id: 'B', n: 'Cocina', x0: 7, z0: 0, x1: 12, z1: 6, col: '#9fb4bc' }, { id: 'C', n: 'Dormitorio 1', x0: 12, z0: 0, x1: 16, z1: 6, col: '#7a6c93' },
      { id: 'D', n: 'Pasillo', x0: 0, z0: 6, x1: 16, z1: 8, col: '#857f73' }, { id: 'E', n: 'Baño', x0: 0, z0: 8, x1: 4, z1: 12, col: '#8fc1c8' }, { id: 'F', n: 'Dormitorio 2', x0: 4, z0: 8, x1: 10, z1: 12, col: '#93747a' }, { id: 'G', n: 'Despacho', x0: 10, z0: 8, x1: 16, z1: 12, col: '#6e8c75' }],
    hub: 'D', roam: [[3, 7], [13, 7]],
    spots: { A: { h: [5.6, 1.8], g: [5.4, 3.7] }, B: { h: [10.8, 4.6], g: [9.2, 4.8] }, C: { h: [14.6, 4.8], g: [13.2, 4.4] }, E: { h: [2.8, 10.8], g: [1.4, 10.6] }, F: { h: [9.0, 11.0], g: [8.2, 9.8] }, G: { h: [12.5, 11.0], g: [14.3, 10.6] } },
    edges: [['A', 'D', 3.6, 6], ['B', 'D', 9.6, 6], ['C', 'D', 14, 6], ['E', 'D', 2, 8], ['F', 'D', 7, 8], ['G', 'D', 13, 8], ['A', 'B', 7, 3], ['F', 'G', 10, 10.2]],
    entries: [{ id: 'main', n: 'Puerta principal', d: 'Cerrada con llave: necesitas ariete o cargas.', x: -3.2, z: 7, yaw: 0 }, { id: 'back', n: 'Puerta trasera', d: 'Sin llave, pero puede crujir y alertar.', x: 19.2, z: 7, yaw: Math.PI }, { id: 'win', n: 'Ventana del salón', d: 'Hay que romper el cristal: ruido medio.', x: 3.7, z: -3.2, yaw: Math.PI / 2 }],
    build(rand) {
      const walls = wallsOf((hw, vw) => { hw(0, 0, 16, [3.7]); hw(12, 0, 16, []); vw(0, 0, 12, [7]); vw(16, 0, 12, [7]); hw(6, 0, 16, [3.6, 9.6, 14]); hw(8, 0, 16, [2, 7, 13]); vw(7, 0, 6, [3]); vw(12, 0, 6, []); vw(4, 8, 12, []); vw(10, 8, 12, [10.2]); });
      const doors = [D('dA', 3.6, 6, 'h'), D('dB', 9.6, 6, 'h'), D('dC', 14, 6, 'h', { locked: rand() < 0.5 }), D('dE', 2, 8, 'h'), D('dF', 7, 8, 'h'), D('dG', 13, 8, 'h', { locked: rand() < 0.6 }), D('main', 0, 7, 'v', { locked: true }), D('back', 16, 7, 'v', { creak: true }), D('win', 3.7, 0, 'h', { glass: true, locked: true })];
      const furn = [FU(1, 0.8, 3.6, 1.8, 0.8, '#5a6d8c'), FU(2.5, 3, 4.5, 4.4, 0.7, '#6b4f33'), FU(8.2, 2, 10.4, 3.6, 0.75, '#6b4f33'), FU(7.3, 0.3, 11.7, 1, 0.95, '#cfd6df'), FU(13, 0.5, 15.2, 2.9, 0.6, '#c9a3a3'), FU(0.4, 8.4, 3.6, 9.4, 0.6, '#e8eef4'), FU(5, 9.8, 7.6, 11.7, 0.6, '#a3b5c9'), FU(8.6, 8.3, 9.8, 9, 1.8, '#5d4a35'), FU(11, 8.4, 14.6, 9.4, 0.8, '#6b4f33'), FU(15.4, 9.5, 15.9, 11.5, 1.6, '#4c3b2a')];
      return { walls, doors, furn };
    },
  },
  oficina: {
    n: 'Oficina', w: 20, h: 12, brief: 'Un grupo armado retiene a empleados en unas oficinas. Las salas acristaladas permiten ver (y ser visto) a través de los cristales.',
    rooms: [
      { id: 'A', n: 'Recepción', x0: 0, z0: 0, x1: 6, z1: 6, col: '#8a8f9a' }, { id: 'B', n: 'Zona de trabajo', x0: 6, z0: 0, x1: 14, z1: 6, col: '#7f93a8' }, { id: 'C', n: 'Sala de reuniones', x0: 14, z0: 0, x1: 20, z1: 6, col: '#7a8fa0' },
      { id: 'D', n: 'Pasillo', x0: 0, z0: 6, x1: 20, z1: 8, col: '#857f73' }, { id: 'E', n: 'Despacho 1', x0: 0, z0: 8, x1: 6, z1: 12, col: '#8a7f6a' }, { id: 'F', n: 'Archivo', x0: 6, z0: 8, x1: 11, z1: 12, col: '#7d7d86' },
      { id: 'G', n: 'Cocina', x0: 11, z0: 8, x1: 15, z1: 12, col: '#9fb4bc' }, { id: 'H', n: 'Dirección', x0: 15, z0: 8, x1: 20, z1: 12, col: '#6e8c75' }],
    hub: 'D', roam: [[3, 7], [17, 7]],
    spots: { A: { h: [4.8, 4.6], g: [2.6, 4.4] }, B: { h: [12.8, 5.4], g: [8.2, 5.4] }, C: { h: [18.4, 4.6], g: [16.6, 4.8] }, E: { h: [4.6, 10.8], g: [2.4, 10.8] }, F: { h: [9.4, 10.8], g: [7.4, 9.8] }, G: { h: [13.6, 10.8], g: [12.0, 9.8] }, H: { h: [18.6, 10.8], g: [16.6, 10.6] } },
    edges: [['A', 'D', 3, 6], ['B', 'D', 10, 6], ['C', 'D', 17, 6], ['E', 'D', 3, 8], ['F', 'D', 8.5, 8], ['G', 'D', 13, 8], ['H', 'D', 17.5, 8], ['A', 'B', 6, 3], ['B', 'C', 14, 3], ['F', 'G', 11, 10]],
    entries: [{ id: 'main', n: 'Entrada principal', d: 'Cerrada con llave: necesitas ariete o cargas.', x: -3.2, z: 7, yaw: 0 }, { id: 'back', n: 'Salida de emergencia', d: 'Sin llave, pero puede crujir y alertar.', x: 23.2, z: 7, yaw: Math.PI }, { id: 'win', n: 'Ventanal de recepción', d: 'Hay que romper el cristal: ruido medio.', x: 3, z: -3.2, yaw: Math.PI / 2 }],
    build(rand) {
      const walls = wallsOf((hw, vw) => { hw(0, 0, 20, [3]); hw(12, 0, 20, []); vw(0, 0, 12, [7]); vw(20, 0, 12, [7]); hw(6, 0, 14, [3, 10]); hw(6, 14, 20, [17], true); hw(8, 0, 20, [3, 8.5, 13, 17.5]); vw(6, 0, 6, [3]); vw(14, 0, 6, [3], true); vw(6, 8, 12, []); vw(11, 8, 12, [10]); vw(15, 8, 12, []); });
      const doors = [D('dA', 3, 6, 'h'), D('dB', 10, 6, 'h'), D('dC', 17, 6, 'h', { locked: rand() < 0.5 }), D('dE', 3, 8, 'h'), D('dF', 8.5, 8, 'h'), D('dG', 13, 8, 'h'), D('dH', 17.5, 8, 'h', { locked: rand() < 0.6 }), D('main', 0, 7, 'v', { locked: true }), D('back', 20, 7, 'v', { creak: true }), D('win', 3, 0, 'h', { glass: true, locked: true })];
      const furn = [FU(1, 0.8, 4.5, 1.8, 0.9, '#cfd6df'), FU(7, 1, 9.5, 2.2, 0.75, '#6b4f33'), FU(10.5, 1, 13, 2.2, 0.75, '#6b4f33'), FU(7, 3.8, 9.5, 5, 0.75, '#6b4f33'), FU(10.5, 3.8, 13, 5, 0.75, '#6b4f33'), FU(15.5, 2, 19, 3.6, 0.75, '#4c3b2a'),
        FU(0.5, 8.4, 3.6, 9.4, 0.8, '#6b4f33'), FU(6.4, 8.3, 7.0, 11.4, 1.8, '#5d4a35', true), FU(9.6, 8.3, 10.5, 9.0, 1.8, '#5d4a35', true), FU(11.4, 8.3, 14.6, 9.0, 0.95, '#cfd6df'), FU(15.6, 8.4, 19, 9.4, 0.8, '#4c3b2a')];
      return { walls, doors, furn };
    },
  },
  almacen: {
    n: 'Almacén', w: 24, h: 14, brief: 'Varios individuos armados retienen a trabajadores en un almacén. La nave principal tiene cajas altas que dan cobertura a todos.',
    rooms: [
      { id: 'N', n: 'Nave principal', x0: 0, z0: 0, x1: 15, z1: 14, col: '#6f757f' }, { id: 'O', n: 'Oficina', x0: 15, z0: 0, x1: 24, z1: 4.5, col: '#8a7f6a' }, { id: 'V', n: 'Vestuario', x0: 15, z0: 4.5, x1: 24, z1: 9.5, col: '#8fc1c8' }, { id: 'W', n: 'Cámara fría', x0: 15, z0: 9.5, x1: 24, z1: 14, col: '#9fb4bc' }],
    hub: 'N', roam: [[2.5, 2], [12.5, 12]],
    spots: { N: { h: [13.2, 5.2], g: [12.2, 7.2] }, O: { h: [22, 3], g: [20, 3] }, V: { h: [22.5, 8.2], g: [20.5, 7] }, W: { h: [22.5, 12.4], g: [20.4, 12] } },
    edges: [['N', 'O', 15, 2.2], ['N', 'V', 15, 7], ['N', 'W', 15, 11.8]],
    entries: [{ id: 'main', n: 'Portón principal (sur)', d: 'Cerrado con llave: necesitas ariete o cargas.', x: 4, z: 17.2, yaw: -Math.PI / 2 }, { id: 'back', n: 'Puerta de servicio (norte)', d: 'Sin llave, pero puede crujir y alertar.', x: 4, z: -3.2, yaw: Math.PI / 2 }, { id: 'win', n: 'Ventana de la oficina', d: 'Hay que romper el cristal: ruido medio.', x: 27.2, z: 2.2, yaw: Math.PI }],
    build(rand) {
      const walls = wallsOf((hw, vw) => { hw(0, 0, 24, [4]); hw(14, 0, 24, [4]); vw(0, 0, 14, []); vw(24, 0, 14, [2.2]); vw(15, 0, 14, [2.2, 7, 11.8]); hw(4.5, 15, 24, []); hw(9.5, 15, 24, []); });
      const doors = [D('dO', 15, 2.2, 'v', { locked: rand() < 0.5 }), D('dV', 15, 7, 'v'), D('dW', 15, 11.8, 'v', { locked: rand() < 0.6 }), D('main', 4, 14, 'h', { locked: true }), D('back', 4, 0, 'h', { creak: true }), D('win', 24, 2.2, 'v', { glass: true, locked: true })];
      const furn = [FU(3, 3, 5.2, 5.2, 2.2, '#8a6f47', true), FU(7, 2, 9.2, 4.2, 2.2, '#8a6f47', true), FU(10, 8.6, 12.2, 10.8, 2.2, '#8a6f47', true), FU(3, 9, 6, 11.2, 2.2, '#8a6f47', true), FU(7.5, 11, 10.5, 13, 1.1, '#9c8052'), FU(11.5, 1.5, 13.8, 3.2, 1.1, '#9c8052'), FU(17, 0.6, 19.5, 1.6, 0.9, '#4c3b2a'), FU(16, 5.6, 16.6, 8.8, 1.8, '#5d4a35', true), FU(20, 10.4, 22, 11.2, 1.1, '#cfd6df')];
      return { walls, doors, furn };
    },
  },
};

const GEO = {
  S: null, L: null, LY: null, opts: {}, plan: null, GEAR, LAYOUTS, DIFFS,

  roomAt(x, z) { return this.LY.rooms.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) || null; },
  route(a, b) {
    if (a === b) return [];
    const prev = { [a]: null }, q = [a];
    while (q.length) { const c = q.shift(); if (c === b) break; for (const [p1, p2, x, z] of this.LY.edges) { const n = p1 === c ? p2 : p2 === c ? p1 : null; if (n && !(n in prev)) { prev[n] = { from: c, x, z }; q.push(n); } } }
    const pts = []; let c = b; while (prev[c]) { pts.unshift([prev[c].x, prev[c].z]); c = prev[c].from; }
    return pts;
  },

  /* ---------- Planificación ---------- */
  open(opts = {}) {
    if (!R3D.on) { G.msg('El modo GEO necesita 3D (WebGL) y tu dispositivo no lo admite.', 'warn'); return; }
    this.opts = opts; Sfx.init(); goFull();
    const seed = opts.seed || (Math.floor(Math.random() * 1e6) + 1);
    this.plan = { seed, layout: opts.layout || 'vivienda', diff: opts.diff || 'normal', entry: 'back', gear: new Set(), neg: false, budget: opts.budget || 3 };
    G.scene = 'plan'; G.mode = 'plan'; G.started = true; G.backToMenu = !opts.story;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('story').classList.add('hidden'); setTouch(null);
    this.buildPlanUi(); $('plan').classList.remove('hidden');
  },
  buildPlanUi() {
    const p = this.plan, ly = LAYOUTS[p.layout], df = DIFFS[p.diff];
    $('pl-title').textContent = this.opts.title || `Operación GEO · ${ly.n}`;
    $('pl-brief').textContent = (this.opts.brief || ly.brief) + ` Inteligencia: unos ${df.nH + df.roam} hostiles y ${df.nH} rehén(es), con margen de error. Prioridad absoluta: los rehenes.`;
    const mk = (box, items, cur, cb) => { box.innerHTML = ''; items.forEach(([id, label, sub]) => { const b = document.createElement('button'); b.className = 'act lv1' + (cur(id) ? ' sel' : ''); b.innerHTML = `<span><b>${label}</b><br><small>${sub}</small></span>`; b.onclick = () => cb(id); box.appendChild(b); }); };
    const fixed = !!this.opts.story;
    $('pl-layouts').parentElement.classList.toggle('hidden', fixed);
    mk($('pl-layouts'), Object.keys(LAYOUTS).map((k) => [k, LAYOUTS[k].n, `${LAYOUTS[k].rooms.length} salas`]), (id) => id === p.layout, (id) => { p.layout = id; p.entry = 'back'; this.buildPlanUi(); });
    mk($('pl-diffs'), Object.keys(DIFFS).map((k) => [k, DIFFS[k].n, `${DIFFS[k].nH} rehén(es)`]), (id) => id === p.diff, (id) => { p.diff = id; this.buildPlanUi(); });
    mk($('pl-entries'), ly.entries.map((e) => [e.id, e.n, e.d]), (id) => id === p.entry, (id) => { p.entry = id; this.buildPlanUi(); });
    mk($('pl-gear'), GEAR.map((e) => [e.id, e.n, e.d]), (id) => p.gear.has(id), (id) => { if (p.gear.has(id)) p.gear.delete(id); else if (p.gear.size < p.budget) p.gear.add(id); else G.msg('Solo puedes llevar ' + p.budget + ' elementos.', 'warn'); this.buildPlanUi(); });
    $('pl-budget').textContent = `${p.gear.size}/${p.budget}`; $('pl-neg').checked = p.neg; $('pl-neg').onchange = () => { p.neg = $('pl-neg').checked; };
    $('pl-go').onclick = () => this.begin();
    // plano
    const c = $('pl-map'), g = c.getContext('2d'), k = Math.min(14, 300 / ly.w), ox = 56, oy = 34, L = ly.build(mulberry32(p.seed));
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#071727'; g.fillRect(0, 0, c.width, c.height);
    for (const r of ly.rooms) { g.fillStyle = r.col; g.globalAlpha = 0.45; g.fillRect(ox + r.x0 * k, oy + r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.globalAlpha = 1; g.fillStyle = '#cfe6ff'; g.font = '9px monospace'; g.textAlign = 'center'; g.fillText(r.n, ox + (r.x0 + r.x1) / 2 * k, oy + (r.z0 + r.z1) / 2 * k + 3); }
    for (const w of L.walls) { g.fillStyle = w.glass ? '#9fd0ff' : '#6bb7ff'; g.fillRect(ox + w.x0 * k, oy + w.z0 * k, Math.max(2, (w.x1 - w.x0) * k), Math.max(2, (w.z1 - w.z0) * k)); }
    for (const e of ly.entries) { const on = e.id === p.entry; g.fillStyle = on ? '#35d39a' : '#ffb020'; g.beginPath(); g.arc(ox + e.x * k, oy + e.z * k, on ? 7 : 5, 0, TAU); g.fill(); }
  },

  /* ---------- Ejecución ---------- */
  begin() {
    const p = this.plan, ly = LAYOUTS[p.layout], df = DIFFS[p.diff], rand = mulberry32(p.seed + 7), L = ly.build(mulberry32(p.seed));
    const gear = p.gear, canBreach = gear.has('carga') || gear.has('ariete');
    if (p.entry === 'main' && !canBreach) { G.msg('La entrada principal está cerrada con llave: lleva ariete o cargas.', 'warn'); return; }
    this.LY = ly; this.L = L; this.diff = df;
    $('plan').classList.add('hidden'); G.clearMsgs();
    const ent = ly.entries.find((e) => e.id === p.entry);
    const pool = ly.rooms.map((r) => r.id).filter((id) => id !== ly.hub && ly.spots[id]); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (ly.spots[ly.hub] && pool.length < df.nH) pool.push(ly.hub);
    const enemies = [], hostages = [];
    for (let i = 0; i < Math.min(df.nH, pool.length); i++) {
      const r = pool[i], sp = ly.spots[r], boss = i === 0 && (p.diff !== 'facil'), nerv = i === 1 && rand() < 0.5;
      hostages.push({ id: 'h' + i, x: sp.h[0], z: sp.h[1], a: 0, state: 'held', room: r, reveal: 0, work: 0, outT: 0 });
      enemies.push({ id: 'e' + i, type: boss ? 'cabecilla' : nerv ? 'nervioso' : 'guardia', hp: boss ? df.hp + (p.diff === 'dificil' ? 0 : 1) : 1, x: sp.g[0], z: sp.g[1], a: Math.atan2(sp.h[1] - sp.g[1], sp.h[0] - sp.g[0]), state: 'idle', room: r, guard: 'h' + i, reveal: 0, stun: 0, alertT: 0, shootCd: 1, exT: 0, last: null, scan: rand() * 6, work: 0 });
    }
    for (let i = 0; i < df.roam; i++) { const a = ly.roam[0], b2 = ly.roam[1]; enemies.push({ id: 'e' + (enemies.length), type: 'guardia', hp: 1, x: i ? b2[0] : a[0] + 4, z: i ? b2[1] : a[1], a: 0, state: 'idle', room: ly.hub, guard: null, patrol: i ? [b2, a] : [a, b2], pt: 1, reveal: 0, stun: 0, alertT: 0, shootCd: 1, exT: 0, last: null, scan: rand() * 6, work: 0 }); }
    this.S = {
      t: 0, over: false, alerted: false, hDead: 0, killsJ: 0, killsU: 0, arrests: 0, teamHurt: 0, hpLost: 0, notes: [], calm: p.neg, flash: 0, hurt: 0, fx: [], explored: {},
      p: { x: ent.x, z: ent.z, a: ent.yaw, hp: 100, stun: 0, shield: false, flash: gear.has('aturdidoras') ? 3 : 0, charge: gear.has('carga') ? 2 : 0, ariete: gear.has('ariete'), cam: gear.has('camara'), franco: gear.has('franco'), escudo: gear.has('escudo'), ammo: 24, shootCd: 0, shoutCd: 0, action: null, camCd: 0, moving: false },
      team: [0, 1, 2].map((i) => ({ x: ent.x - Math.cos(ent.yaw) * (1 + i * 0.9), z: ent.z - Math.sin(ent.yaw) * (1 + i * 0.9) + (i - 1) * 0.5, a: ent.yaw })),
      enemies, hostages, target: null,
    };
    this.rebuildCol();
    G.scene = 'geo'; G.mode = 'geo'; document.body.classList.add('geomode'); $('geo').classList.remove('hidden'); setTouch('geo');
    ['escudo', 'camara', 'franco', 'aturdidoras'].forEach((k) => { const b = document.querySelector(`#gbtn [data-gear="${k}"]`); if (b) b.classList.toggle('hidden', !gear.has(k)); });
    R3D.geoReset(); R3D.yaw = ent.yaw; R3D.snapCam = true;
    if (p.neg) G.msg('Equipo de negociación en contacto: los hostiles son más receptivos y las ejecuciones tardan más.', 'radio');
    G.msg('Asalto iniciado. Prioridad: rehenes. Voz de alto antes de disparar a quien se rinda.', 'ok');
    Tips.show('geo1', 'tu equipo esposa a los rendidos y asegura rehenes si se queda cerca unos segundos.');
    this.refreshUi();
  },

  /* ---------- Geometría y visión ---------- */
  rebuildCol() {
    const L = this.L; this.col = L.walls.concat(L.furn); this.blk = L.walls.filter((w) => !w.glass).concat(L.furn.filter((f) => f.tall));
    for (const d of L.doors) if (d.state === 'closed') { const b = d.o === 'h' ? { x0: d.x - 0.6, z0: d.z - 0.1, x1: d.x + 0.6, z1: d.z + 0.1 } : { x0: d.x - 0.1, z0: d.z - 0.6, x1: d.x + 0.1, z1: d.z + 0.6 }; this.col.push(b); if (!d.glass) this.blk.push(b); }
  },
  push(e, r) {
    for (const b of this.col) {
      const cx = clamp(e.x, b.x0, b.x1), cz = clamp(e.z, b.z0, b.z1), dx = e.x - cx, dz = e.z - cz, d = Math.hypot(dx, dz);
      if (d < r) { if (d < 0.001) e.x = b.x0 - r; else { e.x = cx + dx / d * r; e.z = cz + dz / d * r; } }
    }
  },
  segHit(ax, az, bx, bz, b) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    for (const [p, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]]) {
      if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; } else { let a = (lo - p) / d, c = (hi - p) / d; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return false; }
    }
    return true;
  },
  los(ax, az, bx, bz) { for (const b of this.blk) if (this.segHit(ax, az, bx, bz, b)) return false; return true; },
  visible(e) { const P = this.S.p; return e.reveal > 0 || (Math.hypot(e.x - P.x, e.z - P.z) < 20 && this.los(P.x, P.z, e.x, e.z)); },
  noise(x, z, r) { for (const e of this.S.enemies) if (e.state === 'idle' && Math.hypot(e.x - x, e.z - z) < r + (e.type === 'nervioso' ? 4 : 0)) this.alertUp(e); },
  alertUp(e) {
    if (e.state !== 'idle') return;
    e.state = 'alert'; e.alertT = 0; e.last = [this.S.p.x, this.S.p.z];
    if (!this.S.alerted) { this.S.alerted = true; G.msg('¡Los hostiles han sido alertados!', 'bad'); Sfx.bad(); }
  },

  /* ---------- Acciones del jugador ---------- */
  target() {
    const S = this.S, P = S.p; let best = null, bd = 1e9;
    for (const e of S.enemies) {
      if (e.state === 'down' || e.state === 'cuffed') continue;
      const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d > 14 || !this.visible(e)) continue;
      if (Math.abs(angDiff(P.a, Math.atan2(dz, dx))) > 0.62) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  },
  fire() {
    const S = this.S, P = S.p; if (P.shootCd > 0 || P.stun > 0 || P.action) return;
    if (P.ammo <= 0) { G.msg('Sin munición.', 'warn'); return; }
    const t = this.target(); if (!t) { G.msg('Sin objetivo claro delante.', 'warn'); return; }
    P.shootCd = 0.45; P.ammo--; this.noise(P.x, P.z, 18); Sfx.shot();
    S.fx.push({ type: 'shot', x: P.x + Math.cos(P.a) * 0.6, z: P.z + Math.sin(P.a) * 0.6, t: 0.08 });
    const d = Math.hypot(t.x - P.x, t.z - P.z), pr = (d < 6 ? 0.9 : d < 10 ? 0.72 : 0.5) + (t.stun > 0 ? 0.1 : 0);
    for (const h of S.hostages) if (h.state === 'held' && Math.hypot(h.x - t.x, h.z - t.z) < 1.1 && Math.random() < 0.22) { h.state = 'dead'; S.hDead++; G.msg('¡Has alcanzado a un rehén!', 'bad'); Sfx.bad(); }
    if (Math.random() < pr) {
      const hostageNear = t.guard && S.hostages.some((h) => h.state === 'held' && Math.hypot(h.x - t.x, h.z - t.z) < 3.2);
      const just = (t.state === 'alert' || hostageNear) && t.state !== 'surrender';
      t.hp--;
      if (t.hp > 0) { G.msg('Impacto: el hostil sigue en pie.', 'warn'); if (t.state === 'idle') this.alertUp(t); return; }
      t.state = 'down';
      if (just) { S.killsJ++; G.msg('Hostil neutralizado: amenaza real para los rehenes o para el equipo.', 'ok'); }
      else { S.killsU++; G.addRep(-20, -25); Sfx.bad(); G.msg('¡Has abatido a alguien que se rendía o no suponía amenaza inminente!', 'bad'); }
    } else G.msg('Disparo fallado.', 'warn');
  },
  shout() {
    const S = this.S, P = S.p; if (P.shoutCd > 0 || P.stun > 0 || P.action) return;
    let best = null, bd = 10;
    for (const e of S.enemies) { if (e.state === 'down' || e.state === 'cuffed' || e.state === 'surrender') continue; const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(angDiff(P.a, Math.atan2(dz, dx))) < 1.0 && this.visible(e)) { bd = d; best = e; } }
    P.shoutCd = 2.5; this.noise(P.x, P.z, 5);
    if (!best) { G.msg('«¡Policía!» Nadie a la vista.', 'warn'); return; }
    const near = S.team.filter((m) => Math.hypot(m.x - P.x, m.z - P.z) < 5).length;
    let pr = best.stun > 0 ? 0.9 : best.state === 'idle' ? 0.3 + 0.1 * near : 0.12 + 0.08 * near; if (S.calm) pr += 0.22; if (best.type === 'cabecilla') pr *= 0.55; if (best.type === 'nervioso') pr *= 0.8;
    if (Math.random() < pr) { best.state = 'surrender'; G.msg('«¡Policía! ¡Suelte el arma!»: el hostil se rinde. Esposadle (ACCIÓN) o deja que lo haga tu equipo.', 'ok'); }
    else { if (best.state === 'idle') this.alertUp(best); G.msg('«¡Policía!»: no obedece.', 'bad'); }
  },
  flash() {
    const S = this.S, P = S.p; if (P.flash <= 0 || P.stun > 0 || P.action) { if (P.flash <= 0) G.msg('Sin granadas aturdidoras.', 'warn'); return; }
    P.flash--; let x = P.x, z = P.z; const dx = Math.cos(P.a), dz = Math.sin(P.a);
    for (let i = 0; i < 28; i++) { const nx = x + dx * 0.25, nz = z + dz * 0.25; if (!this.los(x, z, nx, nz)) break; x = nx; z = nz; }
    S.fx.push({ type: 'grenade', x, z, t: 1.0 }); G.msg('Granada aturdidora lanzada.', 'radio');
  },
  boom(f) {
    const S = this.S, P = S.p; this.noise(f.x, f.z, 12); Sfx.boom();
    for (const e of S.enemies) if (Math.hypot(e.x - f.x, e.z - f.z) < 5.5 && this.los(f.x, f.z, e.x, e.z)) { e.stun = 5; if (e.state === 'idle') this.alertUp(e); }
    if (Math.hypot(P.x - f.x, P.z - f.z) < 4.5 && this.los(f.x, f.z, P.x, P.z)) { P.stun = 3; G.msg('¡Te ha aturdido tu propia granada!', 'bad'); }
    S.flash = 1; camShake(0.6);
  },
  nearestDoor(r) { const P = this.S.p; let best = null, bd = r; for (const d of this.L.doors) { const dd = Math.hypot(d.x - P.x, d.z - P.z); if (dd < bd && d.state === 'closed') { bd = dd; best = d; } } return best; },
  interact() {
    const S = this.S, P = S.p; if (P.action || P.stun > 0) return;
    for (const h of S.hostages) if (h.state === 'held' && Math.hypot(h.x - P.x, h.z - P.z) < 1.9) {
      const threat = S.enemies.find((e) => (e.state === 'alert' || e.state === 'idle') && e.stun <= 0 && Math.hypot(e.x - h.x, e.z - h.z) < 3.5 && this.los(e.x, e.z, h.x, h.z));
      if (threat) { G.msg('Hay un hostil activo junto al rehén: neutralízalo antes.', 'warn'); return; }
      P.action = { type: 'secure', t: 0, need: 1.2, tgt: h }; return;
    }
    for (const e of S.enemies) if (e.state === 'surrender' && Math.hypot(e.x - P.x, e.z - P.z) < 1.9) { P.action = { type: 'cuff', t: 0, need: 1.0, tgt: e }; return; }
    const best = this.nearestDoor(1.8);
    if (!best) { G.msg('Nada con lo que interactuar aquí.', 'warn'); return; }
    if (!best.locked) {
      best.state = 'open'; this.rebuildCol(); this.noise(best.x, best.z, 2); Sfx.door();
      if (best.creak && Math.random() < 0.35) { G.msg('La puerta cruje…', 'warn'); this.noise(best.x, best.z, 10); }
      return;
    }
    if (best.glass) { P.action = { type: 'breach', t: 0, need: 1.5, door: best, noise: 9 }; return; }
    if (P.charge > 0) { P.charge--; P.action = { type: 'breach', t: 0, need: 1.2, door: best, noise: 14, boom: true }; }
    else if (P.ariete) P.action = { type: 'breach', t: 0, need: 3.0, door: best, noise: 7 };
    else G.msg('Cerrada con llave: necesitas ariete o cargas.', 'warn');
  },
  cam() {
    const S = this.S, P = S.p; if (!P.cam || P.camCd > 0) return;
    const best = this.nearestDoor(1.9);
    if (!best) { G.msg('Acércate a una puerta cerrada para usar la cámara.', 'warn'); return; }
    P.camCd = 4; const mine = this.roomAt(P.x, P.z), here = mine ? mine.id : this.LY.hub;
    const edge = this.LY.edges.find((e) => Math.hypot(e[2] - best.x, e[3] - best.z) < 0.9), far = edge ? (edge[0] === here ? edge[1] : edge[0]) : null;
    let n = 0; for (const e of [...S.enemies, ...S.hostages]) { const r = this.roomAt(e.x, e.z); if (far && r && r.id === far) { e.reveal = 6; n++; } }
    G.msg(n ? `Cámara: ${n} persona(s) en la sala de detrás.` : 'Cámara: sala vacía.', 'radio');
  },
  franco() {
    const S = this.S, P = S.p; if (!P.franco) return; P.franco = false;
    for (const e of [...S.enemies, ...S.hostages]) e.reveal = 8; G.msg('Francotirador: posiciones marcadas 8 s.', 'radio'); Sfx.radio();
  },

  /* ---------- Simulación ---------- */
  update(dt) {
    const S = this.S; if (!S || S.over) return;
    S.t += dt; const P = S.p, ax = Input.axis();
    P.shootCd = Math.max(0, P.shootCd - dt); P.shoutCd = Math.max(0, P.shoutCd - dt); P.camCd = Math.max(0, P.camCd - dt); P.stun = Math.max(0, P.stun - dt);
    S.flash = Math.max(0, S.flash - dt * 1.5); S.hurt = Math.max(0, S.hurt - dt * 1.6);
    if (Input.pressed('e')) this.interact(); if (Input.pressed('q')) this.fire(); if (Input.pressed('v')) this.shout();
    if (Input.pressed('f')) this.flash(); if (Input.pressed('c')) this.cam(); if (Input.pressed('x')) this.franco();
    P.shield = P.escudo && Input.down('shift');
    if (P.action) {
      const a = P.action; a.t += dt;
      if (a.tgt && Math.hypot(a.tgt.x - P.x, a.tgt.z - P.z) > 2.4) P.action = null;
      else if (a.t >= a.need) {
        if (a.type === 'secure') { a.tgt.state = 'secured'; a.tgt.outT = 2; G.msg('Rehén asegurado y evacuado por el equipo.', 'ok'); Sfx.ok(); }
        else if (a.type === 'cuff') { a.tgt.state = 'cuffed'; S.arrests++; G.addRep(1, 1); G.msg('Detenido y esposado.', 'ok'); }
        else if (a.type === 'breach') {
          a.door.state = 'broken'; this.rebuildCol(); this.noise(a.door.x, a.door.z, a.noise); a.boom ? Sfx.boom() : Sfx.door();
          if (a.boom) { camShake(0.5); for (const e of S.enemies) if (Math.hypot(e.x - a.door.x, e.z - a.door.z) < 3.2) e.stun = 3; }
          if (a.noise > 8) G.msg('Ruido de la apertura: los hostiles pueden estar alerta.', 'warn');
        }
        P.action = null;
      }
    } else if (P.stun <= 0) {
      const fy = Math.sin(R3D.yaw), fx = Math.cos(R3D.yaw), wx = fx * -ax.y + -fy * ax.x, wz = fy * -ax.y + fx * ax.x, mv = Math.hypot(ax.x, ax.y);
      P.moving = mv > 0.05;
      if (P.moving) { const sp = P.shield ? 2.3 : 4.3; P.x += wx * sp * dt; P.z += wz * sp * dt; P.a += angDiff(P.a, Math.atan2(wz, wx)) * Math.min(1, 14 * dt); P.mvA = Math.atan2(wz, wx); }
      this.push(P, 0.4);
    } else P.moving = false;
    // equipo: sigue, y ayuda a esposar y asegurar
    S.team.forEach((m, i) => {
      const bx = P.x - Math.cos(P.a) * (1.1 + i * 0.9), bz = P.z - Math.sin(P.a) * (1.1 + i * 0.9) + (i - 1) * 0.5, d = Math.hypot(bx - m.x, bz - m.z);
      if (Math.hypot(P.x - m.x, P.z - m.z) > 7) { m.x = P.x - Math.cos(P.a) * 1.2; m.z = P.z - Math.sin(P.a) * 1.2; }
      else if (d > 0.4) { m.x += (bx - m.x) / d * Math.min(d, 4.6 * dt); m.z += (bz - m.z) / d * Math.min(d, 4.6 * dt); this.push(m, 0.35); }
      m.a = Math.atan2(P.z - m.z, P.x - m.x);
      // ayuda automática
      const surr = S.enemies.find((e) => e.state === 'surrender' && Math.hypot(e.x - m.x, e.z - m.z) < 2.4);
      if (surr) { surr.work += dt / 3; if (surr.work >= 1) { surr.state = 'cuffed'; S.arrests++; G.msg('Tu equipo esposa a un hostil rendido.', 'ok'); } }
      const hos = S.hostages.find((h) => h.state === 'held' && Math.hypot(h.x - m.x, h.z - m.z) < 2.2);
      if (hos && !S.enemies.some((e) => (e.state === 'alert' || e.state === 'idle') && e.stun <= 0 && Math.hypot(e.x - hos.x, e.z - hos.z) < 3.5 && this.los(e.x, e.z, hos.x, hos.z))) { hos.work += dt / 3.2; if (hos.work >= 1) { hos.state = 'secured'; hos.outT = 2; G.msg('Tu equipo asegura a un rehén.', 'ok'); Sfx.ok(); } }
    });
    // salas exploradas
    const here = this.roomAt(P.x, P.z); if (here) S.explored[here.id] = true;
    for (const r of this.LY.rooms) if (!S.explored[r.id] && this.los(P.x, P.z, (r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2) && Math.hypot(P.x - (r.x0 + r.x1) / 2, P.z - (r.z0 + r.z1) / 2) < 9) S.explored[r.id] = true;
    let anyActive = false;
    for (const e of S.enemies) { this.updateEnemy(e, dt); if (e.state !== 'down' && e.state !== 'cuffed') anyActive = true; }
    for (const h of S.hostages) { h.reveal = Math.max(0, h.reveal - dt); if (h.state === 'secured') { h.outT -= dt; if (h.outT <= 0) h.state = 'out'; } }
    S.fx.forEach((f) => { f.t -= dt; if (f.t <= 0 && !f.done) { f.done = true; if (f.type === 'grenade') this.boom(f); } });
    S.fx = S.fx.filter((f) => !(f.done && f.type === 'grenade') && f.t > -0.2);
    S.target = this.target();
    const pending = S.hostages.filter((h) => h.state === 'held').length;
    if (P.hp <= 0) this.finish('Agente herido de gravedad: se retira al equipo.', true);
    else if (S.hostages.every((h) => h.state === 'dead')) this.finish('Los rehenes han muerto.', true);
    else if (!anyActive && pending === 0) this.finish('Inmueble asegurado: rehenes a salvo.', false);
    this.uiT = (this.uiT || 0) + dt; if (this.uiT > 0.1) { this.uiT = 0; this.refreshUi(); }
  },
  updateEnemy(e, dt) {
    const S = this.S, P = S.p, df = this.diff; e.reveal = Math.max(0, e.reveal - dt);
    if (e.state === 'down' || e.state === 'cuffed' || e.state === 'surrender') return;
    if (e.stun > 0) { e.stun -= dt; return; }
    const d = Math.hypot(P.x - e.x, P.z - e.z);
    const see = d < 13 && this.los(e.x, e.z, P.x, P.z) && (e.state === 'alert' || Math.abs(angDiff(e.a, Math.atan2(P.z - e.z, P.x - e.x))) < 1.0);
    if (e.state === 'idle') {
      if (e.patrol) { const t = e.patrol[e.pt], dx = t[0] - e.x, dz = t[1] - e.z, dd = Math.hypot(dx, dz); if (dd < 0.4) e.pt = 1 - e.pt; else { e.x += dx / dd * 1.2 * dt; e.z += dz / dd * 1.2 * dt; e.a = Math.atan2(dz, dx); } this.push(e, 0.35); }
      else { e.scan += dt; const h = S.hostages.find((q) => q.id === e.guard); if (h) e.a = Math.atan2(h.z - e.z, h.x - e.x) + Math.sin(e.scan * 0.8) * 0.8; }
      if (see) this.alertUp(e);
      return;
    }
    e.alertT += dt;
    if (see) {
      e.last = [P.x, P.z]; e.a = Math.atan2(P.z - e.z, P.x - e.x);
      if (d > 7) { e.x += Math.cos(e.a) * 1.8 * dt; e.z += Math.sin(e.a) * 1.8 * dt; this.push(e, 0.35); }
      e.shootCd -= dt;
      if (e.shootCd <= 0) {
        e.shootCd = (0.9 + Math.random() * 0.5) * (e.type === 'cabecilla' ? 0.85 : 1); this.noise(e.x, e.z, 18); Sfx.shot();
        S.fx.push({ type: 'shot', x: e.x + Math.cos(e.a) * 0.6, z: e.z + Math.sin(e.a) * 0.6, t: 0.08 });
        const near = S.team.filter((m) => Math.hypot(m.x - P.x, m.z - P.z) < 3).length;
        if (Math.random() < (d < 4 ? 0.5 : d < 8 ? 0.32 : 0.2) * df.acc * (e.type === 'cabecilla' ? 1.15 : 1)) {
          const dmg = 12 * (P.shield ? 0.4 : 1) * (1 - 0.08 * near); P.hp = Math.max(0, P.hp - dmg); S.hpLost += dmg; S.hurt = 1; Sfx.hit(); camShake(0.4);
        } else if (Math.random() < 0.12) S.teamHurt++;
      }
    } else if (e.last) {
      const mine = this.roomAt(e.x, e.z), goal = this.roomAt(e.last[0], e.last[1]);
      let tx = e.last[0], tz = e.last[1];
      if (mine && goal && mine.id !== goal.id) { const r = this.route(mine.id, goal.id); if (r.length) { tx = r[0][0]; tz = r[0][1]; if (Math.hypot(tx - e.x, tz - e.z) < 0.9) { const dr = this.L.doors.find((q) => Math.hypot(q.x - tx, q.z - tz) < 0.8 && q.state === 'closed'); if (dr) { dr.state = 'open'; this.rebuildCol(); } e.x = tx + (e.last[0] - tx) * 0.05; e.z = tz + (e.last[1] - tz) * 0.05; } } }
      const dx = tx - e.x, dz = tz - e.z, dd = Math.hypot(dx, dz);
      if (dd > 0.6) { e.x += dx / dd * 2.4 * dt; e.z += dz / dd * 2.4 * dt; e.a = Math.atan2(dz, dx); this.push(e, 0.35); }
    }
    if (e.guard) {
      const h = S.hostages.find((q) => q.id === e.guard);
      if (h && h.state === 'held') {
        e.exT += dt;
        if (e.exT > df.exec * (S.calm ? 1.5 : 1) * (e.type === 'nervioso' ? 0.8 : 1)) { h.state = 'dead'; S.hDead++; e.exT = -6; G.msg('Se oyen disparos en el inmueble: un rehén ha sido ejecutado.', 'bad'); Sfx.bad(); this.noise(h.x, h.z, 20); }
      }
    }
  },

  /* ---------- Interfaz ---------- */
  refreshUi() {
    const S = this.S; if (!S) return; const P = S.p;
    $('g-hp').style.width = clamp(P.hp, 0, 100) + '%';
    const held = S.hostages.filter((h) => h.state === 'held').length, sec = S.hostages.filter((h) => h.state === 'secured' || h.state === 'out').length;
    $('g-host').textContent = `${sec} a salvo · ${held} retenidos · ${S.hDead} muertos`;
    $('g-ene').textContent = `${S.enemies.filter((e) => e.state !== 'down' && e.state !== 'cuffed').length} hostiles activos`;
    $('g-gear').textContent = `Aturd. ${P.flash} · Cargas ${P.charge}${P.ariete ? ' · Ariete' : ''} · Munición ${P.ammo}`;
    const lim = (this.diff.exec * (S.calm ? 1.5 : 1)), ex = Math.max(0, ...S.enemies.map((e) => (e.guard && e.state === 'alert' && e.stun <= 0 && e.exT > 0 ? e.exT / lim : 0)));
    $('g-ex').style.width = clamp(ex * 100, 0, 100) + '%';
    $('g-state').textContent = S.alerted ? 'ALERTADOS' : 'SIGILO'; $('g-state').style.color = S.alerted ? 'var(--red)' : 'var(--green)';
    $('geoflash').style.opacity = clamp(Math.max(S.flash, P.stun / 3), 0, 1); $('geohurt').style.opacity = clamp(S.hurt, 0, 1);
    let h = '';
    if (P.stun > 0) h = 'Aturdido…';
    else if (P.action) h = { secure: 'Asegurando rehén…', cuff: 'Esposando…', breach: 'Abriendo…' }[P.action.type] + ` ${Math.round(P.action.t / P.action.need * 100)}%`;
    else if (S.target) h = S.target.state === 'surrender' ? 'Hostil rendido: ESPOSAR (ACCIÓN) · no disparar' : `Objetivo (${S.target.type}) a ${Math.round(Math.hypot(S.target.x - P.x, S.target.z - P.z))} m · VOZ DE ALTO o DISPARAR`;
    else h = 'Avanza por las salas. ACCIÓN abre puertas, asegura rehenes y esposa.';
    $('g-hint').textContent = h;
    this.drawMap();
  },
  drawMap() {
    const S = this.S, c = $('geo-map'), g = c.getContext('2d'), ly = this.LY, k = Math.min((c.width - 20) / (ly.w + 8), (c.height - 14) / (ly.h + 8)), ox = 10 + 4 * k, oy = 7 + 4 * k;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(7,23,39,0.85)'; g.fillRect(0, 0, c.width, c.height);
    for (const r of ly.rooms) { g.fillStyle = S.explored[r.id] ? r.col : '#0f1c2c'; g.globalAlpha = S.explored[r.id] ? 0.7 : 0.9; g.fillRect(ox + r.x0 * k, oy + r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); }
    g.globalAlpha = 1; g.fillStyle = '#8fb4e0';
    for (const w of this.L.walls) g.fillRect(ox + w.x0 * k, oy + w.z0 * k, Math.max(1.2, (w.x1 - w.x0) * k), Math.max(1.2, (w.z1 - w.z0) * k));
    for (const d of this.L.doors) { g.fillStyle = d.state === 'closed' ? '#c08a4a' : '#35d39a'; g.fillRect(ox + d.x * k - 1.5, oy + d.z * k - 1.5, 3, 3); }
    const dot = (x, z, col, r) => { g.fillStyle = col; g.beginPath(); g.arc(ox + x * k, oy + z * k, r, 0, TAU); g.fill(); };
    for (const h of S.hostages) if (h.state === 'held' && (h.reveal > 0 || this.visible(h))) dot(h.x, h.z, '#46d3ff', 2.6);
    for (const e of S.enemies) if (e.state !== 'down' && e.state !== 'cuffed' && this.visible(e)) dot(e.x, e.z, '#ff4d5e', 2.6);
    for (const m of S.team) dot(m.x, m.z, '#6ea8ff', 2); dot(S.p.x, S.p.z, '#ffb020', 3.2);
  },
  finish(msg, failed) {
    const S = this.S; if (!S || S.over) return; S.over = true;
    G.mode = 'report'; $('geo').classList.add('hidden'); document.body.classList.remove('geomode'); setTouch(null); $('geoflash').style.opacity = 0; $('geohurt').style.opacity = 0;
    const aborted = failed === 'abort', saved = S.hostages.filter((h) => h.state === 'secured' || h.state === 'out').length, df = this.diff;
    let score = 100 - 35 * S.hDead - 40 * S.killsU - 4 * S.teamHurt - S.hpLost * 0.25 + 4 * S.arrests;
    if (!S.alerted) { score += 12; S.notes.push('Entrada sin alertar a los hostiles (+12).'); }
    if (S.hDead === 0 && saved === S.hostages.length) { score += 6; S.notes.push('Todos los rehenes a salvo (+6).'); }
    if (this.plan.diff === 'dificil') { score += 6; S.notes.push('Dificultad alta (+6).'); }
    if (this.plan.diff === 'facil') score -= 6;
    if (failed) score -= 25;
    score = Math.round(clamp(score, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const xp = Math.round(score * 2.6 * (aborted ? 0.2 : 1) * (this.plan.diff === 'dificil' ? 1.25 : 1)); Save.data.xp += xp; Save.data.stats.operaciones = (Save.data.stats.operaciones || 0) + 1; Save.data.stats.detenciones += S.arrests; Save.save();
    const L = [`<b>Escenario:</b> ${this.LY.n} · ${df.n}`, `<b>Resultado:</b> ${msg}`, `<b>Rehenes:</b> ${saved} a salvo · ${S.hDead} muertos`, `<b>Hostiles:</b> ${S.arrests} detenidos · ${S.killsJ} neutralizados (justificado) · ${S.killsU} abatidos sin justificación`,
      `<b>Alerta:</b> ${S.alerted ? 'los hostiles se alertaron' : 'asalto sin ser detectados'}`, `<b>Salud perdida:</b> ${Math.round(S.hpLost)}`, `<b>Tiempo:</b> ${Math.floor(S.t / 60)}:${String(Math.floor(S.t % 60)).padStart(2, '0')}`];
    S.notes.forEach((n) => L.push('• ' + n));
    L.push('<i>Principios: prioridad de la vida de los rehenes, uso de la fuerza solo ante amenaza real e inminente y respeto a quien se rinde (art. 5.2 LO 2/1986).</i>');
    this.result = { score, rating, failed: !!failed, saved, hDead: S.hDead, killsU: S.killsU, arrests: S.arrests, alerted: S.alerted, layout: this.plan.layout, diff: this.plan.diff };
    if (this.opts.story) G.onClose = () => Story.missionDone(this.opts.kind || 'geo', this.result);
    Enc.show(rating, `${score} puntos · +${xp} XP`, L);
  },
};
