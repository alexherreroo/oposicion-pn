'use strict';
/* Bucle principal, avisos de Central, HUD y menús */
const $ = (id) => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini.getContext('2d');
let VW = 0, VH = 0, DPR = 1;

const G = {
  mode: 'menu', t: 0, shift: 0, p: null, car: null, peds: [], traffic: [], call: null, nextCall: 5,
  cam: { x: 0, y: 0, z: 1 }, qCd: 0, tackleCd: 0, hudT: 0, started: false,
  addRep(c, m) {
    Save.data.repC = clamp(Save.data.repC + c, 0, 100);
    Save.data.repM = clamp(Save.data.repM + m, 0, 100);
  },
  msg(text, cls) {
    const d = document.createElement('div'); d.className = 'msg ' + (cls || ''); d.textContent = text;
    $('ticker').appendChild(d);
    while ($('ticker').children.length > 4) $('ticker').firstChild.remove();
    setTimeout(() => d.remove(), 5500);
  },
  endCall(call, s, res) {
    call.state = 'resuelto';
    for (const n of call.npcs) {
      n.s = null;
      if (s.status === 'herido') { n.state = 'down'; n.ttl = 8; }
      else if (s.status === 'detenido') n.remove = true;
      else { n.state = 'wander'; n.role = 'civil'; n.t = 0; }
    }
    if (call.car) call.car.remove = true;
    if (s.status === 'detenido') G.msg('El detenido es trasladado a dependencias.', 'ok');
    this.call = null; this.nextCall = rnd(8, 14);
    if (res === 'herido') G.p.hp = 50;
  },
};
window.G = G;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
}
addEventListener('resize', resize);

/* ---------- Partida ---------- */
function goFull() { try { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f && !document.fullscreenElement) { const r = f.call(el); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* no disponible */ } }

function newGame() {
  Sfx.init(); goFull();
  const sp = World.spawn;
  G.car = makePatrolCar(sp.x, sp.y);
  G.p = { x: sp.x + 40, y: sp.y - 8, a: 0, hp: 100, stam: 5, inCar: false, r: 8 };
  G.peds = []; G.traffic = []; G.call = null; G.nextCall = 4; G.shift = 0; G.t = 0;
  for (let i = 0; i < 130; i++) { const pt = World.sidewalkPoint(G.p, 0, 99999); G.peds.push(makePed(pt.x, pt.y)); }
  for (let i = 0; i < 42; i++) G.traffic.push(makeTraffic());
  G.cam.x = G.p.x; G.cam.y = G.p.y; G.cam.z = 1.2;
  G.mode = 'play'; G.started = true;
  $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
  G.msg('Turno iniciado. Sube al vehículo (E) y espera avisos de Central.', 'ok');
}

const rankPerk = () => Save.rankIndex();

/* ---------- Avisos ---------- */
const TEXTOS = {
  identidad: ['Ciudadano alerta de un varón merodeando entre vehículos aparcados.', 'Vecinos informan de una persona que intenta abrir portales.', 'Un comerciante avisa de un individuo que lleva rato observando su local.'],
  altercado: ['Varios testigos llaman al 091: dos personas se agreden en plena vía pública.', 'Riña en la puerta de un local de ocio. Hay gritos y empujones.'],
  persecucion: ['Un sujeto acaba de sustraer un bolso y huye a la carrera.', 'Robo con fuerza en un comercio: el autor sale corriendo.'],
  vehiculo: ['Vehículo sospechoso implicado en un robo con fuerza. Se salta los controles.'],
};
const TITULOS = { identidad: 'Persona sospechosa', altercado: 'Riña en la vía pública', persecucion: 'Hurto en curso', vehiculo: 'Vehículo huido' };

