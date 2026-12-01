'use strict';
/* Bucle principal, avisos de Central, HUD y menús */
const $ = (id) => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const mini = $('mini'), mctx = mini.getContext('2d');
let VW = 0, VH = 0, DPR = 1;

const G = {
  mode: 'menu', scene: 'patrol', pauseFrom: 'play', t: 0, shift: 0, p: null, car: null, peds: [], traffic: [], calls: [], sel: null, callSeq: 0, nextCall: 5,
  cam: { x: 0, y: 0, z: 1 }, qCd: 0, tackleCd: 0, hudT: 0, started: false,
  addRep(c, m) {
    Save.data.repC = clamp(Save.data.repC + c, 0, 100);
    Save.data.repM = clamp(Save.data.repM + m, 0, 100);
  },
  clearMsgs() { $('ticker').innerHTML = ''; },
  msg(text, cls) {
    const d = document.createElement('div'); d.className = 'msg ' + (cls || ''); d.textContent = text;
    $('ticker').appendChild(d);
    const max = matchMedia('(max-height:520px)').matches ? 2 : 4;
    while ($('ticker').children.length > max) $('ticker').firstChild.remove();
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
    this.calls = this.calls.filter((x) => x !== call);
    this.nextCall = Math.min(this.nextCall, rnd(6, 12));
    if (this.story) { this.story.done++; this.story.sum += this.lastScore || 0; storyCheck(); }
    if (res === 'herido') G.p.hp = 50;
  },
};
window.G = G;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  if (typeof R3D !== 'undefined') R3D.resize();
}
addEventListener('resize', resize);

/* ---------- Partida ---------- */
const isTouch = () => matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
function setTouch(mode) {
  const t = $('touch'); t.classList.remove('uipm', 'geom', 'car');
  if (mode === null || !isTouch()) { t.classList.add('hidden'); return; }
  t.classList.remove('hidden'); if (mode === 'uip') t.classList.add('uipm'); if (mode === 'geo') t.classList.add('geom');
}

function goFull() { try { const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen; if (f && !document.fullscreenElement) { const r = f.call(el); if (r && r.catch) r.catch(() => {}); } } catch (e) { /* no disponible */ } }

function newGame(opts = {}) {
  G.clearMsgs(); G.placeSeen = {}; G.curBlock = null;
  G.story = opts.story ? { need: opts.need || 3, done: 0, failed: 0, sum: 0 } : null; G.onClose = null;
  Sfx.init(); goFull(); G.scene = 'patrol'; $('uip').classList.add('hidden'); setTouch('patrol');
  const sp = World.spawn;
  G.car = makePatrolCar(sp.x, sp.y);
  G.p = { x: sp.x + 40, y: sp.y - 8, a: 0, hp: 100, stam: 5, inCar: false, r: 8 };
  G.peds = []; G.traffic = []; G.calls = []; G.sel = null; G.callSeq = 0; G.nextCall = 3; G.shift = 0; G.t = 0;
  for (let i = 0; i < 130; i++) G.peds.push(makeNavPed());
  for (let i = 0; i < 42; i++) G.traffic.push(makeTraffic());
  G.cam.x = G.p.x; G.cam.y = G.p.y; G.cam.z = 1.2;
  if (R3D.on) { R3D.reset(); R3D.yaw = -Math.PI / 2; }
  G.mode = 'play'; G.started = true; G.backToMenu = false;
  $('menu').classList.add('hidden'); $('story').classList.add('hidden'); $('hud').classList.remove('hidden');
  G.msg('Turno iniciado. Sube al vehículo (E) y espera avisos de Central.', 'ok');
  Tips.show('inicio', 'toca un aviso de la lista para fijarlo: verás su baliza y una flecha en el suelo que te guía hasta él.');
}

const rankPerk = () => Save.rankIndex();

