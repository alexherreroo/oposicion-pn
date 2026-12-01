'use strict';
/* Vehículos, tráfico y peatones */
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // este, sur, oeste, norte
const CAR_COLORS = ['#c8d6e5', '#8395a7', '#576574', '#ff9f43', '#ee5253', '#54a0ff', '#1dd1a1'];
const laneOff = (dir) => { const o = World.R / 4; return [[0, o], [-o, 0], [0, -o], [o, 0]][dir]; };

/* ---------- Vehículo del jugador ---------- */
function makePatrolCar(x, y) {
  return { kind: 'patrol', x, y, a: Math.PI / 2, v: 0, hp: 100, siren: false, w: 38, h: 20, sx: 0, sy: 0, hitCd: 0 };
}

function updatePatrolCar(c, dt, throttle, steer, brake, perk) {
  const vmax = 330 + perk * 12;
  if (throttle > 0.05) c.v += throttle * (250 + perk * 8) * dt;
  else if (throttle < -0.05) { c.v -= (c.v > 0 ? 430 : 200) * dt * -throttle; }
  else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 140 * dt);
  if (brake) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 520 * dt);
  c.v = clamp(c.v, -110, vmax);
  c.st = (c.st || 0) + (steer - (c.st || 0)) * Math.min(1, 9 * dt);
  const turn = c.st * (2.7 - 1.5 * clamp(Math.abs(c.v) / 330, 0, 1)) * clamp(Math.abs(c.v) / 80, 0, 1) * (c.v >= 0 ? 1 : -1);
  c.a += turn * dt;
  c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt;
  c.hitCd = Math.max(0, c.hitCd - dt);
  // colisión con edificios (dos círculos)
  let hit = false;
  for (const off of [-12, 12]) {
    const p = { x: c.x + Math.cos(c.a) * off, y: c.y + Math.sin(c.a) * off };
    const px = p.x, py = p.y;
    if (World.push(p, 11)) { c.x += p.x - px; c.y += p.y - py; hit = true; }
  }
  if (hit) {
    const imp = Math.abs(c.v);
    if (imp > 60 && c.hitCd <= 0) { c.hp = Math.max(0, c.hp - imp * 0.045); c.hitCd = 0.5; Sfx.hit(); if (typeof camShake === 'function') camShake(Math.min(1, imp / 180)); }
    c.v *= -0.25;
  }
}

/* ---------- Tráfico civil (y vehículos de fuga) ---------- */
function makeTraffic(opts = {}) {
  const { N, C } = World;
  let gi, gj, dir;
  for (let n = 0; n < 50; n++) {
    gi = rndInt(0, N); gj = rndInt(0, N); dir = rndInt(0, 3);
    const pi = gi - DIRS[dir][0], pj = gj - DIRS[dir][1];
    if (pi >= 0 && pj >= 0 && pi <= N && pj <= N) break;
  }
  const f = opts.f !== undefined ? opts.f : Math.random();
  const lo = laneOff(dir);
  const pi = gi - DIRS[dir][0], pj = gj - DIRS[dir][1];
  return {
    kind: 'traffic', x: lerp(pi * C, gi * C, f) + lo[0], y: lerp(pj * C, gj * C, f) + lo[1],
    dir, gi, gj, a: dir * Math.PI / 2, v: 0, vmax: opts.vmax || rnd(95, 150), color: pick(CAR_COLORS),
    w: 36, h: 18, sx: 0, sy: 0, stopT: 0, fleeing: false, stopped: false,
  };
}