function spawnCall() {
  const r = Math.random();
  const type = r < 0.38 ? 'identidad' : r < 0.68 ? 'altercado' : 'persecucion';
  const veh = type === 'persecucion' && chance(0.4);
  const call = { type, state: 'asignado', age: 0, ttl: 180, npcs: [], car: null, s: null, tail: 0, fled: false, struggle: false, x: 0, y: 0 };
  call.s = makeSuspect(type);
  call.title = TITULOS[veh ? 'vehiculo' : type];
  call.text = pick(TEXTOS[veh ? 'vehiculo' : type]);
  if (veh) {
    let car = null;
    for (let n = 0; n < 40; n++) { car = makeTraffic(); if (dist(car, G.p) > 500 && dist(car, G.p) < 1500) break; }
    car.vmax = 125; call.car = car; G.traffic.push(car); call.x = car.x; call.y = car.y;
  } else {
    const pt = World.sidewalkPoint(G.p, 500, 1500);
    call.x = pt.x; call.y = pt.y;
    const a = makePed(pt.x, pt.y, 'sospechoso'); a.s = call.s; a.keep = true; a.state = type === 'altercado' ? 'fight' : 'stand';
    call.npcs.push(a); G.peds.push(a);
    if (type === 'altercado') { const b = makePed(pt.x + 14, pt.y + 4, 'sospechoso'); b.s = call.s; b.keep = true; b.state = 'fight'; call.npcs.push(b); G.peds.push(b); }
  }
  G.call = call; Sfx.radio();
  G.msg(`CENTRAL: ${call.title}. ${call.text}`, 'radio');
}

function expireCall(why) {
  const c = G.call; if (!c) return;
  G.addRep(0, -4); G.msg(why, 'bad'); Sfx.bad();
  for (const n of c.npcs) { n.s = null; n.role = 'civil'; n.state = 'wander'; n.keep = false; n.t = 0; }
  if (c.car) { c.car.fleeing = false; c.car.stopped = false; c.car.vmax = rnd(95, 150); }
  G.call = null; G.nextCall = rnd(8, 14);
}

function triggerFlee(c) {
  c.fled = true;
  if (c.car) { c.car.fleeing = true; c.car.vmax = 235 + rankPerk() * 0; c.ttl = Math.max(c.ttl, 110); G.msg('¡El vehículo acelera y huye! Activa la sirena (F) y mantente cerca.', 'bad'); }
  else { const n = c.npcs[0]; n.state = 'flee'; n.stam = rnd(11, 17); c.ttl = Math.max(c.ttl, 100); G.msg('¡El sospechoso echa a correr! Persíguele y pulsa E para placarle (Q: voz de alto).', 'bad'); }
}

function stopCar(c) {
  const car = c.car; car.stopped = true;
  const d = DIRS[(car.dir + 1) % 4];
  const n = makePed(car.x + d[0] * 26, car.y + d[1] * 26, 'sospechoso');
  n.s = c.s; n.keep = true; n.state = 'surrender';
  if (chance(0.25)) { n.state = 'flee'; n.stam = rnd(7, 11); G.msg('El conductor baja del vehículo y sale corriendo.', 'bad'); }
  else G.msg('El vehículo se detiene y el conductor baja con las manos visibles. Acércate (E).', 'ok');
  c.npcs = [n]; G.peds.push(n);
}

function updateCall(dt) {
  const c = G.call;
  if (!c) { G.nextCall -= dt; if (G.nextCall <= 0) spawnCall(); return; }
  c.age += dt; c.ttl -= dt;
  if (c.car) { c.x = c.car.x; c.y = c.car.y; } else if (c.npcs[0]) { c.x = c.npcs[0].x; c.y = c.npcs[0].y; }
  if (c.ttl <= 0) { expireCall(c.fled && c.npcs[0] && c.npcs[0].state === 'flee' ? 'El sospechoso ha escapado.' : 'Otra unidad ha cubierto el aviso.'); return; }
  if (c.type === 'persecucion' && !c.fled && (dist(G.p, c) < 330 || c.age > 45)) triggerFlee(c);
  if (c.car && c.car.fleeing && !c.car.stopped) {
    if (G.car.siren && dist(G.car, c.car) < 100) c.tail += dt; else c.tail = Math.max(0, c.tail - dt * 0.5);
    if (c.tail > 4) stopCar(c);
  }
}

/* ---------- Acciones del jugador ---------- */
function enterCar() { G.p.inCar = true; G.p.x = G.car.x; G.p.y = G.car.y; }
function exitCar() {
  const c = G.car, s = Math.sin(c.a), co = Math.cos(c.a);
  for (const side of [1, -1]) {
    const x = c.x - s * 32 * side, y = c.y + co * 32 * side;
    if (!World.blocked(x, y, 9)) { G.p.x = x; G.p.y = y; G.p.inCar = false; return; }
  }
  G.p.x = c.x; G.p.y = c.y; G.p.inCar = false;
}

