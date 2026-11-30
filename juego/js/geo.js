'use strict';
/* Modo GEO: asalto táctico a una vivienda con rehenes. Fase de planificación + ejecución en 3D.
   Unidades en metros. Eje X/Z del plano (x, z). */

const GEO = {
  S: null, L: null, opts: {}, plan: null,
  GEAR: [
    { id: 'escudo', n: 'Escudo balístico', d: 'Mantén ESCUDO: recibes el 40 % del daño, pero vas más lento.' },
    { id: 'aturdidoras', n: 'Granadas aturdidoras (3)', d: 'ATURDIR lanza una granada: aturde 5 s a quien esté en la sala. También a ti si estás cerca.' },
    { id: 'carga', n: 'Cargas de apertura (2)', d: 'Abren cerraduras en 1,2 s con mucho ruido.' },
    { id: 'ariete', n: 'Ariete', d: 'Abre cerraduras en 3 s con poco ruido.' },
    { id: 'camara', n: 'Cámara bajo la puerta', d: 'CÁMARA: muestra la sala de detrás de una puerta cerrada durante 6 s.' },
    { id: 'franco', n: 'Francotirador / observador', d: 'FRANCO: una vez, informa de todas las posiciones desde el exterior durante 8 s.' },
  ],
  ENTRIES: [
    { id: 'main', n: 'Puerta principal', d: 'Cerrada con llave: necesitas ariete o cargas.', x: -3.2, z: 7, yaw: 0 },
    { id: 'back', n: 'Puerta trasera', d: 'Sin llave, pero puede crujir y alertar.', x: 19.2, z: 7, yaw: Math.PI },
    { id: 'win', n: 'Ventana del salón', d: 'Hay que romper el cristal: ruido medio.', x: 3.7, z: -3.2, yaw: Math.PI / 2 },
  ],
  ROOMS: [
    { id: 'A', n: 'Salón', x0: 0, z0: 0, x1: 7, z1: 6, col: '#8a6a47' }, { id: 'B', n: 'Cocina', x0: 7, z0: 0, x1: 12, z1: 6, col: '#9fb4bc' },
    { id: 'C', n: 'Dormitorio 1', x0: 12, z0: 0, x1: 16, z1: 6, col: '#7a6c93' }, { id: 'D', n: 'Pasillo', x0: 0, z0: 6, x1: 16, z1: 8, col: '#857f73' },
    { id: 'E', n: 'Baño', x0: 0, z0: 8, x1: 4, z1: 12, col: '#8fc1c8' }, { id: 'F', n: 'Dormitorio 2', x0: 4, z0: 8, x1: 10, z1: 12, col: '#93747a' },
    { id: 'G', n: 'Despacho', x0: 10, z0: 8, x1: 16, z1: 12, col: '#6e8c75' },
  ],
  SPOTS: { A: { h: [5.6, 1.8], g: [5.4, 3.7] }, B: { h: [10.8, 4.6], g: [9.2, 4.8] }, C: { h: [14.6, 4.8], g: [13.2, 4.4] }, E: { h: [2.8, 10.8], g: [1.4, 10.6] }, F: { h: [9.0, 11.0], g: [8.2, 9.8] }, G: { h: [12.5, 11.0], g: [14.3, 10.6] } },
  EDGES: [['A', 'D', 3.6, 6], ['B', 'D', 9.6, 6], ['C', 'D', 14, 6], ['E', 'D', 2, 8], ['F', 'D', 7, 8], ['G', 'D', 13, 8], ['A', 'B', 7, 3], ['F', 'G', 10, 10.2]],

  /* ---------- Plano ---------- */
  makeLayout(seed) {
    const rand = mulberry32(seed), T = 0.15, walls = [];
    const hw = (z, x0, x1, gaps) => { let c = x0; for (const g of [...gaps].sort((a, b) => a - b)) { if (g - 0.6 > c) walls.push({ x0: c, z0: z - T, x1: g - 0.6, z1: z + T }); c = g + 0.6; } if (c < x1) walls.push({ x0: c, z0: z - T, x1, z1: z + T }); };
    const vw = (x, z0, z1, gaps) => { let c = z0; for (const g of [...gaps].sort((a, b) => a - b)) { if (g - 0.6 > c) walls.push({ x0: x - T, z0: c, x1: x + T, z1: g - 0.6 }); c = g + 0.6; } if (c < z1) walls.push({ x0: x - T, z0: c, x1: x + T, z1 }); };
    hw(0, 0, 16, [3.7]); hw(12, 0, 16, []); vw(0, 0, 12, [7]); vw(16, 0, 12, [7]);
    hw(6, 0, 16, [3.6, 9.6, 14]); hw(8, 0, 16, [2, 7, 13]); vw(7, 0, 6, [3]); vw(12, 0, 6, []); vw(4, 8, 12, []); vw(10, 8, 12, [10.2]);
    const D = (id, x, z, o, extra = {}) => Object.assign({ id, x, z, o, state: 'closed', locked: false, glass: false }, extra);
    const doors = [D('dA', 3.6, 6, 'h'), D('dB', 9.6, 6, 'h'), D('dC', 14, 6, 'h', { locked: rand() < 0.5 }), D('dE', 2, 8, 'h'), D('dF', 7, 8, 'h'), D('dG', 13, 8, 'h', { locked: rand() < 0.6 }),
      D('main', 0, 7, 'v', { locked: true }), D('back', 16, 7, 'v', { creak: true }), D('win', 3.7, 0, 'h', { glass: true, locked: true })];
    const F = (x0, z0, x1, z1, h, col) => ({ x0, z0, x1, z1, h, col });
    const furn = [F(1, 0.8, 3.6, 1.8, 0.8, '#5a6d8c'), F(2.5, 3, 4.5, 4.4, 0.7, '#6b4f33'), F(8.2, 2, 10.4, 3.6, 0.75, '#6b4f33'), F(7.3, 0.3, 11.7, 1, 0.95, '#cfd6df'),
      F(13, 0.5, 15.2, 2.9, 0.6, '#c9a3a3'), F(0.4, 8.4, 3.6, 9.4, 0.6, '#e8eef4'), F(5, 9.8, 7.6, 11.7, 0.6, '#a3b5c9'), F(8.6, 8.3, 9.8, 9, 1.8, '#5d4a35'),
      F(11, 8.4, 14.6, 9.4, 0.8, '#6b4f33'), F(15.4, 9.5, 15.9, 11.5, 1.6, '#4c3b2a')];
    return { walls, doors, furn, rand };
  },
  roomAt(x, z) { return this.ROOMS.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) || null; },
  /* ruta entre salas: lista de puntos de puerta */
  route(a, b) {
    if (a === b) return [];
    const prev = { [a]: null }, q = [a];
    while (q.length) { const c = q.shift(); if (c === b) break; for (const [p1, p2, x, z] of this.EDGES) { const n = p1 === c ? p2 : p2 === c ? p1 : null; if (n && !(n in prev)) { prev[n] = { from: c, x, z }; q.push(n); } } }
    const pts = []; let c = b; while (prev[c]) { pts.unshift([prev[c].x, prev[c].z]); c = prev[c].from; }
    return pts;
  },

  /* ---------- Planificación ---------- */
  open(opts = {}) {
    if (!R3D.on) { G.msg('El modo GEO necesita 3D (WebGL) y tu dispositivo no lo admite.', 'warn'); return; }
    this.opts = opts; Sfx.init(); goFull();
    const seed = opts.seed || (Math.floor(Math.random() * 1e6) + 1);
    this.plan = { seed, entry: 'back', gear: new Set(), neg: false, budget: opts.budget || 3 };
    G.scene = 'plan'; G.mode = 'plan'; G.started = true; G.backToMenu = !opts.story;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); setTouch(null);
    $('pl-title').textContent = opts.title || 'Operación GEO · Vivienda con rehenes';
    $('pl-brief').textContent = opts.brief || 'Dos personas retenidas en una vivienda por varios individuos armados. Elige por dónde entrar y qué equipo llevar. Inteligencia estima 3 hostiles y 2 rehenes. Prioridad absoluta: los rehenes.';
    this.buildPlanUi(); $('plan').classList.remove('hidden');
  },
  buildPlanUi() {
    const p = this.plan, $e = $('pl-entries'), $g = $('pl-gear');
    const draw = () => {
      const c = $('pl-map'), g = c.getContext('2d'), k = 16, ox = 70, oy = 40; g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = '#071727'; g.fillRect(0, 0, c.width, c.height);
      for (const r of this.ROOMS) { g.fillStyle = r.col; g.globalAlpha = 0.45; g.fillRect(ox + r.x0 * k, oy + r.z0 * k, (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.globalAlpha = 1; g.fillStyle = '#cfe6ff'; g.font = '9px monospace'; g.textAlign = 'center'; g.fillText(r.n, ox + (r.x0 + r.x1) / 2 * k, oy + (r.z0 + r.z1) / 2 * k + 3); }
      const L = this.makeLayout(p.seed); g.fillStyle = '#6bb7ff';
      for (const w of L.walls) g.fillRect(ox + w.x0 * k, oy + w.z0 * k, Math.max(2, (w.x1 - w.x0) * k), Math.max(2, (w.z1 - w.z0) * k));
      for (const e of this.ENTRIES) { const on = e.id === p.entry; g.fillStyle = on ? '#35d39a' : '#ffb020'; g.beginPath(); g.arc(ox + e.x * k, oy + e.z * k, on ? 7 : 5, 0, TAU); g.fill(); }
    };
    $e.innerHTML = ''; this.ENTRIES.forEach((e) => {
      const b = document.createElement('button'); b.className = 'act lv1' + (e.id === p.entry ? ' sel' : ''); b.innerHTML = `<span><b>${e.n}</b><br><small>${e.d}</small></span>`;
      b.onclick = () => { p.entry = e.id; this.buildPlanUi(); }; $e.appendChild(b);
    });
    $g.innerHTML = ''; this.GEAR.forEach((e) => {
      const on = p.gear.has(e.id), b = document.createElement('button'); b.className = 'act lv1' + (on ? ' sel' : ''); b.innerHTML = `<span><b>${e.n}</b><br><small>${e.d}</small></span>`;
      b.onclick = () => { if (on) p.gear.delete(e.id); else if (p.gear.size < p.budget) p.gear.add(e.id); else G.msg('Solo puedes llevar ' + p.budget + ' elementos.', 'warn'); this.buildPlanUi(); }; $g.appendChild(b);
    });
    $('pl-budget').textContent = `${p.gear.size}/${p.budget}`; $('pl-neg').checked = p.neg; $('pl-neg').onchange = () => { p.neg = $('pl-neg').checked; };
    $('pl-go').onclick = () => this.begin();
    draw();
  },

  /* ---------- Ejecución ---------- */
  begin() {
    const p = this.plan, L = this.makeLayout(p.seed), rand = L.rand; this.L = L;
    // advertencias de plan débil
    const canBreach = p.gear.has('carga') || p.gear.has('ariete');
    if (p.entry === 'main' && !canBreach) { G.msg('La puerta principal está cerrada con llave: lleva ariete o cargas.', 'warn'); return; }
    $('plan').classList.add('hidden');
    const ent = this.ENTRIES.find((e) => e.id === p.entry);
    const gear = p.gear;
    // reparto de hostiles y rehenes
    const rooms = ['A', 'B', 'C', 'E', 'F', 'G']; for (let i = rooms.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rooms[i], rooms[j]] = [rooms[j], rooms[i]]; }
    const nH = 2, enemies = [], hostages = [];
    for (let i = 0; i < nH; i++) {
      const r = rooms[i], sp = this.SPOTS[r];
      hostages.push({ id: 'h' + i, x: sp.h[0], z: sp.h[1], a: 0, state: 'held', room: r, reveal: 0, stun: 0, outT: 0 });
      enemies.push({ id: 'e' + i, x: sp.g[0], z: sp.g[1], a: Math.atan2(sp.h[1] - sp.g[1], sp.h[0] - sp.g[0]), state: 'idle', room: r, guard: 'h' + i, reveal: 0, stun: 0, alertT: 0, shootCd: 1, exT: 0, last: null, path: [], pi: 0 });
    }
    enemies.push({ id: 'e2', x: 8, z: 7, a: 0, state: 'idle', room: 'D', guard: null, patrol: [[3, 7], [13, 7]], pt: 1, reveal: 0, stun: 0, alertT: 0, shootCd: 1, exT: 0, last: null, path: [], pi: 0 });
    this.S = {
      t: 0, over: false, alerted: false, hDead: 0, killsJ: 0, killsU: 0, arrests: 0, teamHurt: 0, hpLost: 0, notes: [], calm: p.neg, flash: 0, fx: [],
      p: { x: ent.x, z: ent.z, a: ent.yaw, hp: 100, stun: 0, shield: false, flash: gear.has('aturdidoras') ? 3 : 0, charge: gear.has('carga') ? 2 : 0, ariete: gear.has('ariete'), cam: gear.has('camara'), franco: gear.has('franco'), escudo: gear.has('escudo'), ammo: 24, shootCd: 0, shoutCd: 0, action: null, camCd: 0, moving: false },
      team: [0, 1, 2].map((i) => ({ x: ent.x - Math.cos(ent.yaw) * (1 + i * 0.9), z: ent.z - Math.sin(ent.yaw) * (1 + i * 0.9) + (i - 1) * 0.5, a: ent.yaw })),
      enemies, hostages, target: null,
    };
    this.L.doors.forEach((d) => { d.state = 'closed'; });
    const nearDoor = this.L.doors.find((d) => d.id === p.entry);
    if (nearDoor && p.entry === 'back' && nearDoor.creak) nearDoor.state = 'closed';
    this.rebuildCol();
    G.scene = 'geo'; G.mode = 'geo'; document.body.classList.add('geomode'); $('geo').classList.remove('hidden'); setTouch('geo');
    ['escudo', 'camara', 'franco', 'aturdidoras'].forEach((k) => { const b = document.querySelector(`#gbtn [data-gear="${k}"]`); if (b) b.classList.toggle('hidden', !gear.has(k)); });
    R3D.geoReset(); R3D.yaw = ent.yaw; R3D.snapCam = true;
    if (p.neg) G.msg('Equipo de negociación en contacto: los hostiles están más receptivos y las ejecuciones tardan más.', 'radio');
    G.msg('Asalto iniciado. Prioridad: rehenes. Voz de alto antes de disparar a quien se rinda.', 'ok');
    this.refreshUi();
  },

  /* ---------- Geometría y visión ---------- */
  rebuildCol() {
    const L = this.L; this.col = L.walls.map((w) => w).concat(L.furn);
    this.blk = L.walls.slice();
    for (const d of L.doors) if (d.state === 'closed') { const b = d.o === 'h' ? { x0: d.x - 0.6, z0: d.z - 0.1, x1: d.x + 0.6, z1: d.z + 0.1 } : { x0: d.x - 0.1, z0: d.z - 0.6, x1: d.x + 0.1, z1: d.z + 0.6 }; this.col.push(b); this.blk.push(b); }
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
  noise(x, z, r) { for (const e of this.S.enemies) if (e.state === 'idle' && Math.hypot(e.x - x, e.z - z) < r) this.alertUp(e); },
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
    P.shootCd = 0.45; P.ammo--; this.noise(P.x, P.z, 18); Sfx.hit();
    S.fx.push({ type: 'shot', x: P.x + Math.cos(P.a) * 0.6, z: P.z + Math.sin(P.a) * 0.6, t: 0.08 });
    const d = Math.hypot(t.x - P.x, t.z - P.z), pr = (d < 6 ? 0.9 : d < 10 ? 0.72 : 0.5) + (t.stun > 0 ? 0.1 : 0);
    for (const h of S.hostages) if (h.state === 'held' && Math.hypot(h.x - t.x, h.z - t.z) < 1.1 && Math.random() < 0.22) { h.state = 'dead'; S.hDead++; G.msg('¡Has alcanzado a un rehén!', 'bad'); Sfx.bad(); }
    if (Math.random() < pr) {
      const hostageNear = t.guard && S.hostages.some((h) => h.state === 'held' && Math.hypot(h.x - t.x, h.z - t.z) < 3.2);
      const just = (t.state === 'alert' || hostageNear) && t.state !== 'surrender';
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
    let pr = best.stun > 0 ? 0.9 : best.state === 'idle' ? 0.3 + 0.1 * near : 0.12 + 0.08 * near; if (S.calm) pr += 0.22;
    if (Math.random() < pr) { best.state = 'surrender'; G.msg('«¡Policía! ¡Suelte el arma!»: el hostil se rinde. Esposadle (ACCIÓN).', 'ok'); }
    else { if (best.state === 'idle') this.alertUp(best); G.msg('«¡Policía!»: no obedece.', 'bad'); }
  },
  flash() {
    const S = this.S, P = S.p; if (P.flash <= 0 || P.stun > 0 || P.action) { if (P.flash <= 0) G.msg('Sin granadas aturdidoras.', 'warn'); return; }
    P.flash--; let x = P.x, z = P.z; const dx = Math.cos(P.a), dz = Math.sin(P.a);
    for (let i = 0; i < 28; i++) { const nx = x + dx * 0.25, nz = z + dz * 0.25; if (!this.los(x, z, nx, nz)) break; x = nx; z = nz; }
    S.fx.push({ type: 'grenade', x, z, t: 1.0 }); G.msg('Granada aturdidora lanzada.', 'radio');
  },
  boom(f) {
    const S = this.S, P = S.p; this.noise(f.x, f.z, 12); Sfx.hit();
    for (const e of S.enemies) if (Math.hypot(e.x - f.x, e.z - f.z) < 5.5 && this.los(f.x, f.z, e.x, e.z)) { e.stun = 5; if (e.state === 'idle') this.alertUp(e); }
    if (Math.hypot(P.x - f.x, P.z - f.z) < 4.5 && this.los(f.x, f.z, P.x, P.z)) { P.stun = 3; G.msg('¡Te ha aturdido tu propia granada!', 'bad'); }
    S.flash = 1;
  },
  interact() {
    const S = this.S, P = S.p; if (P.action || P.stun > 0) return;
    // rehén
    for (const h of S.hostages) if (h.state === 'held' && Math.hypot(h.x - P.x, h.z - P.z) < 1.9) {
      const threat = S.enemies.find((e) => (e.state === 'alert' || e.state === 'idle') && e.stun <= 0 && Math.hypot(e.x - h.x, e.z - h.z) < 3.5 && this.los(e.x, e.z, h.x, h.z));
      if (threat) { G.msg('Hay un hostil activo junto al rehén: neutralízalo antes.', 'warn'); return; }
      P.action = { type: 'secure', t: 0, need: 1.2, tgt: h }; return;
    }
    for (const e of S.enemies) if (e.state === 'surrender' && Math.hypot(e.x - P.x, e.z - P.z) < 1.9) { P.action = { type: 'cuff', t: 0, need: 1.0, tgt: e }; return; }
    let best = null, bd = 1.8;
    for (const d of this.L.doors) { const dd = Math.hypot(d.x - P.x, d.z - P.z); if (dd < bd && d.state === 'closed') { bd = dd; best = d; } }
    if (!best) { G.msg('Nada con lo que interactuar aquí.', 'warn'); return; }
    if (!best.locked) {
      best.state = 'open'; this.rebuildCol(); this.noise(best.x, best.z, 2);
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
    let best = null, bd = 1.9; for (const d of this.L.doors) { const dd = Math.hypot(d.x - P.x, d.z - P.z); if (dd < bd && d.state === 'closed') { bd = dd; best = d; } }
    if (!best) { G.msg('Acércate a una puerta cerrada para usar la cámara.', 'warn'); return; }
    P.camCd = 4; const mine = this.roomAt(P.x, P.z), here = mine ? mine.id : 'D';
    const edge = this.EDGES.find((e) => Math.hypot(e[2] - best.x, e[3] - best.z) < 0.8), far = edge ? (edge[0] === here ? edge[1] : edge[0]) : null;
    let n = 0; for (const e of [...S.enemies, ...S.hostages]) if (far && this.roomAt(e.x, e.z) && this.roomAt(e.x, e.z).id === far) { e.reveal = 6; n++; }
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
    S.flash = Math.max(0, S.flash - dt * 1.5);
    if (Input.pressed('e')) this.interact(); if (Input.pressed('q')) this.fire(); if (Input.pressed('v')) this.shout();
    if (Input.pressed('f')) this.flash(); if (Input.pressed('c')) this.cam(); if (Input.pressed('x')) this.franco();
    P.shield = P.escudo && Input.down('shift');
    // acción en curso (inmóvil)
    if (P.action) {
      const a = P.action; a.t += dt;
      if (a.tgt && Math.hypot(a.tgt.x - P.x, a.tgt.z - P.z) > 2.4) P.action = null;
      else if (a.t >= a.need) {
        if (a.type === 'secure') { a.tgt.state = 'secured'; a.tgt.outT = 2; G.msg('Rehén asegurado y evacuado por el equipo.', 'ok'); Sfx.ok(); }
        else if (a.type === 'cuff') { a.tgt.state = 'cuffed'; S.arrests++; G.addRep(1, 1); G.msg('Detenido y esposado.', 'ok'); }
        else if (a.type === 'breach') {
          a.door.state = 'broken'; this.rebuildCol(); this.noise(a.door.x, a.door.z, a.noise); Sfx.hit();
          if (a.boom) for (const e of S.enemies) if (Math.hypot(e.x - a.door.x, e.z - a.door.z) < 3.2) { e.stun = 3; }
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
    // fuera del edificio: si pisa cerca de una entrada rota, nada; el equipo sigue
    S.team.forEach((m, i) => {
      const bx = P.x - Math.cos(P.a) * (1.1 + i * 0.9), bz = P.z - Math.sin(P.a) * (1.1 + i * 0.9) + (i - 1) * 0.5, d = Math.hypot(bx - m.x, bz - m.z);
      if (Math.hypot(P.x - m.x, P.z - m.z) > 7) { m.x = P.x - Math.cos(P.a) * 1.2; m.z = P.z - Math.sin(P.a) * 1.2; }
      else if (d > 0.4) { m.x += (bx - m.x) / d * Math.min(d, 4.6 * dt); m.z += (bz - m.z) / d * Math.min(d, 4.6 * dt); this.push(m, 0.35); }
      m.a = Math.atan2(P.z - m.z, P.x - m.x) + (Math.hypot(P.x - m.x, P.z - m.z) < 1.5 ? 0 : 0);
    });
    // enemigos
    let anyActive = false;
    for (const e of S.enemies) { this.updateEnemy(e, dt); if (e.state !== 'down' && e.state !== 'cuffed') anyActive = true; }
    for (const h of S.hostages) { h.reveal = Math.max(0, h.reveal - dt); if (h.state === 'secured') { h.outT -= dt; if (h.outT <= 0) h.state = 'out'; } }
    S.fx.forEach((f) => { f.t -= dt; if (f.t <= 0 && !f.done) { f.done = true; if (f.type === 'grenade') this.boom(f); } });
    S.fx = S.fx.filter((f) => !(f.done && f.type === 'grenade') && f.t > -0.2);
    S.target = this.target();
    // fin
    const pending = S.hostages.filter((h) => h.state === 'held').length;
    if (P.hp <= 0) this.finish('Agente herido de gravedad: se retira al equipo.', true);
    else if (S.hostages.every((h) => h.state === 'dead')) this.finish('Los rehenes han muerto.', true);
    else if (!anyActive && pending === 0) this.finish('Vivienda asegurada: rehenes a salvo.', false);
    this.uiT = (this.uiT || 0) + dt; if (this.uiT > 0.1) { this.uiT = 0; this.refreshUi(); }
  },
  updateEnemy(e, dt) {
    const S = this.S, P = S.p; e.reveal = Math.max(0, e.reveal - dt);
    if (e.state === 'down' || e.state === 'cuffed' || e.state === 'surrender') return;
    if (e.stun > 0) { e.stun -= dt; return; }
    const d = Math.hypot(P.x - e.x, P.z - e.z), see = d < 13 && this.los(e.x, e.z, P.x, P.z) && (e.state === 'alert' || Math.abs(angDiff(e.a, Math.atan2(P.z - e.z, P.x - e.x))) < 1.0);
    if (e.state === 'idle') {
      if (e.patrol) { const t = e.patrol[e.pt], dx = t[0] - e.x, dz = t[1] - e.z, dd = Math.hypot(dx, dz); if (dd < 0.4) e.pt = 1 - e.pt; else { e.x += dx / dd * 1.2 * dt; e.z += dz / dd * 1.2 * dt; e.a = Math.atan2(dz, dx); } this.push(e, 0.35); }
      if (see) this.alertUp(e);
      return;
    }
    // alerta
    e.alertT += dt;
    if (see) {
      e.last = [P.x, P.z]; e.a = Math.atan2(P.z - e.z, P.x - e.x);
      if (d > 7) { e.x += Math.cos(e.a) * 1.8 * dt; e.z += Math.sin(e.a) * 1.8 * dt; this.push(e, 0.35); }
      e.shootCd -= dt;
      if (e.shootCd <= 0) {
        e.shootCd = 0.9 + Math.random() * 0.5; this.noise(e.x, e.z, 18);
        S.fx.push({ type: 'shot', x: e.x + Math.cos(e.a) * 0.6, z: e.z + Math.sin(e.a) * 0.6, t: 0.08 });
        const near = S.team.filter((m) => Math.hypot(m.x - P.x, m.z - P.z) < 3).length;
        if (Math.random() < (d < 4 ? 0.5 : d < 8 ? 0.32 : 0.2)) {
          const dmg = 12 * (P.shield ? 0.4 : 1) * (1 - 0.08 * near); P.hp = Math.max(0, P.hp - dmg); S.hpLost += dmg; Sfx.hit(); camShake(0.4);
        } else if (Math.random() < 0.12) S.teamHurt++;
      }
    } else if (e.last) {
      const mine = this.roomAt(e.x, e.z), goal = this.roomAt(e.last[0], e.last[1]);
      let tx = e.last[0], tz = e.last[1];
      if (mine && goal && mine.id !== goal.id) { const r = this.route(mine.id, goal.id); if (r.length) { tx = r[0][0]; tz = r[0][1]; const dd0 = Math.hypot(tx - e.x, tz - e.z); if (dd0 < 0.9) { const dr = this.L.doors.find((q) => Math.hypot(q.x - tx, q.z - tz) < 0.8 && q.state === 'closed'); if (dr) { dr.state = 'open'; this.rebuildCol(); } e.x = tx + (e.last[0] - tx) * 0.05; e.z = tz + (e.last[1] - tz) * 0.05; } } }
      const dx = tx - e.x, dz = tz - e.z, dd = Math.hypot(dx, dz);
      if (dd > 0.6) { e.x += dx / dd * 2.4 * dt; e.z += dz / dd * 2.4 * dt; e.a = Math.atan2(dz, dx); this.push(e, 0.35); }
    }
    // ejecución de rehén
    if (e.guard) {
      const h = S.hostages.find((q) => q.id === e.guard);
      if (h && h.state === 'held') {
        e.exT += dt;
        if (e.exT > (S.calm ? 14 : 9)) { h.state = 'dead'; S.hDead++; e.exT = -6; G.msg('Se oyen disparos en la vivienda: un rehén ha sido ejecutado.', 'bad'); Sfx.bad(); this.noise(h.x, h.z, 20); }
      }
    }
  },

  /* ---------- Interfaz ---------- */
  refreshUi() {
    const S = this.S; if (!S) return; const P = S.p;
    $('g-hp').style.width = clamp(P.hp, 0, 100) + '%';
    const held = S.hostages.filter((h) => h.state === 'held').length, sec = S.hostages.filter((h) => h.state === 'secured' || h.state === 'out').length;
    $('g-host').textContent = `${sec} a salvo · ${held} retenidos · ${S.hDead} muertos`;
    $('g-ene').textContent = `${S.enemies.filter((e) => e.state !== 'down' && e.state !== 'cuffed').length} activos`;
    $('g-gear').textContent = `Aturd. ${P.flash} · Cargas ${P.charge}${P.ariete ? ' · Ariete' : ''} · Munición ${P.ammo}`;
    const ex = Math.max(0, ...S.enemies.map((e) => (e.guard && e.state === 'alert' && e.stun <= 0 && e.exT > 0 ? e.exT / (S.calm ? 14 : 9) : 0)));
    $('g-ex').style.width = clamp(ex * 100, 0, 100) + '%';
    $('g-state').textContent = S.alerted ? 'ALERTADOS' : 'SIGILO';
    $('g-state').style.color = S.alerted ? 'var(--red)' : 'var(--green)';
    $('geoflash').style.opacity = clamp(Math.max(S.flash, P.stun / 3), 0, 1);
    let h = '';
    if (P.stun > 0) h = 'Aturdido…';
    else if (P.action) h = { secure: 'Asegurando rehén…', cuff: 'Esposando…', breach: 'Abriendo…' }[P.action.type] + ` ${Math.round(P.action.t / P.action.need * 100)}%`;
    else if (S.target) h = S.target.state === 'surrender' ? 'Hostil rendido: ESPOSAR (ACCIÓN) · no disparar' : `Objetivo a ${Math.round(Math.hypot(S.target.x - P.x, S.target.z - P.z))} m · VOZ DE ALTO o DISPARAR`;
    else h = 'Avanza por las salas. ACCIÓN abre puertas, asegura rehenes y esposa.';
    $('g-hint').textContent = h;
  },
  finish(msg, failed) {
    const S = this.S; if (!S || S.over) return; S.over = true;
    G.mode = 'report'; $('geo').classList.add('hidden'); document.body.classList.remove('geomode'); setTouch(null); $('geoflash').style.opacity = 0;
    const aborted = failed === 'abort', saved = S.hostages.filter((h) => h.state === 'secured' || h.state === 'out').length;
    let score = 100 - 35 * S.hDead - 40 * S.killsU - 4 * S.teamHurt - S.hpLost * 0.25 + 4 * S.arrests;
    if (!S.alerted) { score += 12; S.notes.push('Entrada sin alertar a los hostiles (+12).'); }
    if (S.hDead === 0 && saved === S.hostages.length) { score += 6; S.notes.push('Todos los rehenes a salvo (+6).'); }
    if (failed) score -= 25;
    score = Math.round(clamp(score, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const xp = Math.round(score * 2.6 * (aborted ? 0.2 : 1)); Save.data.xp += xp; Save.data.stats.operaciones = (Save.data.stats.operaciones || 0) + 1; Save.data.stats.detenciones += S.arrests; Save.save();
    const L = [`<b>Resultado:</b> ${msg}`, `<b>Rehenes:</b> ${saved} a salvo · ${S.hDead} muertos`, `<b>Hostiles:</b> ${S.arrests} detenidos · ${S.killsJ} neutralizados (justificado) · ${S.killsU} abatidos sin justificación`,
      `<b>Alerta:</b> ${S.alerted ? 'los hostiles se alertaron' : 'asalto sin ser detectados'}`, `<b>Salud perdida:</b> ${Math.round(S.hpLost)}`, `<b>Tiempo:</b> ${Math.floor(S.t / 60)}:${String(Math.floor(S.t % 60)).padStart(2, '0')}`];
    S.notes.forEach((n) => L.push('• ' + n));
    L.push('<i>Principios: prioridad de la vida de los rehenes, uso de la fuerza solo ante amenaza real e inminente y respeto a quien se rinde (art. 5.2 LO 2/1986).</i>');
    this.result = { score, rating, failed: !!failed, saved, hDead: S.hDead, killsU: S.killsU, arrests: S.arrests, alerted: S.alerted };
    if (this.opts.story) G.onClose = () => Story.missionDone('geo', this.result);
    Enc.show(rating, `${score} puntos · +${xp} XP`, L);
  },
};