/* ---------- Avisos ---------- */
const TEXTOS = {
  identidad: ['Ciudadano alerta de un varón merodeando entre vehículos aparcados.', 'Vecinos informan de una persona que intenta abrir portales.', 'Un comerciante avisa de un individuo que lleva rato observando su local.'],
  altercado: ['Varios testigos llaman al 091: dos personas se agreden en plena vía pública.', 'Riña en la puerta de un local de ocio. Hay gritos y empujones.'],
  persecucion: ['Un sujeto acaba de sustraer un bolso y huye a la carrera.', 'Robo con fuerza en un comercio: el autor sale corriendo.', 'Atraco a un estanco: el autor, armado con un cuchillo, huye a pie.'],
  vehiculo: ['Vehículo sospechoso implicado en un robo con fuerza. Se salta los controles.'],
};
const TITULOS = { identidad: 'Persona sospechosa', altercado: 'Riña en la vía pública', persecucion: 'Hurto en curso', vehiculo: 'Vehículo huido' };

const PRIO = { alta: { ttl: 115, rep: [-4, -8], txt: 'URGENTE' }, media: { ttl: 150, rep: [-2, -5], txt: 'MEDIA' }, baja: { ttl: 220, rep: [-1, -2], txt: 'BAJA' } };

const CASE_W = { identidad: 0.16, altercado: 0.14, persecucion: 0.14, accidente: 0.12, domestica: 0.08, ruidos: 0.1, perdido: 0.08, alarma: 0.1, ebrio: 0.08 };
function spawnCall() {
  let type = 'identidad';
  for (let t = 0; t < 6; t++) {
    let r = Math.random() * 1.0; type = 'identidad';
    for (const k in CASE_W) { r -= CASE_W[k]; if (r <= 0) { type = k; break; } }
    if (!G.calls.some((c) => c.type === type) || t === 5) break;
  }
  const isCase = !!CASES[type];
  const veh = type === 'persecucion' && chance(0.4);
  const prio = isCase ? CASES[type].prio : type === 'altercado' ? 'alta' : type === 'persecucion' ? 'media' : 'baja';
  const call = { id: ++G.callSeq, type, prio, state: 'asignado', age: 0, ttl: PRIO[prio].ttl, npcs: [], car: null, s: null, tail: 0, fled: false, struggle: false, x: 0, y: 0, escT: 0, case: isCase ? type : null };
  if (!isCase) call.s = makeSuspect(type);
  call.title = isCase ? CASES[type].title : TITULOS[veh ? 'vehiculo' : type];
  call.text = isCase ? CASES[type].text : pick(TEXTOS[veh ? 'vehiculo' : type]);
  if (call.s && /cuchillo/.test(call.text)) { call.s.threat = Math.max(call.s.threat, 2); if (call.s.threat >= 3) call.s.armed = true; }
  const apart = (p) => G.calls.every((o) => dist(o, p) > 380);
  if (veh) {
    let car = null;
    for (let n = 0; n < 60; n++) { car = makeTraffic(); if (dist(car, G.p) > 500 && dist(car, G.p) < 1600 && apart(car)) break; }
    car.vmax = 125; call.car = car; G.traffic.push(car); call.x = car.x; call.y = car.y;
  } else {
    let pt = null;
    for (let n = 0; n < 30; n++) { pt = World.sidewalkPoint(G.p, 500, 1600); if (apart(pt)) break; }
    const PL = { alarma: ['supermercado', 'gasolinera'], perdido: ['iglesia', 'colegio', 'mercado'], ebrio: ['estacion', 'estadio', 'mercado'], ruidos: ['polideportivo', 'colegio'], accidente: ['gasolinera', 'obras', 'supermercado'], identidad: ['estacion', 'mercado', 'supermercado'] };
    if (PL[type] && chance(0.7)) { const bl = World.placeBlocks(PL[type]); if (bl.length) { const pb = pick(bl); if (G.calls.every((o) => dist(o, World.frontPoint(pb)) > 300)) { pt = World.frontPoint(pb); call.place = pb.name; call.title += ` · ${pb.name}`; } } }
    call.x = pt.x; call.y = pt.y;
    const sp = isCase ? CASES[type].spawn : 'ped';
    if (isCase && sp === 'spot') { /* sin personas: se atiende en el lugar */ }
    else if (isCase) {
      const a = makePed(pt.x, pt.y, 'civil'); a.keep = true; a.state = 'stand'; call.npcs.push(a); G.peds.push(a);
      if (sp === 'two') { const b2 = makePed(pt.x + 14, pt.y + 6, 'civil'); b2.keep = true; b2.state = 'stand'; call.npcs.push(b2); G.peds.push(b2); }
      if (sp === 'car') {
        const car = makeTraffic(); car.x = pt.x + (Math.random() < 0.5 ? 40 : -40); car.y = pt.y + (call.place ? -40 : 30); car.stopped = true; car.static = true; car.v = 0; car.vmax = 0; car.color = '#c0392b'; car.a = rnd(0, TAU); call.car = car; G.traffic.push(car);
      }
    } else {
    const a = makePed(pt.x, pt.y, 'sospechoso'); a.s = call.s; a.keep = true; a.state = type === 'altercado' ? 'fight' : 'stand';
    call.npcs.push(a); G.peds.push(a);
    if (type === 'altercado') { const b = makePed(pt.x + 14, pt.y + 4, 'sospechoso'); b.s = call.s; b.keep = true; b.state = 'fight'; call.npcs.push(b); G.peds.push(b); }
    }
  }
  G.calls.push(call);
  if (isCase) Tips.show('casos', 'algunos avisos no tienen sospechoso: elige bien cada paso del procedimiento.');
  if (!G.calls.some((x) => x.id === G.sel)) G.sel = call.id;
  Sfx.radio();
  G.msg(`CENTRAL [${PRIO[prio].txt}]: ${call.title}. ${call.text}`, 'radio');
}