function interact() {
  const c = G.call;
  if (c && c.state !== 'resuelto' && c.npcs.length) {
    let n = null, bd = 1e9;
    for (const q of c.npcs) { const d = dist(G.p, q); if (d < bd && q.s) { bd = d; n = q; } }
    const reach = G.p.inCar ? 74 : 48;
    if (n && bd < reach && n.state !== 'down') {
      if (n.state === 'flee') {
        if (G.p.inCar) { G.msg('Baja del vehículo (reduce la velocidad y pulsa E) para placarle.', 'warn'); return; }
        if (G.tackleCd > 0) return;
        G.tackleCd = 1.2;
        if (chance(0.78)) { if (G.p.inCar) exitCar(); c.struggle = true; n.state = 'stand'; Enc.start(c, n); }
        else { G.msg('¡Se te escapa de entre las manos!', 'warn'); G.p.stam = Math.max(0, G.p.stam - 1.5); }
        return;
      }
      if (G.p.inCar) { if (Math.abs(G.car.v) > 45) { G.msg('Reduce la velocidad para bajar.', 'warn'); return; } exitCar(); }
      Enc.start(c, n); return;
    }
  }
  if (!G.p.inCar) { if (dist(G.p, G.car) < 58) enterCar(); else G.msg('Acércate al vehículo para subir.', 'warn'); }
  else if (Math.abs(G.car.v) < 45) exitCar();
  else G.msg('Reduce la velocidad para bajar.', 'warn');
}

function shout() {
  const c = G.call;
  if (G.qCd > 0 || !c || !c.npcs[0]) return;
  const n = c.npcs[0]; if (n.state !== 'flee' || dist(n, G.p) > 280) return;
  G.qCd = 4; Sfx.radio();
  if (Math.random() < [0.3, 0.12, 0, 0][n.s.threat]) { n.state = 'surrender'; G.msg('«¡Alto, Policía!»: el sospechoso se detiene y levanta las manos.', 'ok'); }
  else G.msg('«¡Alto, Policía!»: hace caso omiso y sigue corriendo.', 'warn');
}

