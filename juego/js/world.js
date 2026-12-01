'use strict';
/* Ciudad procedural: cuadrícula de calles, manzanas y edificios */
const COL = {
  road: '#0b2036', walk: '#0f2c49', line: '#3a6b9c', grid: 'rgba(120,180,255,0.06)',
  bld: '#143a62', bldEdge: '#6bb7ff', park: '#0d3a3d', parkEdge: '#46d3a6',
  plaza: '#14395a', comis: '#1b46a0', text: '#cfe6ff', amber: '#ffb020', red: '#ff4d5e', blue: '#3d8bff',
};


/* ---------- Lugares especiales de la ciudad ---------- */
/* Cada lugar se describe con fracciones del solar: B edificio sólido, P elemento decorativo, F suelo pintado. */
const _B = (rx, ry, rw, rh, H, col, tex = true) => ({ k: 'b', rx, ry, rw, rh, H, col, tex });
const _P = (rx, ry, rw, rh, H, col, z0 = 0) => ({ k: 'p', rx, ry, rw, rh, H, col, z0 });
const _F = (rx, ry, rw, rh, col) => ({ k: 'f', rx, ry, rw, rh, col });
const SPECIAL_AT = { '10,3': 'hospital', '4,9': 'colegio', '9,10': 'mercado', '2,6': 'gasolinera', '11,7': 'supermercado', '12,11': 'estadio', '6,11': 'bomberos', '5,4': 'iglesia', '7,6': 'ayuntamiento', '1,2': 'obras', '12,2': 'polideportivo', '3,12': 'estacion' };
const PLACES = {
  hospital: { name: 'Hospital', mini: '#e6e9f0', sign: ['HOSPITAL', '#c0392b', 26], zone: ['heal', 0, 0.62, 1, 0.38, 'Hospital: te atienden las heridas'], items: [
    _B(0.02, 0.02, 0.96, 0.58, 22, '#eef2f8'), _P(0.4, 0.285, 0.2, 0.03, 0.4, '#d63031', 22.2), _P(0.485, 0.2, 0.03, 0.2, 0.4, '#d63031', 22.2),
    _F(0.03, 0.64, 0.94, 0.33, '#31465e'), _P(0.1, 0.7, 0.28, 0.11, 1.7, '#f5f7fa', 0.4), _P(0.1, 0.725, 0.28, 0.03, 0.3, '#d63031', 1.2), _P(0.6, 0.7, 0.28, 0.11, 1.7, '#f5f7fa', 0.4), _P(0.6, 0.725, 0.28, 0.03, 0.3, '#d63031', 1.2)] },
  colegio: { name: 'Colegio', mini: '#e0a95a', sign: ['COLEGIO', '#d98f2b', 14], items: [
    _B(0.02, 0.02, 0.96, 0.42, 10, '#e3a95a'), _F(0.03, 0.5, 0.94, 0.46, '#b5563d'), _F(0.5, 0.5, 0.012, 0.46, '#f0f0f0'), _F(0.03, 0.72, 0.94, 0.012, '#f0f0f0'),
    _P(0.06, 0.68, 0.015, 0.05, 3.2, '#dddddd'), _P(0.925, 0.68, 0.015, 0.05, 3.2, '#dddddd'), _P(0.03, 0.5, 0.94, 0.01, 1.4, '#8895a8'), _P(0.03, 0.95, 0.94, 0.01, 1.4, '#8895a8'), _P(0.03, 0.5, 0.01, 0.46, 1.4, '#8895a8'), _P(0.96, 0.5, 0.01, 0.46, 1.4, '#8895a8')] },
  mercado: { name: 'Mercadillo', mini: '#a65ea6', sign: ['MERCADILLO', '#a65ea6', 6], items: (() => { const o = [_F(0.03, 0.03, 0.94, 0.94, '#3a4a62')], cols = ['#d63031', '#0984e3', '#fdcb6e', '#00b894', '#e17055', '#6c5ce7']; let n = 0; for (const r of [0.14, 0.58]) for (const c of [0.08, 0.37, 0.66]) { o.push(_B(c, r, 0.24, 0.13, 1.1, '#8a6a47', false), _P(c - 0.01, r - 0.05, 0.26, 0.22, 0.15, cols[n++ % 6], 2.3)); } return o; })() },
  gasolinera: { name: 'Gasolinera', mini: '#d6453a', sign: ['GASOLINERA', '#d6453a', 8], zone: ['repair', 0.05, 0.05, 0.9, 0.66, 'Gasolinera: reparan el coche patrulla'], items: [
    _F(0.03, 0.03, 0.94, 0.7, '#3a3f4a'), _B(0.02, 0.76, 0.96, 0.22, 4.2, '#c9d1dc'), _P(0.1, 0.08, 0.8, 0.5, 0.35, '#e8eef6', 5.2), _P(0.1, 0.08, 0.8, 0.05, 0.36, '#d63031', 5.2),
    _P(0.14, 0.12, 0.04, 0.04, 5.2, '#8895a8'), _P(0.82, 0.12, 0.04, 0.04, 5.2, '#8895a8'), _P(0.14, 0.5, 0.04, 0.04, 5.2, '#8895a8'), _P(0.82, 0.5, 0.04, 0.04, 5.2, '#8895a8'),
    _B(0.3, 0.28, 0.08, 0.12, 1.4, '#d63031', false), _B(0.62, 0.28, 0.08, 0.12, 1.4, '#d63031', false)] },
  supermercado: { name: 'Supermercado', mini: '#b9c0cc', sign: ['SUPERMERCADO', '#2f9e44', 10], items: [
    _B(0.02, 0.02, 0.96, 0.42, 8, '#dfe4ec'), _F(0.03, 0.48, 0.94, 0.5, '#3a3f4a'), _F(0.2, 0.52, 0.01, 0.42, '#eee'), _F(0.4, 0.52, 0.01, 0.42, '#eee'), _F(0.6, 0.52, 0.01, 0.42, '#eee'), _F(0.8, 0.52, 0.01, 0.42, '#eee'),
    _P(0.07, 0.6, 0.11, 0.2, 1.4, '#c0392b', 0.4), _P(0.43, 0.7, 0.11, 0.2, 1.4, '#2f6fd0', 0.4), _P(0.63, 0.56, 0.11, 0.2, 1.4, '#cfd6df', 0.4)] },
  estadio: { name: 'Estadio', mini: '#2d7a44', sign: ['ESTADIO', '#2f6fd0', 15], items: [
    _B(0.02, 0.02, 0.96, 0.06, 12, '#b7c0cf', false), _B(0.02, 0.9, 0.4, 0.08, 12, '#b7c0cf', false), _B(0.58, 0.9, 0.4, 0.08, 12, '#b7c0cf', false), _B(0.02, 0.02, 0.06, 0.96, 12, '#b7c0cf', false), _B(0.92, 0.02, 0.06, 0.96, 12, '#b7c0cf', false),
    _F(0.1, 0.1, 0.8, 0.8, '#2d7a44'), _F(0.1, 0.49, 0.8, 0.012, '#f0f0f0'), _P(0.1, 0.44, 0.015, 0.1, 2.4, '#ffffff'), _P(0.885, 0.44, 0.015, 0.1, 2.4, '#ffffff'), _P(0.02, 0.0, 0.96, 0.02, 2.5, '#2f6fd0', 12)] },
  bomberos: { name: 'Parque de bomberos', mini: '#c0392b', sign: ['BOMBEROS', '#c0392b', 12], items: [
    _B(0.02, 0.02, 0.96, 0.5, 9, '#c0392b'), _F(0.03, 0.54, 0.94, 0.43, '#3a3f4a'), _P(0.08, 0.5, 0.22, 0.02, 3.4, '#2c3e50'), _P(0.39, 0.5, 0.22, 0.02, 3.4, '#2c3e50'), _P(0.7, 0.5, 0.22, 0.02, 3.4, '#2c3e50'),
    _P(0.08, 0.6, 0.22, 0.14, 2.4, '#d63031', 0.4), _P(0.39, 0.6, 0.22, 0.14, 2.4, '#d63031', 0.4), _P(0.7, 0.62, 0.22, 0.1, 1.6, '#f5f7fa', 0.4)] },
  iglesia: { name: 'Iglesia', mini: '#d9cfb8', sign: ['IGLESIA', '#8a6a47', 33], items: [
    _B(0.1, 0.02, 0.8, 0.62, 14, '#d9cfb8'), _B(0.38, 0.64, 0.24, 0.2, 30, '#cfc3a8'), _P(0.495, 0.7, 0.012, 0.06, 2.6, '#8a6a47', 30), _P(0.46, 0.73, 0.08, 0.012, 0.5, '#8a6a47', 31.2), _F(0.03, 0.86, 0.94, 0.12, '#7e8da0')] },
  ayuntamiento: { name: 'Ayuntamiento', mini: '#dccfa6', sign: ['AYUNTAMIENTO', '#9a7b3a', 17], items: (() => { const o = [_B(0.02, 0.02, 0.96, 0.56, 14, '#dccfa6'), _F(0.03, 0.62, 0.94, 0.35, '#7e8da0'), _P(0.9, 0.68, 0.012, 0.012, 10, '#aaaaaa'), _P(0.8, 0.68, 0.1, 0.01, 1.2, '#c0392b', 8.5)]; for (let c = 0; c < 6; c++) o.push(_P(0.1 + c * 0.14, 0.6, 0.04, 0.04, 9, '#f1efe6')); return o; })() },
  obras: { name: 'Obras', mini: '#f1c40f', sign: ['OBRAS', '#d4a60a', 31], items: [
    _F(0.03, 0.03, 0.94, 0.94, '#6b5b43'), _P(0.03, 0.03, 0.94, 0.01, 1.2, '#f1c40f'), _P(0.03, 0.96, 0.94, 0.01, 1.2, '#f1c40f'), _P(0.03, 0.03, 0.01, 0.94, 1.2, '#f1c40f'), _P(0.96, 0.03, 0.01, 0.94, 1.2, '#f1c40f'),
    _B(0.1, 0.1, 0.5, 0.4, 6, '#9aa3ad', false), _B(0.75, 0.2, 0.04, 0.04, 28, '#f1c40f', false), _P(0.35, 0.2, 0.5, 0.03, 0.8, '#f1c40f', 28),
    _B(0.1, 0.62, 0.1, 0.1, 1.2, '#b88b4a', false), _B(0.24, 0.62, 0.1, 0.1, 1.2, '#b88b4a', false), _B(0.5, 0.66, 0.1, 0.1, 1.6, '#e67e22', false)] },
  polideportivo: { name: 'Polideportivo', mini: '#2f6fb5', sign: ['POLIDEPORTIVO', '#2f6fb5', 12], items: [
    _B(0.02, 0.02, 0.96, 0.38, 9, '#8fa3c2'), _F(0.03, 0.46, 0.94, 0.5, '#2f6fb5'), _F(0.5, 0.46, 0.012, 0.5, '#f0f0f0'), _F(0.03, 0.71, 0.94, 0.012, '#f0f0f0'),
    _P(0.03, 0.46, 0.94, 0.01, 1.6, '#8895a8'), _P(0.03, 0.95, 0.94, 0.01, 1.6, '#8895a8'), _P(0.03, 0.46, 0.01, 0.5, 1.6, '#8895a8'), _P(0.96, 0.46, 0.01, 0.5, 1.6, '#8895a8')] },
  estacion: { name: 'Estación de autobuses', mini: '#4a6cd6', sign: ['ESTACIÓN', '#4a6cd6', 8], items: [
    _B(0.02, 0.02, 0.96, 0.2, 5, '#c9d1dc'), _F(0.03, 0.26, 0.94, 0.7, '#3a3f4a'), _P(0.04, 0.3, 0.92, 0.2, 0.2, '#8895a8', 3.6), _P(0.06, 0.32, 0.03, 0.03, 3.6, '#667788'), _P(0.9, 0.32, 0.03, 0.03, 3.6, '#667788'),
    _P(0.08, 0.58, 0.4, 0.12, 2.8, '#2f6fd0', 0.5), _P(0.52, 0.58, 0.4, 0.12, 2.8, '#e8eef6', 0.5), _P(0.08, 0.76, 0.4, 0.12, 2.8, '#e8eef6', 0.5)] },
};

