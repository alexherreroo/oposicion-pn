'use strict';
/* Ciudad procedural: cuadrícula de calles, manzanas y edificios */
const COL = {
  road: '#0b2036', walk: '#0f2c49', line: '#3a6b9c', grid: 'rgba(120,180,255,0.06)',
  bld: '#143a62', bldEdge: '#6bb7ff', park: '#0d3a3d', parkEdge: '#46d3a6',
  plaza: '#14395a', comis: '#1b46a0', text: '#cfe6ff', amber: '#ffb020', red: '#ff4d5e', blue: '#3d8bff',
};

const World = {
  N: 14, C: 360, R: 96, SW: 14,
  blocks: [], hatch: null, mini: null,
  get W() { return this.N * this.C; },
  spawn: { x: 0, y: 0 },

  build(seed) {
    const rand = mulberry32(seed);
    const { N, C, R, SW } = this;
    this.blocks = [];
    for (let i = 0; i < N; i++) {
      this.blocks[i] = [];
      for (let j = 0; j < N; j++) {
        const x = i * C + R / 2, y = j * C + R / 2, w = C - R, h = C - R;
        let type = 'edificio';
        if (i === 3 && j === 3) type = 'comisaria';
        else if (i === 7 && j === 7) type = 'plaza';
        else if (rand() < 0.09) type = 'parque';
        const b = { i, j, x, y, w, h, type, bld: [], trees: [] };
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
      c.fillStyle = b.type === 'parque' ? '#0f4a45' : b.type === 'comisaria' ? '#2d63d6' : b.type === 'plaza' ? '#1b4a73' : '#1a4a7a';
      c.fillRect((b.x + off) * k, (b.y + off) * k, b.w * k, b.h * k);
    }
    this.mini = m; this.miniK = k; this.miniOff = off;
  },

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