/* ---------- Actualización ---------- */
function update(dt) {
  G.t += dt; G.shift += dt; G.qCd = Math.max(0, G.qCd - dt); G.tackleCd = Math.max(0, G.tackleCd - dt);
  const p = G.p, car = G.car, ax = Input.axis(), perk = rankPerk();

  if (Input.pressed('f')) { car.siren = !car.siren; Sfx.setSiren(car.siren); G.msg(car.siren ? 'Sirena activada.' : 'Sirena desactivada.'); }
  if (Input.pressed('e')) interact();
  if (Input.pressed('q')) shout();

  if (p.inCar) {
    updatePatrolCar(car, dt, -ax.y, ax.x, Input.down(' '), perk);
    p.x = car.x; p.y = car.y; p.a = car.a;
  } else {
    updatePatrolCar(car, dt, 0, 0, true, perk);
    const mv = Math.hypot(ax.x, ax.y);
    const maxStam = 5 + perk;
    const sprint = (Input.down('shift') || Math.hypot(Input.joy.x, Input.joy.y) > 0.92) && p.stam > 0.1 && mv > 0.1;
    const sp = sprint ? 192 : 125;
    p.stam = clamp(p.stam + (sprint ? -1 : 0.9) * dt, 0, maxStam);
    if (mv > 0.05) { p.a += angDiff(p.a, Math.atan2(ax.y, ax.x)) * Math.min(1, 14 * dt); p.x += ax.x * sp * dt; p.y += ax.y * sp * dt; }
    World.push(p, p.r);
    // el coche es sólido para el agente a pie
    const dcar = dist(p, car);
    if (dcar < 20) { const k = (20 - dcar) / Math.max(dcar, 0.01); p.x += (p.x - car.x) * k; p.y += (p.y - car.y) * k; }
  }

  // tráfico
  for (const c of G.traffic) updateTraffic(c, dt, G);
  G.traffic = G.traffic.filter((c) => !c.remove);
  while (G.traffic.length < 42) { const c = makeTraffic(); if (dist(c, p) > 600) G.traffic.push(c); else break; }
  // choques del coche patrulla con el tráfico
  if (Math.abs(car.v) > 8) for (const c of G.traffic) {
    const d = dist(c, car);
    if (d < 30) {
      const nx = (car.x - c.x) / Math.max(d, 0.01), ny = (car.y - c.y) / Math.max(d, 0.01);
      car.x += nx * (30 - d) * 0.6; car.y += ny * (30 - d) * 0.6;
      const imp = Math.abs(car.v);
      if (car.hitCd <= 0 && imp > 40) {
        car.hitCd = 0.6; car.hp = Math.max(0, car.hp - imp * 0.04); Sfx.hit();
        if (c.fleeing && !c.stopped) {
          if (imp > 170) { G.addRep(-4, -5); G.msg('Maniobra peligrosa: embestida a alta velocidad.', 'bad'); }
          if (G.call && G.call.car === c && !c.stopped && imp > 60) { c.stopT = 1; G.call.tail += 1.5; }
        } else { G.addRep(-2, -1); G.msg('Colisión con un vehículo civil.', 'warn'); c.stopT = 1.5; }
      }
      car.v *= 0.6;
    }
  }
  // peatones
  for (const q of G.peds) {
    if (q.keep || q.state === 'down' || dist(q, p) < 1100) updatePed(q, dt, G);
    // atropello
    if (p.inCar && Math.abs(car.v) > 70 && q.state !== 'down' && dist(q, car) < 20) {
      q.state = 'down'; q.ttl = 8; Sfx.hit();
      G.addRep(-15, -10); G.msg('¡Has atropellado a un peatón!', 'bad');
      if (G.call && G.call.npcs.includes(q)) { for (const n of G.call.npcs) { n.s = null; n.keep = false; } G.msg('Aviso fallido por atropello.', 'bad'); G.call = null; G.nextCall = rnd(8, 14); }
    }
  }
  G.peds = G.peds.filter((q) => !q.remove && !(q.state === 'down' && q.ttl <= 0));
  while (G.peds.length < 130) { const pt = World.sidewalkPoint(p, 700, 99999); G.peds.push(makePed(pt.x, pt.y)); }

  updateCall(dt);

  // vehículo destrozado
  if (car.hp <= 0 && !G.carWreck) { G.carWreck = true; }
  if (car.hp <= 0) { car.hp = 40; G.addRep(0, -6); G.msg('El vehículo queda muy dañado: el parque móvil lo repara (−reputación ante Mandos).', 'bad'); }

  // cámara
  const tz = p.inCar ? 0.95 - clamp(Math.abs(car.v) / 330, 0, 1) * 0.28 : 1.2;
  G.cam.z = lerp(G.cam.z, tz, Math.min(1, 2.5 * dt));
  const lx = p.inCar ? Math.cos(car.a) * car.v * 0.35 : 0, ly = p.inCar ? Math.sin(car.a) * car.v * 0.35 : 0;
  G.cam.x = lerp(G.cam.x, p.x + lx, Math.min(1, 5 * dt)); G.cam.y = lerp(G.cam.y, p.y + ly, Math.min(1, 5 * dt));
  Sfx.tick(G.t);
}