/* Lugares con utilidad: el hospital cura al agente y la gasolinera repara el coche. */
function updateZones(dt) {
  const pos = G.p.inCar ? G.car : G.p, b = World.blockAt(pos.x, pos.y);
  if (b !== G.curBlock) { G.curBlock = b; if (b && b.name && (G.placeSeen[b.name] || -999) < G.t - 90) { G.placeSeen[b.name] = G.t; G.msg('Lugar: ' + b.name, 'radio'); } }
  for (const z of World.zones) {
    const inside = (e) => e.x >= z.x && e.x <= z.x + z.w && e.y >= z.y && e.y <= z.y + z.h;
    if (z.kind === 'heal' && inside(pos) && G.p.hp < 100) { G.p.hp = Math.min(100, G.p.hp + 22 * dt); if (!z.on) { z.on = true; G.msg(z.text, 'ok'); } }
    else if (z.kind === 'repair' && inside(G.car) && G.car.hp < 100) { G.car.hp = Math.min(100, G.car.hp + 22 * dt); if (!z.on) { z.on = true; G.msg(z.text, 'ok'); } }
    else if (!(z.kind === 'heal' ? G.p.hp < 100 && inside(pos) : G.car.hp < 100 && inside(G.car))) z.on = false;
  }
}

function selCall() { return G.calls.find((c) => c.id === G.sel) || G.calls[0] || null; }
const callNo = (c) => G.calls.indexOf(c) + 1;

function expireCall(c, why) {
  const pr = PRIO[c.prio];
  G.addRep(pr.rep[0], pr.rep[1]); G.msg(why, 'bad'); Sfx.bad();
  for (const n of c.npcs) { n.s = null; n.role = 'civil'; n.state = 'wander'; n.keep = false; n.t = 0; }
  if (c.car) { c.car.fleeing = false; c.car.stopped = false; c.car.static = false; c.car.vmax = rnd(95, 150); }
  G.calls = G.calls.filter((x) => x !== c);
  G.nextCall = Math.min(G.nextCall, rnd(6, 12));
  if (G.story) { G.story.done++; G.story.failed++; storyCheck(); }
}

function storyCheck() {
  const s = G.story; if (!s || s.done < s.need) return;
  const res = storyRes();
  if (G.mode === 'report') G.onClose = () => Story.missionDone('patrol', res); else setTimeout(() => { if (G.story) Story.missionDone('patrol', res); }, 1200);
}
function storyRes() { const s = G.story; return { avg: Math.round(s.sum / Math.max(1, s.done)), done: s.done, failed: s.failed }; }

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