function updateTraffic(c, dt, G) {
  if (c.static) { c.sx = c.sy = 0; return; }
  c.sx *= Math.exp(-7 * dt); c.sy *= Math.exp(-7 * dt);
  c.stopT = Math.max(0, c.stopT - dt);
  let tv = c.stopped || c.stopT > 0 ? 0 : c.vmax;
  if (tv > 0) {
    const d = DIRS[c.dir], ax = c.x + d[0] * 52, ay = c.y + d[1] * 52;
    const obs = [G.car];
    if (!G.p.inCar) obs.push(G.p);
    for (const o of obs) if (Math.hypot(o.x - ax, o.y - ay) < 30) tv = 0;
    if (tv > 0) for (const o of G.traffic) if (o !== c && Math.hypot(o.x - ax, o.y - ay) < 26) { tv = 0; break; }
    if (tv > 0 && !c.fleeing && G.car.siren && dist(c, G.car) < 280) tv *= 0.35;
  }
  c.v += clamp(tv - c.v, -320 * dt, 130 * dt);
  const d = DIRS[c.dir];
  c.x += d[0] * c.v * dt; c.y += d[1] * c.v * dt;
  const { N, C } = World;
  const along = (c.x - c.gi * C) * d[0] + (c.y - c.gj * C) * d[1];
  if (along >= 0) {
    const opts = [];
    for (const k of [0, 0, 0, 1, 3]) {
      const nd = (c.dir + k) % 4, ni = c.gi + DIRS[nd][0], nj = c.gj + DIRS[nd][1];
      if (ni >= 0 && nj >= 0 && ni <= N && nj <= N) opts.push(nd);
    }
    const nd = opts.length ? pick(opts) : (c.dir + 2) % 4;
    const ox = c.x, oy = c.y, lo = laneOff(nd), nvx = DIRS[nd][0], nvy = DIRS[nd][1];
    c.x = c.gi * C + lo[0] + nvx * along; c.y = c.gj * C + lo[1] + nvy * along;
    c.sx += ox - c.x; c.sy += oy - c.y;
    c.dir = nd; c.gi += nvx; c.gj += nvy;
  }
  c.a += angDiff(c.a, c.dir * Math.PI / 2) * Math.min(1, 9 * dt);
}

/* ---------- Peatones y sospechosos ---------- */
const PED_COLORS = ['#dfe9f3', '#cdd9e6', '#bfd0e3', '#e6dfd0'];
function makePed(x, y, role = 'civil') {
  return { kind: 'ped', role, x, y, a: rnd(0, TAU), v: rnd(20, 45), t: rnd(1, 4), state: 'wander', r: 6, color: pick(PED_COLORS), steerT: 0, stam: 0, ttl: 0, s: null };
}

function updatePed(p, dt, G) {
  if (p.state === 'down') { p.ttl -= dt; return; }
  if (p.state === 'wander') {
    p.t -= dt;
    if (p.t <= 0) { p.a = rnd(0, TAU); p.v = chance(0.25) ? 0 : rnd(20, 45); p.t = rnd(1, 4); }
  } else if (p.state === 'stand' || p.state === 'surrender') {
    p.v = 0;
  } else if (p.state === 'fight') {
    p.v = 0; p.jx = rnd(-1.4, 1.4); p.jy = rnd(-1.4, 1.4);
  } else if (p.state === 'flee') {
    p.stam -= dt;
    p.steerT -= dt;
    if (p.steerT <= 0) {
      p.steerT = 0.3;
      let best = -1e9, bestA = p.a;
      for (let k = 0; k < 12; k++) {
        const ang = k * TAU / 12 + rnd(-0.15, 0.15), tx = p.x + Math.cos(ang) * 46, ty = p.y + Math.sin(ang) * 46;
        if (World.blocked(tx, ty, 9)) continue;
        const sc = Math.hypot(tx - G.p.x, ty - G.p.y) + Math.cos(angDiff(p.a, ang)) * 26 + rnd(0, 14);
        if (sc > best) { best = sc; bestA = ang; }
      }
      p.a = bestA;
    }
    p.v = p.stam > 0 ? 168 : 105;
  }
  p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt;
  if (p.state === 'fight') { p.x += p.jx * 0.3; p.y += p.jy * 0.3; }
  if (World.push(p, p.r) && p.state === 'wander') p.a += Math.PI + rnd(-1, 1);
}