const World = {
  N: 14, C: 360, R: 96, SW: 14,
  blocks: [], hatch: null, mini: null,
  get W() { return this.N * this.C; },
  spawn: { x: 0, y: 0 },

  build(seed) {
    const rand = mulberry32(seed);
    const { N, C, R, SW } = this;
    this.blocks = []; this.zones = [];
    for (let i = 0; i < N; i++) {
      this.blocks[i] = [];
      for (let j = 0; j < N; j++) {
        const x = i * C + R / 2, y = j * C + R / 2, w = C - R, h = C - R;
        let type = 'edificio';
        if (i === 3 && j === 3) type = 'comisaria';
        else if (i === 7 && j === 7) type = 'plaza';
        else if (rand() < 0.09) type = 'parque';
        const sp = SPECIAL_AT[i + ',' + j];
        if (sp) type = sp;
        const b = { i, j, x, y, w, h, type, bld: [], trees: [], props: [], decals: [], sign: null, zone: null, name: sp ? PLACES[sp].name : null };
        const ix = x + SW, iy = y + SW, iw = w - 2 * SW, ih = h - 2 * SW, g = 10;
        if (type === 'edificio') {
          const pat = Math.floor(rand() * 4);
          if (pat === 0) b.bld.push({ x: ix, y: iy, w: iw, h: ih });
          else if (pat === 1) { const hw = (iw - g) / 2; b.bld.push({ x: ix, y: iy, w: hw, h: ih }, { x: ix + hw + g, y: iy, w: hw, h: ih }); }
          else if (pat === 2) { const hh = (ih - g) / 2; b.bld.push({ x: ix, y: iy, w: iw, h: hh }, { x: ix, y: iy + hh + g, w: iw, h: hh }); }
          else {
            const hw = (iw - g) / 2, hh = (ih - g) / 2;
            b.bld.push({ x: ix, y: iy, w: hw, h: hh }, { x: ix + hw + g, y: iy, w: hw, h: hh },
              { x: ix, y: iy + hh + g, w: hw, h: hh }, { x: ix + hw + g, y: iy + hh + g, w: hw, h: hh });
          }
          b.bld.forEach((q) => { q.seed = rand(); });
        } else if (type === 'comisaria') {
          b.bld.push({ x: ix, y: iy, w: iw, h: ih * 0.68, label: 'COMISARÍA', seed: 0.5 });
          this.spawn = { x: x + w / 2, y: y + h - 26 };
        } else if (PLACES[type]) {
          const P0 = PLACES[type]; b.sign = { text: P0.sign[0], col: P0.sign[1], y: P0.sign[2] };
          for (const it of P0.items) {
            const px = ix + it.rx * iw, py = iy + it.ry * ih, pw = it.rw * iw, ph = it.rh * ih;
            if (it.k === 'b') b.bld.push({ x: px, y: py, w: pw, h: ph, H: it.H, col: it.col, notex: !it.tex, seed: 0.5 });
            else if (it.k === 'p') b.props.push({ x: px, y: py, w: pw, h: ph, H: it.H, col: it.col, z0: it.z0 });
            else b.decals.push({ x: px, y: py, w: pw, h: ph, col: it.col });
          }
          if (P0.zone) { const z = P0.zone; b.zone = { kind: z[0], x: ix + z[1] * iw, y: iy + z[2] * ih, w: z[3] * iw, h: z[4] * ih, text: z[5], name: P0.name }; this.zones.push(b.zone); }
        } else if (type === 'parque') {
          for (let k = 0; k < 9; k++) b.trees.push({ x: ix + 20 + rand() * (iw - 40), y: iy + 20 + rand() * (ih - 40), r: 9 + rand() * 9 });
        }
        this.blocks[i][j] = b;
      }
    }
    // Trama de rayado para los edificios
    const t = document.createElement('canvas'); t.width = t.height = 14;
    const c = t.getContext('2d');
    c.strokeStyle = 'rgba(107,183,255,0.22)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, 14); c.lineTo(14, 0); c.stroke();
    this.hatch = document.createElement('canvas').getContext('2d').createPattern(t, 'repeat');
    this.buildMini();
  },

  buildMini() {
    const S = 200, k = S / (this.W + this.R);
    const m = document.createElement('canvas'); m.width = m.height = S;
    const c = m.getContext('2d');
    c.fillStyle = '#071727'; c.fillRect(0, 0, S, S);
    const off = this.R / 2;
    for (const col of this.blocks) for (const b of col) {
      c.fillStyle = PLACES[b.type] ? PLACES[b.type].mini : b.type === 'parque' ? '#0f4a45' : b.type === 'comisaria' ? '#2d63d6' : b.type === 'plaza' ? '#1b4a73' : '#1a4a7a';
      c.fillRect((b.x + off) * k, (b.y + off) * k, b.w * k, b.h * k);
    }
    this.mini = m; this.miniK = k; this.miniOff = off;
  },

  blockAt(x, y) { const i = Math.floor(x / this.C), j = Math.floor(y / this.C); return this.blocks[i] && this.blocks[i][j] || null; },
  placeBlocks(types) { const out = []; for (const col of this.blocks) for (const b of col) if (types.includes(b.type)) out.push(b); return out; },
  frontPoint(b) { return { x: b.x + b.w / 2 + rnd(-40, 40), y: b.y + 7 }; },

  near(x, y) {
    const out = [], C = this.C;
    const i0 = Math.floor(x / C), j0 = Math.floor(y / C);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const b = this.blocks[i] && this.blocks[i][j];
      if (b) for (const q of b.bld) out.push(q);
    }
    return out;
  },

  /* Expulsa un círculo (e.x,e.y,r) de los edificios y de los límites. Devuelve true si chocó. */
  push(e, r) {
    let hit = false;
    for (const q of this.near(e.x, e.y)) {
      const cx = clamp(e.x, q.x, q.x + q.w), cy = clamp(e.y, q.y, q.y + q.h);
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
      if (d < r) {
        if (d < 0.001) {
          const l = e.x - q.x, rr = q.x + q.w - e.x, t = e.y - q.y, bt = q.y + q.h - e.y, m = Math.min(l, rr, t, bt);
          if (m === l) e.x = q.x - r; else if (m === rr) e.x = q.x + q.w + r; else if (m === t) e.y = q.y - r; else e.y = q.y + q.h + r;
        } else { e.x = cx + (dx / d) * r; e.y = cy + (dy / d) * r; }
        hit = true;
      }
    }
    const lo = -this.R / 2 + r, hi = this.W + this.R / 2 - r;
    if (e.x < lo) { e.x = lo; hit = true; } else if (e.x > hi) { e.x = hi; hit = true; }
    if (e.y < lo) { e.y = lo; hit = true; } else if (e.y > hi) { e.y = hi; hit = true; }
    return hit;
  },

  blocked(x, y, r) {
    for (const q of this.near(x, y)) {
      const cx = clamp(x, q.x, q.x + q.w), cy = clamp(y, q.y, q.y + q.h);
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    const lo = -this.R / 2 + r, hi = this.W + this.R / 2 - r;
    return x < lo || x > hi || y < lo || y > hi;
  },

  /* Punto de acera aleatorio entre minD y maxD del punto de referencia */
  sidewalkPoint(ref, minD, maxD) {
    const { N, C, R } = this;
    let best = null;
    for (let t = 0; t < 60; t++) {
      const line = rndInt(0, N), along = rnd(0, this.W), side = chance(0.5) ? 1 : -1, off = side * (R / 2 + 7);
      const p = chance(0.5) ? { x: line * C + off, y: along } : { x: along, y: line * C + off };
      const d = dist(p, ref);
      best = p;
      if (d >= minD && d <= maxD) return p;
    }
    return best;
  },

  draw(ctx, v) {
    const { N, C, R } = this;
    ctx.fillStyle = COL.road; ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);
    // rejilla técnica
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = Math.floor(v.x0 / 80) * 80; x < v.x1; x += 80) { ctx.moveTo(x, v.y0); ctx.lineTo(x, v.y1); }
    for (let y = Math.floor(v.y0 / 80) * 80; y < v.y1; y += 80) { ctx.moveTo(v.x0, y); ctx.lineTo(v.x1, y); }
    ctx.stroke();
    // líneas centrales
    ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.setLineDash([22, 18]); ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const x = i * C;
      if (x > v.x0 - 10 && x < v.x1 + 10) { ctx.moveTo(x, Math.max(v.y0, -R / 2)); ctx.lineTo(x, Math.min(v.y1, this.W + R / 2)); }
      const y = i * C;
      if (y > v.y0 - 10 && y < v.y1 + 10) { ctx.moveTo(Math.max(v.x0, -R / 2), y); ctx.lineTo(Math.min(v.x1, this.W + R / 2), y); }
    }
    ctx.stroke(); ctx.setLineDash([]);
    // manzanas
    const i0 = clamp(Math.floor(v.x0 / C) - 1, 0, N - 1), i1 = clamp(Math.floor(v.x1 / C) + 1, 0, N - 1);
    const j0 = clamp(Math.floor(v.y0 / C) - 1, 0, N - 1), j1 = clamp(Math.floor(v.y1 / C) + 1, 0, N - 1);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const b = this.blocks[i][j];
      ctx.fillStyle = b.type === 'parque' ? COL.park : b.type === 'plaza' ? COL.plaza : COL.walk;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(107,183,255,0.28)'; ctx.lineWidth = 1.5; ctx.strokeRect(b.x, b.y, b.w, b.h);
      if (b.type === 'parque') {
        ctx.strokeStyle = COL.parkEdge; ctx.lineWidth = 1.5;
        for (const t of b.trees) { ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(t.x, t.y, 1.5, 0, TAU); ctx.stroke(); }
      } else if (b.type === 'plaza') {
        ctx.strokeStyle = 'rgba(107,183,255,0.4)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 70, 0, TAU); ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 36, 0, TAU); ctx.stroke();
        ctx.fillStyle = COL.text; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText('PLAZA MAYOR', b.x + b.w / 2, b.y + b.h / 2 + 4);
      } else if (b.type === 'comisaria') {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]);
        ctx.strokeRect(b.x + 14, b.y + b.h * 0.68 + 18, b.w - 28, b.h * 0.32 - 32); ctx.setLineDash([]);
      }
      for (const q of b.bld) {
        ctx.fillStyle = b.type === 'comisaria' ? COL.comis : COL.bld; ctx.fillRect(q.x, q.y, q.w, q.h);
        ctx.fillStyle = this.hatch; ctx.fillRect(q.x, q.y, q.w, q.h);
        ctx.strokeStyle = COL.bldEdge; ctx.lineWidth = 2; ctx.strokeRect(q.x, q.y, q.w, q.h);
        ctx.strokeStyle = 'rgba(107,183,255,0.25)'; ctx.lineWidth = 1; ctx.strokeRect(q.x + 8, q.y + 8, q.w - 16, q.h - 16);
        if (q.label) { ctx.fillStyle = '#fff'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(q.label, q.x + q.w / 2, q.y + q.h / 2 + 5); }
      }
    }
    ctx.textAlign = 'left';
  },
};