function updateCalls(dt) {
  G.nextCall -= dt;
  if (G.nextCall <= 0 && G.calls.length < 3) { spawnCall(); G.nextCall = G.calls.length >= 2 ? rnd(22, 35) : rnd(9, 16); }
  for (const c of [...G.calls]) {
    c.age += dt; c.ttl -= dt;
    if (c.car) { c.x = c.car.x; c.y = c.car.y; } else if (c.npcs[0]) { c.x = c.npcs[0].x; c.y = c.npcs[0].y; }
    if (c.ttl <= 0) { expireCall(c, c.fled && c.npcs[0] && c.npcs[0].state === 'flee' ? `Aviso ${callNo(c)}: el sospechoso ha escapado.` : `Aviso ${callNo(c)}: otra unidad ha cubierto el servicio.`); continue; }
    if (c.type === 'altercado') {
      c.escT += dt;
      if (c.escT > 40 && c.s.threat < 3) { c.escT = 0; c.s.threat++; c.s.tension = Math.min(95, c.s.tension + 15); G.msg(`Aviso ${callNo(c)}: la riña se agrava mientras no llega nadie.`, 'bad'); }
    }
    if (c.type === 'persecucion' && !c.fled && (dist(G.p, c) < 330 || c.age > 45)) triggerFlee(c);
    if (c.car && c.car.fleeing && !c.car.stopped) {
      if (G.car.siren && dist(G.car, c.car) < 100) c.tail += dt; else c.tail = Math.max(0, c.tail - dt * 0.5);
      if (c.tail > 4) stopCar(c);
    }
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
  let c = null, n = null, bd = 1e9;
  for (const cc of G.calls) {
    const pts = cc.case ? (cc.npcs.length ? cc.npcs : [cc]) : cc.npcs;
    for (const q of pts) { const d = dist(G.p, q); if (d < bd && (cc.case || q.s) && q.state !== 'down') { bd = d; n = q; c = cc; } }
  }
  const reach = G.p.inCar ? 74 : 48;
  if (c && n && bd < (c.case && !c.npcs.length ? reach + 14 : reach)) {
    G.sel = c.id;
    if (c.case) { if (G.p.inCar) { if (Math.abs(G.car.v) > 45) { G.msg('Reduce la velocidad para bajar.', 'warn'); return; } exitCar(); } Case.start(c); return; }
    if (n.state === 'flee') {
      if (G.p.inCar) { G.msg('Baja del vehículo (reduce la velocidad y pulsa E) para placarle.', 'warn'); return; }
      if (G.tackleCd > 0) return;
      G.tackleCd = 1.2;
      if (chance(0.78)) { c.struggle = true; n.state = 'stand'; Enc.start(c, n); }
      else { G.msg('¡Se te escapa de entre las manos!', 'warn'); G.p.stam = Math.max(0, G.p.stam - 1.5); }
      return;
    }
    if (G.p.inCar) { if (Math.abs(G.car.v) > 45) { G.msg('Reduce la velocidad para bajar.', 'warn'); return; } exitCar(); }
    Enc.start(c, n); return;
  }
  if (!G.p.inCar) { if (dist(G.p, G.car) < 58) enterCar(); else G.msg('Acércate al vehículo para subir.', 'warn'); }
  else if (Math.abs(G.car.v) < 45) exitCar();
  else G.msg('Reduce la velocidad para bajar.', 'warn');
}

function shout() {
  if (G.qCd > 0) return;
  let n = null, bd = 280;
  for (const c of G.calls) { const q = c.npcs[0]; if (q && q.state === 'flee' && q.s && dist(q, G.p) < bd) { bd = dist(q, G.p); n = q; } }
  if (!n) return;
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
  for (let i = 1; i <= 3; i++) if (Input.pressed(String(i)) && G.calls[i - 1]) G.sel = G.calls[i - 1].id;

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
    let wx = ax.x, wy = ax.y;
    if (R3D.on) { const fy = Math.sin(R3D.yaw), fx = Math.cos(R3D.yaw); wx = fx * -ax.y + -fy * ax.x; wy = fy * -ax.y + fx * ax.x; }
    p.moving = mv > 0.05; if (p.moving) p.mvA = Math.atan2(wy, wx);
    if (mv > 0.05) { p.a += angDiff(p.a, Math.atan2(wy, wx)) * Math.min(1, 14 * dt); p.x += wx * sp * dt; p.y += wy * sp * dt; }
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
        car.hitCd = 0.6; car.hp = Math.max(0, car.hp - imp * 0.04); Sfx.hit(); camShake(0.5);
        if (c.fleeing && !c.stopped) {
          if (imp > 170) { G.addRep(-4, -5); G.msg('Maniobra peligrosa: embestida a alta velocidad.', 'bad'); }
          const fc = G.calls.find((x) => x.car === c);
          if (fc && !c.stopped && imp > 60) { c.stopT = 1; fc.tail += 1.5; }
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
      const ac = G.calls.find((x) => x.npcs.includes(q));
      if (ac) { for (const n of ac.npcs) { n.s = null; n.keep = false; } G.msg('Aviso fallido por atropello.', 'bad'); G.calls = G.calls.filter((x) => x !== ac); }
    }
  }
  G.peds = G.peds.filter((q) => !q.remove && !(q.state === 'down' && q.ttl <= 0));
  while (G.peds.length < 130) { let q = makeNavPed(); for (let t = 0; t < 10 && dist(q, p) < 700; t++) q = makeNavPed(); G.peds.push(q); }

  updateCalls(dt); updateZones(dt);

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
function updateHint() {
  let hint = '', nn = null, bd = 1e9;
  for (const c of G.calls) for (const q of (c.case && !c.npcs.length ? [c] : c.npcs)) { const d = dist(q, G.p); if (d < bd && q.state !== 'down') { bd = d; nn = q; } }
  if (nn && bd < (G.p.inCar ? 74 : 48) + 10) hint = nn.state === 'flee' ? 'E · Placar' : 'E · Intervenir';
  if (!hint && !G.p.inCar && dist(G.p, G.car) < 58) hint = 'E · Subir al vehículo';
  $('hint').textContent = hint; $('hint').style.opacity = hint ? 1 : 0;
}

function drawArrows3D() {
  const sc = selCall();
  G.calls.forEach((c, i) => {
    const pr = R3D.toScreen(c.x, c.y, 3);
    let sx = pr.x, sy = pr.y;
    const off = pr.behind || sx < 24 || sx > VW - 24 || sy < 24 || sy > VH - 24;
    if (!off) return;
    let dx = sx - VW / 2, dy = sy - VH / 2; if (!dx && !dy) dy = -1;
    const a = Math.atan2(dy, dx), mg = 36;
    const k = Math.min((VW / 2 - mg) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - mg) / Math.abs(Math.sin(a) || 1e-6));
    const px = VW / 2 + Math.cos(a) * k, py = VH / 2 + Math.sin(a) * k, isSel = c === sc;
    ctx.save(); ctx.translate(px, py); ctx.rotate(a);
    ctx.fillStyle = isSel ? COL.amber : 'rgba(255,176,32,0.55)'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -12); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#10202f'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), px - Math.cos(a) * 2, py + 4 - Math.sin(a) * 2); ctx.textAlign = 'left';
  });
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (R3D.on) {
    ctx.clearRect(0, 0, VW, VH);
    if (!G.started || G.scene === 'plan' || G.scene === 'story' || (G.scene === 'patrol' && (!G.p || !G.car))) { R3D.renderMenu(); return; }
    if (G.scene === 'uip') { R3D.renderUip(); return; }
    if (G.scene === 'geo') { R3D.renderGeo(); return; }
    R3D.renderPatrol(); drawArrows3D();
    if (G.mode === 'play') updateHint();
    drawMini();
    return;
  }
  ctx.fillStyle = '#071727'; ctx.fillRect(0, 0, VW, VH);
  if (!G.started) return;
  if (G.scene === 'uip') { UIP.render(); return; }
  const z = G.cam.z, hw = VW / (2 * z), hh = VH / (2 * z);
  const v = { x0: G.cam.x - hw, y0: G.cam.y - hh, x1: G.cam.x + hw, y1: G.cam.y + hh };
  ctx.save();
  ctx.translate(VW / 2, VH / 2); ctx.scale(z, z); ctx.translate(-G.cam.x, -G.cam.y);
  World.draw(ctx, v);
  const vis = (e, m = 60) => e.x > v.x0 - m && e.x < v.x1 + m && e.y > v.y0 - m && e.y < v.y1 + m;
  // marcadores de los avisos (el seleccionado, más intenso)
  const sc = selCall();
  G.calls.forEach((c, i) => {
    const pr = 0.5 + 0.5 * Math.sin(G.t * 4), isSel = c === sc;
    ctx.strokeStyle = isSel ? COL.amber : 'rgba(255,176,32,0.45)'; ctx.lineWidth = isSel ? 3 : 2; ctx.globalAlpha = isSel ? 0.5 + 0.4 * pr : 0.7;
    ctx.beginPath(); ctx.arc(c.x, c.y, 34 + (isSel ? pr * 14 : 0), 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = isSel ? COL.amber : 'rgba(255,176,32,0.7)'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), c.x, c.y - 42); ctx.textAlign = 'left';
  });
  for (const q of G.peds) if (vis(q)) drawPed(ctx, q, G.t, G);
  for (const t of G.traffic) if (vis(t)) {
    drawCar(ctx, t, G.t, false);
    if (t.fleeing) { ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, 28 + Math.sin(G.t * 8) * 3, 0, TAU); ctx.stroke(); }
    else if (G.calls.some((x) => x.car === t)) { ctx.strokeStyle = COL.amber; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(t.x, t.y, 26, 0, TAU); ctx.stroke(); }
  }
  drawCar(ctx, G.car, G.t, true);
  if (!G.p.inCar) drawOfficer(ctx, G.p);
  ctx.restore();

  // flechas hacia los avisos fuera de pantalla
  G.calls.forEach((c, i) => {
    const sx = (c.x - G.cam.x) * z + VW / 2, sy = (c.y - G.cam.y) * z + VH / 2;
    if (sx < 20 || sx > VW - 20 || sy < 20 || sy > VH - 20) {
      const a = Math.atan2(sy - VH / 2, sx - VW / 2), mg = 34;
      const k = Math.min((VW / 2 - mg) / Math.abs(Math.cos(a) || 1e-6), (VH / 2 - mg) / Math.abs(Math.sin(a) || 1e-6));
      const isSel = c === sc, px = VW / 2 + Math.cos(a) * k, py = VH / 2 + Math.sin(a) * k;
      ctx.save(); ctx.translate(px, py); ctx.rotate(a);
      ctx.fillStyle = isSel ? COL.amber : 'rgba(255,176,32,0.55)'; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -12); ctx.lineTo(-10, 12); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#10202f'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1), px - Math.cos(a) * 2, py + 4 - Math.sin(a) * 2); ctx.textAlign = 'left';
    }
  });
  // indicador E sobre objetivo cercano
  if (G.mode === 'play') {
    let hint = '';
    let nn = null, bd = 1e9;
    for (const c of G.calls) for (const q of c.npcs) { const d = dist(q, G.p); if (d < bd && q.state !== 'down') { bd = d; nn = q; } }
    if (nn && bd < (G.p.inCar ? 74 : 48)) hint = nn.state === 'flee' ? 'E · Placar' : 'E · Intervenir';
    if (!hint && !G.p.inCar && dist(G.p, G.car) < 58) hint = 'E · Subir al vehículo';
    $('hint').textContent = hint; $('hint').style.opacity = hint ? 1 : 0;
  }
  drawMini();
}