/* ---------- Dibujo ---------- */
function drawCar(ctx, c, t, police) {
  ctx.save();
  ctx.translate(c.x + (c.sx || 0), c.y + (c.sy || 0)); ctx.rotate(c.a);
  const w = c.w, h = c.h;
  if (police && c.siren) {
    const ph = Math.floor(t * 6) % 2;
    ctx.fillStyle = ph ? 'rgba(255,60,80,0.16)' : 'rgba(60,130,255,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, TAU); ctx.fill();
  }
  // haz de luz delantero (indica hacia dónde mira el coche)
  if (c.v > 5 || police) {
    const g = ctx.createLinearGradient(w / 2, 0, w / 2 + 46, 0);
    g.addColorStop(0, 'rgba(255,244,170,0.28)'); g.addColorStop(1, 'rgba(255,244,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w / 2, -h / 2 + 1); ctx.lineTo(w / 2 + 46, -h / 2 - 12); ctx.lineTo(w / 2 + 46, h / 2 + 12); ctx.lineTo(w / 2, h / 2 - 1); ctx.closePath(); ctx.fill();
  }
  const body = police ? '#f3f7ff' : c.color;
  ctx.fillStyle = body; ctx.fillRect(-w / 2, -h / 2, w, h);
  // capó delantero y maletero trasero con distinto tono
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(w * 0.3, -h / 2, w * 0.2, h);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-w / 2, -h / 2, w * 0.16, h);
  if (police) { ctx.fillStyle = '#1d4fd8'; ctx.fillRect(-w * 0.34, -3, w * 0.64, 6); }
  // parabrisas (grande, delante) y luneta (pequeña, detrás)
  ctx.fillStyle = 'rgba(8,24,44,0.85)';
  ctx.beginPath(); ctx.moveTo(w * 0.1, -h / 2 + 2); ctx.lineTo(w * 0.28, -h / 2 + 4); ctx.lineTo(w * 0.28, h / 2 - 4); ctx.lineTo(w * 0.1, h / 2 - 2); ctx.closePath(); ctx.fill();
  ctx.fillRect(-w * 0.28, -h / 2 + 3, w * 0.1, h - 6);
  ctx.strokeStyle = '#06182b'; ctx.lineWidth = 1.5; ctx.strokeRect(-w / 2, -h / 2, w, h);
  // faros delanteros (amarillo) y pilotos traseros (rojo)
  ctx.fillStyle = '#fff3a0'; ctx.fillRect(w / 2 - 4, -h / 2 + 1.5, 4, 4.5); ctx.fillRect(w / 2 - 4, h / 2 - 6, 4, 4.5);
  ctx.fillStyle = '#ff2e44'; ctx.fillRect(-w / 2, -h / 2 + 1.5, 3, 4.5); ctx.fillRect(-w / 2, h / 2 - 6, 3, 4.5);
  if (police) {
    const ph = c.siren ? Math.floor(t * 8) % 2 : -1;
    ctx.fillStyle = ph === 0 ? '#ff3d55' : '#5a2b33'; ctx.fillRect(-4, -h / 2 + 2, 6, 6);
    ctx.fillStyle = ph === 1 ? '#3d8bff' : '#233a66'; ctx.fillRect(-4, h / 2 - 8, 6, 6);
  }
  ctx.restore();
}

function drawPed(ctx, p, t, G) {
  ctx.save();
  if (p.state === 'down') {
    ctx.translate(p.x, p.y); ctx.rotate(p.a);
    ctx.fillStyle = '#7e8da0'; ctx.fillRect(-9, -4, 18, 8); ctx.restore(); return;
  }
  const isTarget = G.calls.some((c) => c.npcs.includes(p));
  ctx.translate(p.x, p.y);
  if (isTarget) {
    ctx.strokeStyle = p.state === 'flee' ? COL.red : COL.amber; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13 + Math.sin(t * 6) * 2, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = isTarget ? '#ffd9a0' : p.color; ctx.strokeStyle = '#06182b'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, p.r, 0, TAU); ctx.fill(); ctx.stroke();
  if (p.state === 'surrender') { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-6, -14); ctx.moveTo(6, -8); ctx.lineTo(6, -14); ctx.stroke(); }
  ctx.restore();
}

function drawOfficer(ctx, p) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
  ctx.fillStyle = '#1d4fd8'; ctx.strokeStyle = '#e8f3ff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8f3ff'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -4.5); ctx.lineTo(7, 4.5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
