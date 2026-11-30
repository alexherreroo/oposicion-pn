'use strict';
/* Modo UIP (antidisturbios) v2. Diriges tú la línea de tu sección, en tercera persona, en una calle
   que desemboca en la sede institucional. La escalada debe ser gradual y proporcional. */

const UIP = {
  T_END: 240, S: null, opts: {}, cand: null, candA: null, uiT: 0,
  WALLS: [{ x: -300, y: -300, w: 940, h: 1060 }, { x: 860, y: -300, w: 940, h: 1060 }, { x: 480, y: 760, w: 540, h: 300 }],

  /* ---------- Arranque ---------- */
  start(opts = {}) {
    if (!R3D.on) { G.msg('Este modo necesita 3D (WebGL) y tu dispositivo no lo admite.', 'warn'); return; }
    this.opts = opts; Sfx.init(); goFull();
    G.scene = 'uip'; G.mode = 'uip'; G.started = true; G.backToMenu = !opts.story;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden');
    $('uip').classList.remove('hidden'); document.body.classList.add('uipmode'); Sfx.setSiren(false);
    setTouch('uip');
    const n = 10;
    this.S = {
      t: 0, units: [{ i: 0, name: 'Sección', role: 'squad', x: 750, y: 690, face: -Math.PI / 2, ag: Array.from({ length: n }, () => ({ x: 750, y: 690, hp: 1 })), coh: 100, task: null, broken: 0, ammo: 12, contacts: 0, shield: false, pushing: false, pushCd: 0, arrestCd: 0 }],
      crowd: [], proj: [], warn: 0, warnCd: 0, integrity: 100, tension: 0, hurtA: 0, hurtCivU: 0, hurtCivJ: 0, arrJ: 0, arrU: 0,
      excess: 0, disp: 0, waves: [false, false, false], dil: [false, false], choices: [], pen: 0, bonus: 0, over: false,
    };
    this.cand = this.candA = null; this.layout(this.S.units[0]);
    R3D.reset(); R3D.yaw = -Math.PI / 2; R3D.cur = null;
    G.msg('Operación UIP: mantén la línea. Avisa antes de actuar y responde de forma proporcional.', 'ok');
    this.refreshUi();
  },

  aggrColor(a) {
    const mix = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * t)).join(',')})`;
    const t = clamp(a, 0, 100) / 100, W = [223, 233, 243], A = [255, 176, 32], R = [255, 77, 94];
    return t < 0.5 ? mix(W, A, t * 2) : mix(A, R, (t - 0.5) * 2);
  },

  /* ---------- Reglas ---------- */
  canPush(u) {
    if (this.S.warn >= 2) return true;
    let n = 0;
    for (const m of this.S.crowd) if (m.type !== 'pacifico' && m.aggr > 60 && Math.hypot(m.x - u.x, m.y - u.y) < 190) n++;
    return n >= 3;
  },
  calm(m, r, amt) { for (const o of this.S.crowd) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < r) o.aggr = clamp(o.aggr - amt, 0, 100); },
  desc(m) { return m.thrown > 0 ? 'lanza objetos' : m.aggr > 60 ? 'muy agresivo' : m.aggr > 35 ? 'alterado' : 'tranquilo'; },
  pick(u, range, cone) {
    let best = null, bs = 1e9;
    for (const m of this.S.crowd) {
      if (m.state !== 'march') continue;
      const dx = m.x - u.x, dy = m.y - u.y, d = Math.hypot(dx, dy); if (d > range) continue;
      if (Math.abs(angDiff(u.face, Math.atan2(dy, dx))) > cone) continue;
      const sc = d - (m.thrown > 0 ? 200 : 0) - (m.type === 'violento' ? 15 : 0);
      if (sc < bs) { bs = sc; best = m; }
    }
    return best;
  },
  aviso() {
    const S = this.S; if (S.warnCd > 0 || S.warn >= 3 || S.over) return;
    S.warn++; S.warnCd = 10; Sfx.radio();
    const pac = S.crowd.filter((m) => m.type === 'pacifico' && m.state === 'march' && !m.family);
    const leave = (p) => pac.forEach((m) => { if (Math.random() < p) m.state = 'leave'; });
    for (const m of S.crowd) if (m.type === 'pacifico') m.aggr = clamp(m.aggr - 8, 0, 100);
    if (S.warn === 1) G.msg('Megafonía: «Esta concentración debe ser pacífica. Atiendan a las indicaciones de los agentes.»', 'radio');
    else if (S.warn === 2) { leave(0.25); G.msg('Segundo aviso: parte de los asistentes comienza a retirarse.', 'radio'); }
    else { leave(0.6); for (const m of S.crowd) if (m.type !== 'pacifico') m.aggr = clamp(m.aggr + 8, 0, 100); G.msg('Tercer aviso: se declara la disolución. Quienes se queden ya no son pacíficos.', 'radio'); }
  },
  arrest() {
    const u = this.S.units[0]; if (u.task || u.arrestCd > 0 || u.broken > 0) return;
    if (!this.candA) { G.msg('Nadie a tu alcance (acércate de frente a la persona).', 'warn'); return; }
    u.task = { m: this.candA };
  },
  doArrest(u, m) {
    const S = this.S, just = m.type === 'violento' || (m.type === 'agitador' && m.aggr > 55) || m.thrown > 0;
    m.remove = true;
    if (just) { S.arrJ++; G.addRep(1, 2); this.calm(m, 120, 6); G.msg('Detienes a un agresor. Actuación correcta.', 'ok'); }
    else { S.arrU++; S.pen += 8; G.addRep(-3, -3); this.calm(m, 140, -12); Sfx.bad(); G.msg('Detención de alguien que no agredía: la multitud se enfurece.', 'bad'); }
  },
  fire() {
    const S = this.S, u = S.units[0];
    if (u.ammo <= 0) { G.msg('Sin munición de pelotas de goma.', 'warn'); return; }
    const m = this.cand;
    if (!m) { G.msg('Sin objetivo claro delante: no se dispara.', 'warn'); return; }
    u.ammo--; Sfx.hit();
    const just = m.type === 'violento' && (m.thrown > 0 || (m.aggr > 65 && S.warn >= 1));
    m.state = 'down'; m.t = 6;
    if (just) { S.hurtCivJ++; G.addRep(0, 1); this.calm(m, 130, 6); G.msg('Pelota de goma sobre un agresor identificado: uso justificado.', 'ok'); }
    else if (m.type === 'agitador' && m.aggr > 60 && m.thrown > 0) { S.hurtCivJ++; S.pen += 5; G.addRep(-2, -2); G.msg('Disparo cuestionable: no era el agresor más claro.', 'warn'); }
    else { S.hurtCivU++; S.pen += 25; S.excess += 2; G.addRep(-15, -12); this.calm(m, 160, -25); Sfx.bad(); G.msg('¡Pelota de goma sobre alguien que no agredía! Grave desproporción.', 'bad'); }
  },

  /* ---------- Escenario ---------- */
  mkMember(type, x, y) {
    const a = type === 'pacifico' ? rnd(4, 18) : type === 'agitador' ? rnd(28, 48) : rnd(52, 75);
    return { x, y, type, aggr: a, base: a, v: rnd(34, 52), tgt: { x: rnd(670, 830), y: rnd(660, 700) }, state: 'march', thrown: 0, throwCd: rnd(1, 3), t: 0, family: false, hurtF: false };
  },
  spawnWave(w) {
    const mix = [[38, 8, 4], [22, 7, 3], [15, 6, 4]][w];
    ['pacifico', 'agitador', 'violento'].forEach((type, k) => { for (let i = 0; i < mix[k]; i++) this.S.crowd.push(this.mkMember(type, rnd(660, 840), rnd(-90, -20))); });
    G.msg(w === 0 ? 'La concentración baja por la calle desde el norte.' : 'Llega un nuevo grupo de manifestantes.', 'warn');
  },
  dilema(n) {
    const S = this.S; G.mode = 'dilema'; S.dil[n] = true;
    const box = $('d-opts'); box.innerHTML = '';
    let title, text, opts;
    if (n === 0) {
      for (let i = 0; i < 6; i++) { const m = this.mkMember('pacifico', rnd(655, 700), rnd(470, 560)); m.family = true; m.tgt = { x: m.x, y: m.y }; m.v = 20; S.crowd.push(m); }
      title = 'Familias con niños junto al cordón'; text = 'Un grupo de familias con niños pequeños se ha quedado pegado a tu flanco izquierdo. Si hay un avance o disparos, estarán en medio.';
      opts = [['Abrir un pasillo y escoltarlos fuera', 'Se ponen a salvo, pero tu línea queda debilitada un tiempo.', () => { S.crowd.forEach((m) => { if (m.family) m.state = 'leave'; }); S.units[0].coh = Math.max(10, S.units[0].coh - 25); G.addRep(5, 2); S.choices.push('Escoltaste a las familias fuera de la calle.'); }],
        ['Mantener la línea sin cambios', 'No debilitas el cordón, pero las familias seguirán expuestas.', () => { S.choices.push('Mantuviste la línea con familias expuestas en el flanco.'); }]];
    } else {
      title = 'El portavoz pide leer un comunicado'; text = 'Un portavoz de la concentración solicita leer un comunicado ante la sede y ofrece que el resto se mantenga tranquilo.';
      opts = [['Permitirlo y negociar', 'La tensión baja, pero tus mandos verán con recelo ceder terreno.', () => { S.crowd.forEach((m) => { m.aggr = clamp(m.aggr - (m.type === 'violento' ? 5 : 15), 0, 100); }); G.addRep(3, -3); S.choices.push('Permitiste que el portavoz leyera el comunicado.'); }],
        ['Denegarlo y mantener la posición', 'Mantienes la orden recibida, pero se enciende el ambiente.', () => { S.crowd.forEach((m) => { m.aggr = clamp(m.aggr + 8, 0, 100); }); G.addRep(-2, 2); S.choices.push('Denegaste el comunicado y mantuviste posición.'); }]];
    }
    $('d-title').textContent = title; $('d-text').textContent = text;
    opts.forEach(([label, sub, fn]) => {
      const b = document.createElement('button'); b.className = 'act lv1'; b.innerHTML = `<span><b>${label}</b><br><small>${sub}</small></span>`;
      b.onclick = () => { fn(); $('dilema').classList.add('hidden'); G.mode = 'uip'; this.refreshUi(); };
      box.appendChild(b);
    });
    $('dilema').classList.remove('hidden');
  },

  /* ---------- Simulación ---------- */
  layout(u) {
    const al = u.ag.filter((a) => a.hp), n = al.length; if (!n) return;
    const sp = Math.min(24, 200 / n), lx = Math.cos(u.face + Math.PI / 2), ly = Math.sin(u.face + Math.PI / 2);
    al.forEach((a, i) => { const off = (i - (n - 1) / 2) * sp; a.x = u.x + lx * off; a.y = u.y + ly * off; a.lead = i === Math.floor(n / 2); });
    u.ag.forEach((a) => { if (!a.hp) a.lead = false; });
  },
  update(dt) {
    const S = this.S; if (!S || S.over) return;
    S.t += dt; S.warnCd = Math.max(0, S.warnCd - dt);
    const u = S.units[0];
    R3D.yaw = clamp(R3D.yaw, -Math.PI / 2 - 0.65, -Math.PI / 2 + 0.65);
    u.face += angDiff(u.face, R3D.yaw) * Math.min(1, 10 * dt);
    u.shield = Input.down('shift');
    if (Input.pressed('v')) this.aviso();
    if (Input.pressed('e')) this.arrest();
    if (Input.pressed('q')) this.fire();
    [0, 50, 100].forEach((t, i) => { if (!S.waves[i] && S.t >= t) { S.waves[i] = true; this.spawnWave(i); } });
    if (!S.dil[0] && S.t > 55) this.dilema(0); else if (!S.dil[1] && S.t > 120) this.dilema(1);
    this.updateUnit(u, dt); this.updateCrowd(dt); this.updateProj(dt);
    this.cand = this.pick(u, 360, 0.35); this.candA = this.pick(u, 85, 1.0);
    const act = S.crowd.filter((m) => m.state === 'march');
    S.tension = act.length ? act.reduce((s, m) => s + m.aggr, 0) / act.length : 0;
    const alive = u.ag.some((a) => a.hp);
    if (S.integrity <= 20) this.finish('La sede ha sido desbordada.', true);
    else if (!alive) this.finish('La sección queda fuera de combate.', true);
    else if (S.t >= this.T_END || (S.waves[2] && S.crowd.length === 0)) this.finish('Operación completada: la concentración se disuelve.', false);
    this.uiT += dt; if (this.uiT > 0.12) { this.uiT = 0; this.refreshUi(); }
  },
  updateUnit(u, dt) {
    const S = this.S, ax = Input.axis();
    u.pushCd = Math.max(0, u.pushCd - dt); u.arrestCd = Math.max(0, u.arrestCd - dt);
    if (u.broken > 0) { u.broken -= dt; if (u.broken <= 0) u.coh = 35; }
    const contacts = u.contacts; u.contacts = 0;
    u.coh = clamp(u.coh + (contacts === 0 ? 4 : 0.6) * dt, 0, 100);
    const t = u.task;
    if (t) {
      const m = t.m;
      if (m.state !== 'march' || m.remove) u.task = null;
      else {
        const dx = m.x - u.x, dy = m.y - u.y, d = Math.hypot(dx, dy);
        if (d < 22) { this.doArrest(u, m); u.task = null; u.arrestCd = 3; }
        else { u.x += dx / d * 150 * dt; u.y += dy / d * 150 * dt; }
      }
      u.pushing = false;
    } else {
      const fy = Math.sin(R3D.yaw), fx = Math.cos(R3D.yaw);
      const wx = fx * -ax.y + -fy * ax.x, wy = fy * -ax.y + fx * ax.x;
      const sp = u.shield ? 22 : 48;
      u.x += wx * sp * dt; u.y += wy * sp * dt;
      let near = false;
      for (const m of S.crowd) { const dx = m.x - u.x, dy = m.y - u.y; if (Math.hypot(dx, dy) < 160 && Math.cos(angDiff(u.face, Math.atan2(dy, dx))) > 0.5) { near = true; break; } }
      const was = u.pushing; u.pushing = -ax.y > 0.35 && near && u.broken <= 0;
      u.moving = Math.hypot(ax.x, ax.y) > 0.1;
      if (u.pushing && !was && u.pushCd <= 0) {
        u.pushCd = 6;
        if (!this.canPush(u)) {
          S.excess++; S.pen += 12; G.addRep(-3, -4);
          for (const m of S.crowd) if (Math.hypot(m.x - u.x, m.y - u.y) < 260) m.aggr = clamp(m.aggr + 10, 0, 100);
          G.msg('Avanzas sin avisos suficientes ni violencia clara: provocas a la multitud.', 'bad'); Sfx.bad();
        }
      }
      u.x = clamp(u.x, 730, 770);
    }
    u.y = clamp(u.y, 150, 735);
    this.layout(u);
  },
  updateCrowd(dt) {
    const S = this.S, crowd = S.crowd, u = S.units[0];
    for (const m of crowd) {
      m.thrown = Math.max(0, m.thrown - dt);
      if (m.state === 'down') { m.t -= dt; if (m.t <= 0) m.remove = true; continue; }
      if (m.state === 'leave') { m.y -= 95 * dt; m.x += (m.x < 750 ? -1 : 1) * 10 * dt; if (m.y < -70) { m.remove = true; S.disp++; } continue; }
      let n = 0, sum = 0;
      for (const o of crowd) if (o !== m && o.state === 'march' && Math.abs(o.x - m.x) < 70 && Math.abs(o.y - m.y) < 70) { n++; sum += o.aggr; }
      if (n) m.aggr += (sum / n - m.aggr) * (m.type === 'pacifico' ? 0.15 : 0.08) * dt;
      m.aggr += (m.base - m.aggr) * 0.03 * dt;
      const dx = m.tgt.x - m.x, dy = m.tgt.y - m.y, d = Math.hypot(dx, dy);
      if (d > 14) { const sp = m.v * (0.75 + m.aggr / 220); m.x += dx / d * sp * dt; m.y += dy / d * sp * dt; }
      let nearest = null, nd = 1e9;
      const hold = u.broken <= 0;
      for (const a of u.ag) {
        if (!a.hp) continue;
        const ddx = m.x - a.x, ddy = m.y - a.y, dd = Math.hypot(ddx, ddy);
        if (dd < nd) { nd = dd; nearest = a; }
        if (hold && dd < 15) {
          const k = (15 - dd) / Math.max(dd, 0.01); m.x += ddx * k; m.y += ddy * k;
          u.contacts++; u.coh -= (0.1 + m.aggr / 400) * dt * (u.pushing ? 2 : 1) * (u.shield ? 0.5 : 1);
          m.aggr = clamp(m.aggr + (u.pushing ? 5 : 1.4) * dt, 0, 100);
          if (m.family && u.pushing && !m.hurtF) { m.hurtF = true; S.hurtCivU++; S.pen += 10; G.addRep(-6, -4); G.msg('Tu avance ha arrollado a familias que estaban en el flanco.', 'bad'); }
        }
      }
      if (u.coh <= 0 && u.broken <= 0) { u.coh = 0; u.broken = 6; G.msg('El cordón se rompe. ¡Reagrupa!', 'bad'); Sfx.bad(); }
      m.throwCd -= dt;
      if (m.type !== 'pacifico' && !m.family && m.aggr > 62 && m.throwCd <= 0 && nearest && nd < 330) {
        S.proj.push({ x: m.x, y: m.y, tx: nearest.x, ty: nearest.y, a: nearest, t: 0, dur: nd / 230 });
        m.throwCd = rnd(2.4, 4.5) * (1.4 - m.aggr / 150); m.thrown = 4;
      }
      if (m.y > 690 && m.x > 640 && m.x < 860 && m.aggr > 50 && m.type !== 'pacifico') S.integrity = Math.max(0, S.integrity - 0.45 * dt);
      for (const w of this.WALLS) {
        const cx = clamp(m.x, w.x, w.x + w.w), cy = clamp(m.y, w.y, w.y + w.h), ex = m.x - cx, ey = m.y - cy, ed = Math.hypot(ex, ey);
        if (ed < 7) { if (ed < 0.01) m.y = w.y - 7; else { m.x = cx + ex / ed * 7; m.y = cy + ey / ed * 7; } }
      }
    }
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) {
      const a = crowd[i], b = crowd[j]; if (a.state !== 'march' || b.state !== 'march') continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 11 && d > 0.01) { const k = (11 - d) / d * 0.5; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
    }
    S.crowd = crowd.filter((m) => !m.remove);
  },
  updateProj(dt) {
    const S = this.S, u = S.units[0];
    for (const p of S.proj) {
      p.t += dt;
      if (p.t >= p.dur) {
        p.dead = true;
        let tgt = null, bd = 22;
        for (const a of u.ag) if (a.hp) { const d = Math.hypot(a.x - p.tx, a.y - p.ty); if (d < bd) { bd = d; tgt = a; } }
        const blockP = u.broken > 0 ? 0.4 : u.shield ? 0.93 : u.moving ? 0.6 : 0.8;
        if (tgt && Math.random() > blockP) {
          if (Math.random() < 0.4) { tgt.hp = 0; S.hurtA++; u.coh -= 6; G.msg('Un agente herido por un objeto lanzado.', 'bad'); Sfx.hit(); this.layout(u); }
          else u.coh -= 4;
        } else u.coh -= 1.2;
      }
    }
    S.proj = S.proj.filter((p) => !p.dead);
  },

  /* ---------- Interfaz ---------- */
  refreshUi() {
    const S = this.S; if (!S) return;
    const u = S.units[0], rem = Math.max(0, Math.ceil(this.T_END - S.t));
    $('u-time').textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
    $('u-tens').style.width = clamp(S.tension, 0, 100) + '%';
    $('u-bld').style.width = clamp(S.integrity, 0, 100) + '%';
    $('u-coh').style.width = clamp(u.coh, 0, 100) + '%';
    $('u-warn').textContent = `Avisos ${S.warn}/3 · Pelotas ${u.ammo}`;
    $('u-stats').textContent = `Agentes ${S.hurtA} · Civiles ${S.hurtCivU + S.hurtCivJ} · Det. ${S.arrJ + S.arrU}`;
    $('u-aviso').disabled = S.warnCd > 0 || S.warn >= 3;
    $('u-aviso').textContent = S.warn >= 3 ? 'DISOLUCIÓN' : S.warnCd > 0 ? `AVISO ${Math.ceil(S.warnCd)}s` : 'AVISO';
    $('u-shield').classList.toggle('on', u.shield);
    let h = u.broken > 0 ? 'El cordón está roto: espera a reagruparte.' : '';
    if (!h && this.candA) h = `A tu alcance: ${this.desc(this.candA)} · DETENER`;
    else if (!h && this.cand) h = `Objetivo: ${this.desc(this.cand)} a ${Math.round(Math.hypot(this.cand.x - u.x, this.cand.y - u.y) / 10)} m · PELOTAS`;
    else if (!h) h = S.warn === 0 ? 'Consejo: da un primer AVISO por megafonía antes de actuar.' : 'Mantén la línea. Avanza solo si hay avisos o violencia clara.';
    $('u-hint').textContent = h;
  },

  /* ---------- Fin y evaluación ---------- */
  finish(msg, failed) {
    const S = this.S; if (!S || S.over) return; S.over = true;
    G.mode = 'report'; $('uip').classList.add('hidden'); $('dilema').classList.add('hidden'); document.body.classList.remove('uipmode'); setTouch(null);
    const aborted = failed === 'abort';
    let score = 100 - 3 * S.hurtA - 6 * S.hurtCivU - 2 * S.hurtCivJ - 6 * S.excess - 4 * S.arrU - (100 - S.integrity) * 0.4 - S.pen * 0.4;
    if (failed) score -= 20;
    const clean = S.hurtCivU === 0 && S.excess === 0 && S.arrU === 0;
    if (clean && S.integrity >= 85 && !failed) { score += 12; S.choices.push('Intervención limpia: sin desproporción y sede protegida (+12).'); }
    score = Math.round(clamp(score, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const xp = Math.round(score * 2.2 * (aborted ? 0.2 : 1));
    if (clean && !failed) G.addRep(4, 5);
    Save.data.xp += xp; Save.data.stats.operaciones = (Save.data.stats.operaciones || 0) + 1; Save.data.stats.excesos += S.excess;
    Save.data.stats.detenciones += S.arrJ; Save.save();
    const L = [
      `<b>Resultado:</b> ${msg}`, `<b>Integridad de la sede:</b> ${Math.round(S.integrity)}%`,
      `<b>Agentes heridos:</b> ${S.hurtA}`, `<b>Ciudadanos heridos:</b> ${S.hurtCivU} injustificados · ${S.hurtCivJ} en actuaciones justificadas`,
      `<b>Detenciones:</b> ${S.arrJ} justificadas · ${S.arrU} injustificadas`, `<b>Avisos por megafonía:</b> ${S.warn}/3`,
      `<b>Respuestas desproporcionadas:</b> ${S.excess}`, `<b>Asistentes que se retiran:</b> ${S.disp}`,
    ];
    S.choices.forEach((c) => L.push(`• ${c}`));
    L.push('<i>Protocolo: avisos previos, uso gradual y proporcionado de la fuerza (art. 5.2 LO 2/1986) y respeto al derecho de reunión (LO 9/1983).</i>');
    this.result = { score, rating, failed: !!failed, clean, choices: S.choices.slice(), integrity: S.integrity };
    if (this.opts.story) G.onClose = () => Story.missionDone('uip', this.result);
    Enc.show(rating, `${score} puntos · +${xp} XP`, L);
  },
};