function drawMini() {
  const k = World.miniK, off = World.miniOff;
  mctx.clearRect(0, 0, 200, 200); mctx.drawImage(World.mini, 0, 0);
  const X = (x) => (x + off) * k, Y = (y) => (y + off) * k;
  const sc = selCall();
  for (const c of G.calls) if (c === sc ? Math.floor(G.t * 3) % 2 === 0 : true) { mctx.fillStyle = c === sc ? COL.amber : 'rgba(255,176,32,0.6)'; mctx.beginPath(); mctx.arc(X(c.x), Y(c.y), c === sc ? 5 : 3.5, 0, TAU); mctx.fill(); }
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
  $('h-obj').textContent = G.story ? `Objetivo: avisos ${G.story.done}/${G.story.need}` : '';
  const box = $('calls');
  const html = G.calls.length ? G.calls.map((c, i) => {
    const t = Math.max(0, Math.ceil(c.ttl)), mt = Math.round(dist(G.p, c) * 0.25), isSel = c === selCall();
    return `<div class="citem p-${c.prio}${isSel ? ' sel' : ''}" data-id="${c.id}"><small>${i + 1} · ${PRIO[c.prio].txt}</small><b>${c.title}</b>${isSel ? `<p>${c.text}</p>` : ''}<span>${mt} m · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}</span></div>`;
  }).join('') : '<div class="citem"><small>CENTRAL</small><b>Sin avisos</b><p>Patrulla libre. Central te asignará servicios.</p></div>';
  if (html !== box.dataset.h) { box.innerHTML = html; box.dataset.h = html; }
  $('siren-ind').className = G.car.siren ? 'on' : '';
  $('touch').classList.toggle('car', G.p.inCar);
  const fl = G.calls.some((c) => c.npcs[0] && c.npcs[0].state === 'flee' && dist(c.npcs[0], G.p) < 280);
  $('t-q').classList.toggle('hidden', !fl);
}