/* ---------- Dibujo ---------- */
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#071727'; ctx.fillRect(0, 0, VW, VH);
  if (!G.started) return;
  const z = G.cam.z, hw = VW / (2 * z), hh = VH / (2 * z);
  const v = { x0: G.cam.x - hw, y0: G.cam.y - hh, x1: G.cam.x + hw, y1: G.cam.y + hh };
  ctx.save();
  ctx.translate(VW / 2, VH / 2); ctx.scale(z, z); ctx.translate(-G.cam.x, -G.cam.y);
  World.draw(ctx, v);
  const vis = (e, m = 60) => e.x > v.x0 - m && e.x < v.x1 + m && e.y > v.y0 - m && e.y < v.y1 + m;
  // marcador del aviso
  const c = G.call;
  if (c && c.state !== 'resuelto') {
    const pr = 0.5 + 0.5 * Math.sin(G.t * 4);
    ctx.strokeStyle = COL.amber; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + 0.4 * pr;
    ctx.beginPath(); ctx.arc(c.x, c.y, 34 + pr * 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  for (const q of G.peds) if (vis(q)) drawPed(ctx, q, G.t, G);
  for (const t of G.traffic) if (vis(t)) {
    drawCar(ctx, t, G.t, false);
    if (t.fleeing) { ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, 28 + Math.sin(G.t * 8) * 3, 0, TAU); ctx.stroke(); }
    else if (c && c.car === t) { ctx.strokeStyle = COL.amber; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, 26, 0, TAU); ctx.stroke(); }
  }
  drawCar(ctx, G.car, G.t, true);
  if (!G.p.inCar) drawOfficer(ctx, G.p);
  ctx.restore();

  // flecha hacia el aviso fuera de pantalla
  if (c && c.state !== 'resuelto') {
    const sx = (c.x - G.cam.x) * z + VW / 2, sy = (c.y - G.cam.y) * z + VH / 2;
    if (sx < 20 || sx > VW - 20 || sy < 20 || sy > VH - 20) {
      const a = Math.atan2(sy - VH / 2, sx - VW / 2), m = 34;
      const k = Math.min((VW / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
      ctx.save(); ctx.translate(VW / 2 + Math.cos(a) * k, VH / 2 + Math.sin(a) * k); ctx.rotate(a);
      ctx.fillStyle = COL.amber; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -12); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }
  // indicador E sobre objetivo cercano
  if (G.mode === 'play') {
    let hint = '';
    if (c && c.npcs.length) { const d = Math.min(...c.npcs.map((q) => dist(q, G.p))); if (d < (G.p.inCar ? 74 : 48)) hint = c.npcs[0].state === 'flee' ? 'E · Placar' : 'E · Intervenir'; }
    if (!hint && !G.p.inCar && dist(G.p, G.car) < 58) hint = 'E · Subir al vehículo';
    $('hint').textContent = hint; $('hint').style.opacity = hint ? 1 : 0;
  }
  drawMini();
}

function drawMini() {
  const k = World.miniK, off = World.miniOff;
  mctx.clearRect(0, 0, 200, 200); mctx.drawImage(World.mini, 0, 0);
  const X = (x) => (x + off) * k, Y = (y) => (y + off) * k;
  const c = G.call;
  if (c && c.state !== 'resuelto' && Math.floor(G.t * 3) % 2 === 0) { mctx.fillStyle = COL.amber; mctx.beginPath(); mctx.arc(X(c.x), Y(c.y), 5, 0, TAU); mctx.fill(); }
  mctx.fillStyle = '#4da3ff'; mctx.fillRect(X(G.car.x) - 2, Y(G.car.y) - 2, 4, 4);
  mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.arc(X(G.p.x), Y(G.p.y), 3, 0, TAU); mctx.fill();
  const hw = VW / (2 * G.cam.z) * k, hh = VH / (2 * G.cam.z) * k;
  mctx.strokeStyle = 'rgba(255,255,255,0.45)'; mctx.lineWidth = 1; mctx.strokeRect(X(G.cam.x) - hw, Y(G.cam.y) - hh, hw * 2, hh * 2);
}

/* ---------- HUD ---------- */
function updateHud() {
  const d = Save.data, r = Save.rankIndex(), next = RANGOS[r + 1];
  $('h-hp').style.width = clamp(G.p.hp, 0, 100) + '%';
  $('h-car').style.width = clamp(G.car.hp, 0, 100) + '%';
  $('h-stam').style.width = clamp(G.p.stam / (5 + r) * 100, 0, 100) + '%';
  $('h-repc').style.width = d.repC + '%'; $('h-repm').style.width = d.repM + '%';
  $('h-repc-n').textContent = Math.round(d.repC); $('h-repm-n').textContent = Math.round(d.repM);
  $('h-rank').textContent = RANGOS[r][0];
  $('h-xp').textContent = next ? `${d.xp} / ${next[1]} XP` : `${d.xp} XP`;
  const s = Math.floor(G.shift), mm = String(Math.floor(s / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  $('h-time').textContent = `Turno ${mm}:${ss}`;
  $('h-speed').textContent = G.p.inCar ? Math.round(Math.abs(G.car.v) * 0.36) + ' km/h' : 'A pie';
  const c = G.call, box = $('call');
  if (c) {
    box.classList.remove('hidden');
    const t = Math.max(0, Math.ceil(c.ttl)), m = Math.round(dist(G.p, c) * 0.25);
    $('call-t').textContent = c.title; $('call-d').textContent = c.text;
    $('call-m').textContent = `${m} m · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  } else { box.classList.remove('hidden'); $('call-t').textContent = 'Sin avisos'; $('call-d').textContent = 'Patrulla libre. Central te asignará un servicio en breve.'; $('call-m').textContent = ''; }
  $('siren-ind').className = G.car.siren ? 'on' : '';
  $('touch').classList.toggle('car', G.p.inCar);
  const fl = c && c.npcs[0] && c.npcs[0].state === 'flee' && dist(c.npcs[0], G.p) < 280;
  $('t-q').classList.toggle('hidden', !fl);
}

/* ---------- Menús ---------- */
function showPause(v) {
  $('pause').classList.toggle('hidden', !v);
  G.mode = v ? 'pause' : 'play';
  if (v) { Save.save(); $('p-sound').textContent = 'Sonido: ' + (Sfx.on ? 'sí' : 'no'); }
}
function endShift() {
  const st = Save.data.stats, r = Save.rankIndex();
  Save.save(); showPause(false); G.mode = 'report';
  Sfx.setSiren(false); G.car.siren = false;
  $('rep-rating').textContent = '✔'; $('rep-rating').className = 'rate rA';
  $('rep-sub').textContent = `Fin de turno · ${RANGOS[r][0]}`;
  $('rep-lines').innerHTML = [
    `<b>Avisos atendidos:</b> ${st.avisos}`, `<b>Detenciones:</b> ${st.detenciones}`, `<b>Identificaciones:</b> ${st.identificaciones}`,
    `<b>Persecuciones:</b> ${st.persecuciones}`, `<b>Usos de fuerza desproporcionados:</b> ${st.excesos}`,
    `<b>Reputación:</b> Ciudadanía ${Math.round(Save.data.repC)} · Mandos ${Math.round(Save.data.repM)}`, `<b>XP total:</b> ${Save.data.xp}`,
  ].map((l) => `<div>${l}</div>`).join('');
  $('report').classList.remove('hidden');
  G.backToMenu = true;
}
function toMenu() {
  G.mode = 'menu'; G.started = false; G.backToMenu = false;
  $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); $('pause').classList.add('hidden');
  Sfx.setSiren(false); refreshMenu();
}
function refreshMenu() {
  const d = Save.data, r = Save.rankIndex();
  $('m-save').textContent = `${RANGOS[r][0]} · ${d.xp} XP · Ciudadanía ${Math.round(d.repC)} · Mandos ${Math.round(d.repM)}`;
}

function bindUi() {
  $('btn-z').onclick = () => newGame();
  let armed = 0;
  $('btn-reset').onclick = () => {
    if (!armed) { armed = setTimeout(() => { armed = 0; $('btn-reset').textContent = 'Borrar carrera'; }, 4000); $('btn-reset').textContent = 'Pulsa otra vez para confirmar'; return; }
    clearTimeout(armed); armed = 0; $('btn-reset').textContent = 'Borrar carrera'; Save.reset(); refreshMenu();
  };
  $('p-resume').onclick = () => showPause(false);
  $('p-end').onclick = endShift;
  $('p-full').onclick = goFull;
  $('p-sound').onclick = () => { Sfx.on = !Sfx.on; if (!Sfx.on) Sfx.setSiren(false); else if (G.car && G.car.siren) Sfx.setSiren(true); $('p-sound').textContent = 'Sonido: ' + (Sfx.on ? 'sí' : 'no'); };
  $('p-menu').onclick = () => { Save.save(); toMenu(); };
  $('rep-ok').onclick = () => { $('report').classList.add('hidden'); if (G.backToMenu) toMenu(); else G.mode = 'play'; };
  $('btn-help').onclick = () => $('help').classList.toggle('hidden');
  $('help-close').onclick = () => $('help').classList.add('hidden');
  if (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0) $('touch').classList.remove('hidden');
}

/* ---------- Bucle ---------- */
let last = 0, hudAcc = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
  if ((Input.pressed('escape') || Input.pressed('p')) && (G.mode === 'play' || G.mode === 'pause')) showPause(G.mode === 'play');
  if (G.mode === 'play') update(dt);
  render();
  hudAcc += dt;
  if (G.started && hudAcc > 0.1) { hudAcc = 0; updateHud(); }
  Input.endFrame();
  requestAnimationFrame(frame);
}

window.addEventListener('load', () => {
  Save.load(); Input.init(); bindUi(); resize();
  World.build(20251130);
  refreshMenu();
  requestAnimationFrame(frame);
});