/* ---------- Menús ---------- */
function showPause(v) {
  $('pause').classList.toggle('hidden', !v);
  if (v) { G.pauseFrom = G.mode; G.mode = 'pause'; Save.save(); $('p-sound').textContent = 'Sonido: ' + (Sfx.on ? 'sí' : 'no'); $('p-end').textContent = G.scene === 'uip' || G.scene === 'geo' ? 'Abandonar la operación' : 'Terminar turno y ver resumen'; }
  else G.mode = G.pauseFrom || 'play';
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
  G.mode = 'menu'; G.scene = 'patrol'; G.started = false; G.backToMenu = false;
  $('uip').classList.add('hidden'); $('geo').classList.add('hidden'); $('plan').classList.add('hidden'); $('story').classList.add('hidden'); $('chapters').classList.add('hidden'); $('settings').classList.add('hidden'); $('dilema').classList.add('hidden'); setTouch(null); document.body.classList.remove('uipmode', 'geomode'); G.story = null; G.onClose = null; confirmNew = false;
  $('menu').classList.remove('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); $('pause').classList.add('hidden');
  Sfx.setSiren(false); refreshMenu();
}
function refreshMenu() {
  const d = Save.data, r = Save.rankIndex();
  $('btn-story-cont').classList.toggle('hidden', !Story.has()); $('btn-story-new').querySelector('i').textContent = Story.has() ? 'Reiniciar' : '6 capítulos';
  if (Story.has()) { const ch = Story.PLOT[Save.data.story.c]; $('m-story').textContent = ch ? ch.title.split(' · ')[0] + (ch.title.split(' · ')[1] ? ' · ' + ch.title.split(' · ')[1] : '') : 'Siguiente'; }
  $('m-save').textContent = `${RANGOS[r][0]} · ${d.xp} XP · Ciudadanía ${Math.round(d.repC)} · Mandos ${Math.round(d.repM)}`;
}

let confirmNew = false;
function bindUi() {
  $('calls').addEventListener('pointerdown', (e) => { const it = e.target.closest('.citem[data-id]'); if (it) { G.sel = +it.dataset.id; updateHud(); } });
  $('btn-z').onclick = () => newGame();
  let armed = 0;
  $('btn-reset').onclick = () => {
    if (!armed) { armed = setTimeout(() => { armed = 0; $('btn-reset').textContent = 'Borrar carrera'; }, 4000); $('btn-reset').textContent = 'Pulsa otra vez para confirmar'; return; }
    clearTimeout(armed); armed = 0; $('btn-reset').textContent = 'Borrar carrera'; Save.reset(); refreshMenu();
  };
  $('p-resume').onclick = () => showPause(false);
  const showSettings = (v) => { $('settings').classList.toggle('hidden', !v); if (v) renderSettings(); };
  const renderSettings = () => {
    const d = Settings.d, q = { auto: 'Automática', alta: 'Alta', media: 'Media', baja: 'Baja' }[d.quality];
    $('s-quality').textContent = 'Calidad gráfica: ' + q; $('s-sound').textContent = 'Sonido: ' + (d.sound ? 'sí' : 'no');
    $('s-shake').textContent = 'Sacudida de cámara: ' + (d.shake ? 'sí' : 'no'); $('s-big').textContent = 'Botones táctiles grandes: ' + (d.big ? 'sí' : 'no');
    $('s-tips').textContent = 'Consejos durante el juego: ' + (d.tips ? 'sí' : 'no');
  };
  $('btn-settings').onclick = () => showSettings(true); $('p-settings').onclick = () => showSettings(true); $('s-close').onclick = () => showSettings(false);
  $('s-quality').onclick = () => { const o = ['auto', 'alta', 'media', 'baja']; Settings.d.quality = o[(o.indexOf(Settings.d.quality) + 1) % 4]; if (Settings.d.quality !== 'auto') R3D.level = undefined; Settings.save(); Settings.apply(); renderSettings(); };
  $('s-sound').onclick = () => { Settings.d.sound = !Settings.d.sound; if (!Settings.d.sound) Sfx.setSiren(false); else if (G.car && G.car.siren) Sfx.setSiren(true); Settings.save(); Settings.apply(); renderSettings(); };
  $('s-shake').onclick = () => { Settings.d.shake = !Settings.d.shake; Settings.save(); renderSettings(); };
  $('s-big').onclick = () => { Settings.d.big = !Settings.d.big; Settings.save(); Settings.apply(); renderSettings(); };
  $('s-tips').onclick = () => { Settings.d.tips = !Settings.d.tips; Settings.save(); renderSettings(); };
  $('p-end').onclick = () => { if (G.pauseFrom === 'uip') { showPause(false); UIP.finish('Operación abandonada.', 'abort'); } else if (G.pauseFrom === 'geo') { showPause(false); GEO.finish('Operación abandonada.', 'abort'); } else if (G.story) { showPause(false); Story.missionDone('patrol', storyRes()); } else endShift(); };
  $('btn-uip').onclick = () => UIP.start();
  $('u-acts').addEventListener('pointerdown', (e) => { const b = e.target.closest('button[data-act]'); if (b && !b.disabled) { e.preventDefault(); UIP.act(b.dataset.act); } });
  $('u-list').addEventListener('pointerdown', (e) => { const it = e.target.closest('.citem[data-id]'); if (it) UIP.openInc(+it.dataset.id); });
  $('btn-geo').onclick = () => GEO.open();
  $('btn-story-new').onclick = () => { if (Story.has() && !confirmNew) { confirmNew = true; $('btn-story-new').querySelector('i').textContent = 'Pulsa otra vez: se pierde el progreso'; return; } confirmNew = false; Story.start(true); };
  $('btn-story-cont').onclick = () => Story.start(false);
  $('btn-story-chap').onclick = () => Story.chapters();
  $('ch-back').onclick = () => { $('chapters').classList.add('hidden'); toMenu(); };
  $('p-full').onclick = goFull;
  $('p-sound').onclick = () => { Sfx.on = !Sfx.on; if (!Sfx.on) Sfx.setSiren(false); else if (G.car && G.car.siren) Sfx.setSiren(true); $('p-sound').textContent = 'Sonido: ' + (Sfx.on ? 'sí' : 'no'); };
  $('p-menu').onclick = () => { Save.save(); toMenu(); };
  $('rep-ok').onclick = () => { $('report').classList.add('hidden'); if (G.onClose) { const f = G.onClose; G.onClose = null; f(); return; } if (G.backToMenu) toMenu(); else G.mode = 'play'; };
  $('btn-help').onclick = () => $('help').classList.toggle('hidden');
  $('help-close').onclick = () => $('help').classList.add('hidden');
}

/* ---------- Bucle ---------- */
let last = 0, hudAcc = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  try { tick(ts); } catch (e) { console.error(e); }
}
function tick(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
  if ((Input.pressed('escape') || Input.pressed('p')) && (G.mode === 'play' || G.mode === 'uip' || G.mode === 'geo' || G.mode === 'pause')) showPause(G.mode !== 'pause');
  if (G.mode === 'play') update(dt); else if (G.mode === 'uip') UIP.update(dt); else if (G.mode === 'geo') GEO.update(dt);
  render();
  hudAcc += dt;
  if (G.started && G.scene === 'patrol' && hudAcc > 0.1) { hudAcc = 0; updateHud(); }
  Input.endFrame();
}

window.addEventListener('load', () => {
  Save.load(); Settings.load(); Input.init(); bindUi(); resize();
  World.build(20251130);
  R3D.init(); Settings.apply();
  refreshMenu();
  requestAnimationFrame(frame);
});
