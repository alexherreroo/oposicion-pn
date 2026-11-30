'use strict';
/* Modo Libre UIP (antidisturbios): protege una sede institucional frente a una concentración.
   Mandas 4 secciones con órdenes. La escalada debe ser gradual y proporcional. */

const UIP = {
  AW: 1500, AH: 900, T_END: 240, BAR: 74,
  S: null, order: 'pos', sel: 0, cam: { x: 750, y: 470, z: 0.7 }, drag: null, ready: false, uiT: 0,
  WALLS: [{ x: -300, y: -300, w: 560, h: 1300 }, { x: 1240, y: -300, w: 560, h: 1300 }, { x: 480, y: 760, w: 540, h: 300 }],
  ORDERS: { pos: 'Posición', adv: 'Avanzar', arr: 'Detener', ball: 'Pelotas' },

  /* ---------- Arranque ---------- */
  start() {
    Sfx.init(); if (typeof goFull === 'function') goFull();
    G.scene = 'uip'; G.mode = 'uip'; G.started = true; G.backToMenu = false;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    $('uip').classList.remove('hidden'); document.body.classList.add('uipmode'); Sfx.setSiren(false);
    const mk = (i, name, role, x, y, ammo) => ({ i, name, role, x, y, face: -Math.PI / 2, ag: Array.from({ length: 6 }, () => ({ x, y, hp: 1 })), coh: 100, task: null, broken: 0, ammo, contacts: 0 });
    this.S = {
      t: 0, units: [mk(0, 'Cordón A', 'cordon', 620, 650, 0), mk(1, 'Cordón B', 'cordon', 880, 650, 0), mk(2, 'Intervención', 'int', 750, 690, 0), mk(3, 'Material', 'mat', 750, 725, 12)],
      crowd: [], proj: [], warn: 0, warnCd: 0, integrity: 100, tension: 0, hurtA: 0, hurtCivU: 0, hurtCivJ: 0, arrJ: 0, arrU: 0,
      excess: 0, disp: 0, waves: [false, false, false], dil: [false, false], choices: [], pen: 0, bonus: 0, over: false, famAdv: 0,
    };
    this.order = 'pos'; this.sel = 0; this.S.units.forEach((u) => this.layout(u));
    this.cam.z = clamp(VW / 1560, 0.45, 1); this.cam.x = 750; this.cam.y = 500;
    this.buildUi(); this.setOrder('pos');
    G.msg('Operación UIP: protege la sede. Avisa antes de actuar y responde de forma proporcional.', 'ok');
  },

  /* ---------- Interfaz ---------- */
  buildUi() {
    const box = $('u-units'); box.innerHTML = '';
    this.S.units.forEach((u, i) => {
      const b = document.createElement('button'); b.className = 'ub'; b.dataset.u = i;
      b.innerHTML = `<b>${i + 1}</b><small>${u.name}</small><i class="bar"><i></i></i><em></em>`;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.sel = i; this.refreshUi(); });
      box.appendChild(b);
    });
    document.querySelectorAll('#u-orders [data-ord]').forEach((b) => { b.onpointerdown = (e) => { e.preventDefault(); this.setOrder(b.dataset.ord); }; });
    $('u-aviso').onpointerdown = (e) => { e.preventDefault(); this.aviso(); };
    $('u-zin').onpointerdown = (e) => { e.preventDefault(); this.zoom(1.2); };
    $('u-zout').onpointerdown = (e) => { e.preventDefault(); this.zoom(1 / 1.2); };
    if (!this.ready) { this.initInput(); this.ready = true; }
  },
  setOrder(o) {
    this.order = o;
    document.querySelectorAll('#u-orders [data-ord]').forEach((b) => b.classList.toggle('on', b.dataset.ord === o));
    const t = { pos: 'Toca el mapa: la sección se desplaza y forma cordón.', adv: 'Toca el mapa: la sección avanza empujando (nivel 2, requiere avisos).', arr: 'Toca a un manifestante concreto para detenerle.', ball: 'Toca a un manifestante violento (solo la sección 4 tiene pelotas de goma).' }[o];
    $('u-hint').textContent = t;
  },
  zoom(f) { this.cam.z = clamp(this.cam.z * f, 0.35, 1.4); },
  refreshUi() {
    const S = this.S; if (!S) return;
    const rem = Math.max(0, Math.ceil(this.T_END - S.t));
    $('u-time').textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
    $('u-tens').style.width = clamp(S.tension, 0, 100) + '%';
    $('u-bld').style.width = clamp(S.integrity, 0, 100) + '%';
    $('u-warn').textContent = `Avisos ${S.warn}/3`;
    $('u-stats').textContent = `Agentes ${S.hurtA} · Civiles ${S.hurtCivU + S.hurtCivJ} · Det. ${S.arrJ + S.arrU}`;
    document.querySelectorAll('#u-units .ub').forEach((b, i) => {
      const u = S.units[i], alive = u.ag.filter((a) => a.hp).length;
      b.classList.toggle('on', i === this.sel); b.classList.toggle('broken', u.broken > 0 || !alive);
      b.querySelector('.bar i').style.width = clamp(u.coh, 0, 100) + '%';
      b.querySelector('em').textContent = u.role === 'mat' ? `${alive}·🎯${u.ammo}`.replace('🎯', 'x') : String(alive);
    });
    document.querySelector('#u-orders [data-ord="ball"]').disabled = false;
    $('u-aviso').disabled = S.warnCd > 0 || S.warn >= 3;
    $('u-aviso').textContent = S.warn >= 3 ? 'DISOLUCIÓN' : S.warnCd > 0 ? `AVISO ${Math.ceil(S.warnCd)}s` : 'AVISO';
  },

  /* ---------- Entrada (toque / ratón) ---------- */
  initInput() {
    const toWorld = (sx, sy) => (R3D.on ? R3D.pickGround(sx, sy) : { x: (sx - VW / 2) / this.cam.z + this.cam.x, y: (sy - (VH - this.BAR) / 2) / this.cam.z + this.cam.y });
    cv.addEventListener('pointerdown', (e) => {
      if (G.scene !== 'uip' || G.mode !== 'uip') return;
      this.drag = { x: e.clientX, y: e.clientY, cx: this.cam.x, cy: this.cam.y, moved: false, id: e.pointerId };
      try { cv.setPointerCapture(e.pointerId); } catch (x) { /* sin captura */ }
    });
    cv.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (d.moved || Math.hypot(dx, dy) > 10) { d.moved = true; const k = R3D.on ? R3D.panK() : { x: 1 / this.cam.z, y: 1 / this.cam.z }; this.cam.x = clamp(d.cx - dx * k.x, 150, 1350); this.cam.y = clamp(d.cy - dy * k.y, -100, 900); }
    });
    const up = (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null;
      if (!d.moved && G.scene === 'uip' && G.mode === 'uip') { const w = toWorld(e.clientX, e.clientY); this.tap(w.x, w.y); }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { this.drag = null; });
    cv.addEventListener('wheel', (e) => { if (G.scene === 'uip') { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); } }, { passive: false });
  },

  /* ---------- Órdenes ---------- */
  tap(x, y) {
    const S = this.S, u = S.units[this.sel];
    // tocar una sección la selecciona
    const aimed = (this.order === 'arr' || this.order === 'ball') && this.pickMember(x, y, 24);
    if (!aimed) for (const o of S.units) if (Math.hypot(o.x - x, o.y - y) < 36 && o.i !== this.sel) { this.sel = o.i; this.refreshUi(); return; }
    if (u.ag.every((a) => !a.hp)) { G.msg('Esa sección ya no puede actuar.', 'warn'); return; }
    if (this.order === 'pos') {
      u.task = { type: 'go', tx: clamp(x, 290, 1210), ty: clamp(y, 30, 735) };
    } else if (this.order === 'adv') {
      if (!this.canPush(u)) {
        S.excess++; S.pen += 12; G.addRep(-3, -4);
        for (const m of S.crowd) if (Math.hypot(m.x - u.x, m.y - u.y) < 260) m.aggr = clamp(m.aggr + 10, 0, 100);
        G.msg('Avance sin avisos suficientes ni violencia clara: provocas a la multitud.', 'bad'); Sfx.bad();
      }
      u.task = { type: 'adv', tx: clamp(x, 290, 1210), ty: clamp(y, 30, 735) };
    } else if (this.order === 'arr') {
      const m = this.pickMember(x, y, 36);
      if (!m) { G.msg('No hay ningún manifestante en ese punto.', 'warn'); return; }
      u.task = { type: 'arr', m };
    } else if (this.order === 'ball') {
      this.fire(u, x, y);
    }
  },
  canPush(u) {
    if (this.S.warn >= 2) return true;
    let n = 0;
    for (const m of this.S.crowd) if (m.type !== 'pacifico' && m.aggr > 60 && Math.hypot(m.x - u.x, m.y - u.y) < 190) n++;
    return n >= 3;
  },
  pickMember(x, y, r) {
    let best = null, bd = r;
    for (const m of this.S.crowd) { if (m.state === 'leave' || m.state === 'down') continue; const d = Math.hypot(m.x - x, m.y - y); if (d < bd) { bd = d; best = m; } }
    return best;
  },
  fire(u, x, y) {
    if (u.role !== 'mat') { G.msg('Solo la sección 4 (Material) lleva pelotas de goma.', 'warn'); return; }
    if (u.ammo <= 0) { G.msg('Sin munición de pelotas de goma.', 'warn'); return; }
    const m = this.pickMember(x, y, 28);
    if (!m) { G.msg('Sin objetivo claro: no se dispara.', 'warn'); return; }
    if (Math.hypot(m.x - u.x, m.y - u.y) > 360) { G.msg('Objetivo fuera de alcance.', 'warn'); return; }
    const S = this.S; u.ammo--; Sfx.hit();
    const just = m.type === 'violento' && (m.thrown > 0 || (m.aggr > 65 && S.warn >= 1));
    m.state = 'down'; m.t = 6;
    if (just) { S.hurtCivJ++; G.addRep(0, 1); this.calm(m, 130, 6); G.msg('Pelota de goma sobre un agresor identificado: uso justificado.', 'ok'); }
    else if (m.type === 'agitador' && m.aggr > 60 && m.thrown > 0) { S.hurtCivJ++; S.pen += 5; G.addRep(-2, -2); G.msg('Disparo cuestionable: el objetivo no era el agresor más claro.', 'warn'); }
    else { S.hurtCivU++; S.pen += 25; S.excess += 2; G.addRep(-15, -12); this.calm(m, 160, -25); Sfx.bad(); G.msg('¡Pelota de goma sobre alguien que no agredía! Grave desproporción.', 'bad'); }
    this.setOrder('pos');
  },
  calm(m, r, amt) { for (const o of this.S.crowd) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < r) o.aggr = clamp(o.aggr - amt, 0, 100); },
  aviso() {
    const S = this.S; if (S.warnCd > 0 || S.warn >= 3 || S.over) return;
    S.warn++; S.warnCd = 10; Sfx.radio();
    const pac = S.crowd.filter((m) => m.type === 'pacifico' && m.state === 'march' && !m.family);
    const leave = (p) => pac.forEach((m) => { if (Math.random() < p) { m.state = 'leave'; } });
    for (const m of S.crowd) if (m.type === 'pacifico') m.aggr = clamp(m.aggr - 8, 0, 100);
    if (S.warn === 1) G.msg('Megafonía: «Esta concentración debe ser pacífica. Atiendan a las indicaciones de los agentes.»', 'radio');
    else if (S.warn === 2) { leave(0.25); G.msg('Megafonía: segundo aviso. Parte de los asistentes comienza a retirarse.', 'radio'); }
    else { leave(0.6); for (const m of S.crowd) if (m.type !== 'pacifico') m.aggr = clamp(m.aggr + 8, 0, 100); G.msg('Tercer aviso: se declara la disolución. Quienes se queden ya no son pacíficos.', 'radio'); }
  },

  /* ---------- Escenario ---------- */
  mkMember(type, x, y) {
    const a = type === 'pacifico' ? rnd(4, 18) : type === 'agitador' ? rnd(28, 48) : rnd(52, 75);
    return { x, y, type, aggr: a, base: a, v: rnd(34, 52), tgt: { x: rnd(500, 1000), y: rnd(660, 700) }, state: 'march', thrown: 0, throwCd: rnd(1, 3), t: 0, family: false, hurtF: false };
  },
  spawnWave(w) {
    const mix = [[38, 8, 4], [22, 7, 3], [15, 6, 4]][w];
    ['pacifico', 'agitador', 'violento'].forEach((type, k) => { for (let i = 0; i < mix[k]; i++) this.S.crowd.push(this.mkMember(type, rnd(380, 1120), rnd(-90, -20))); });
    G.msg(w === 0 ? 'La concentración llega por el norte.' : 'Llega un nuevo grupo de manifestantes.', 'warn');
  },
  dilema(n) {
    const S = this.S; G.mode = 'dilema'; S.dil[n] = true;
    const box = $('d-opts'); box.innerHTML = '';
    let title, text, opts;
    if (n === 0) {
      for (let i = 0; i < 6; i++) { const m = this.mkMember('pacifico', rnd(330, 420), rnd(500, 600)); m.family = true; m.tgt = { x: m.x, y: m.y }; m.v = 20; S.crowd.push(m); }
      title = 'Familias con niños en el flanco'; text = 'Un grupo de familias con niños pequeños se ha quedado junto al cordón del flanco izquierdo. Si hay carga o disparos, estarán en medio.';
      opts = [['Abrir un pasillo y escoltarlos fuera', 'Se ponen a salvo, pero el cordón A queda debilitado un tiempo.', () => { S.crowd.forEach((m) => { if (m.family) m.state = 'leave'; }); S.units[0].coh = Math.max(10, S.units[0].coh - 20); G.addRep(5, 2); S.choices.push('Escoltaste a las familias fuera del flanco.'); }],
        ['Mantener el cordón sin cambios', 'No debilitas la línea, pero las familias seguirán expuestas.', () => { S.choices.push('Mantuviste el cordón con familias expuestas en el flanco.'); }]];
    } else {
      title = 'El portavoz pide leer un comunicado'; text = 'Un portavoz de la concentración solicita leer un comunicado ante la sede durante unos minutos y ofrece que el resto se mantenga tranquilo.';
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
    const alive = u.ag.filter((a) => a.hp), n = alive.length;
    const lx = Math.cos(u.face + Math.PI / 2), ly = Math.sin(u.face + Math.PI / 2);
    alive.forEach((a, i) => { const off = (i - (n - 1) / 2) * 17; a.x = u.x + lx * off; a.y = u.y + ly * off; });
  },
  update(dt) {
    const S = this.S; if (!S || S.over) return;
    S.t += dt; S.warnCd = Math.max(0, S.warnCd - dt);
    // cámara con teclado
    const ax = Input.axis(); if (ax.x || ax.y) { this.cam.x = clamp(this.cam.x + ax.x * 420 * dt / this.cam.z, 150, 1350); this.cam.y = clamp(this.cam.y + ax.y * 420 * dt / this.cam.z, -100, 900); }
    for (let i = 1; i <= 4; i++) if (Input.pressed(String(i))) { this.sel = i - 1; this.refreshUi(); }
    const hot = { z: 'pos', x: 'adv', c: 'arr', b: 'ball' };
    for (const k in hot) if (Input.pressed(k)) this.setOrder(hot[k]);
    if (Input.pressed('v')) this.aviso();
    if (Input.pressed('+') || Input.pressed('=')) this.zoom(1.2);
    if (Input.pressed('-')) this.zoom(1 / 1.2);
    // oleadas y dilemas
    [0, 50, 100].forEach((t, i) => { if (!S.waves[i] && S.t >= t) { S.waves[i] = true; this.spawnWave(i); } });
    if (!S.dil[0] && S.t > 55) this.dilema(0); else if (!S.dil[1] && S.t > 120) this.dilema(1);

    this.updateUnits(dt); this.updateCrowd(dt); this.updateProj(dt);

    // tensión global
    const act = S.crowd.filter((m) => m.state === 'march');
    S.tension = act.length ? act.reduce((s, m) => s + m.aggr, 0) / act.length : 0;
    // fin
    const alive = S.units.some((u) => u.ag.some((a) => a.hp));
    if (S.integrity <= 20) this.finish('La sede ha sido desbordada.', true);
    else if (!alive) this.finish('Las secciones quedan fuera de combate.', true);
    else if (S.t >= this.T_END || (S.waves[2] && S.crowd.length === 0)) this.finish('Operación completada: la concentración se disuelve.', false);
    this.uiT += dt; if (this.uiT > 0.12) { this.uiT = 0; this.refreshUi(); }
  },
  updateUnits(dt) {
    const S = this.S;
    for (const u of S.units) {
      if (u.broken > 0) { u.broken -= dt; if (u.broken <= 0) u.coh = 35; }
      let contacts = u.contacts; u.contacts = 0;
      u.coh = clamp(u.coh + (contacts === 0 ? 4 : 0.6) * dt, 0, 100);
      const t = u.task;
      if (t) {
        let tx = t.tx, ty = t.ty, sp = t.type === 'adv' ? 38 : t.type === 'arr' ? 120 : 85;
        if (t.type === 'arr') { if (t.m.state === 'leave' || t.m.state === 'down') { u.task = null; continue; } tx = t.m.x; ty = t.m.y; }
        const d = Math.hypot(tx - u.x, ty - u.y);
        if (t.type === 'arr' && d < 24) { this.arrest(u, t.m); u.task = null; }
        else if (d < 4) u.task = null;
        else { u.x += (tx - u.x) / d * sp * dt; u.y += (ty - u.y) / d * sp * dt; }
      }
      u.x = clamp(u.x, 290, 1210); u.y = clamp(u.y, 30, 735);
      this.layout(u);
    }
  },
  arrest(u, m) {
    const S = this.S, just = m.type === 'violento' || (m.type === 'agitador' && m.aggr > 55) || m.thrown > 0;
    m.state = 'gone'; m.remove = true;
    if (just) { S.arrJ++; G.addRep(1, 2); this.calm(m, 120, 6); G.msg('Detienes a un agresor. Actuación correcta.', 'ok'); }
    else { S.arrU++; S.pen += 8; G.addRep(-3, -3); this.calm(m, 140, -12); Sfx.bad(); G.msg('Detención de una persona que no agredía: la multitud se enfurece.', 'bad'); }
  },
  updateCrowd(dt) {
    const S = this.S, crowd = S.crowd;
    for (const m of crowd) {
      m.thrown = Math.max(0, m.thrown - dt);
      if (m.state === 'down') { m.t -= dt; if (m.t <= 0) m.remove = true; continue; }
      if (m.state === 'leave') { m.y -= 95 * dt; m.x += (m.x < 750 ? -1 : 1) * 15 * dt; if (m.y < -70) { m.remove = true; S.disp++; } continue; }
      // contagio y vuelta a su carácter
      let n = 0, sum = 0;
      for (const o of crowd) if (o !== m && o.state === 'march' && Math.abs(o.x - m.x) < 70 && Math.abs(o.y - m.y) < 70) { n++; sum += o.aggr; }
      if (n) m.aggr += (sum / n - m.aggr) * (m.type === 'pacifico' ? 0.15 : 0.08) * dt;
      m.aggr += (m.base - m.aggr) * 0.03 * dt;
      // movimiento hacia su objetivo
      const dx = m.tgt.x - m.x, dy = m.tgt.y - m.y, d = Math.hypot(dx, dy);
      if (d > 14) { const sp = m.v * (0.75 + m.aggr / 220); m.x += dx / d * sp * dt; m.y += dy / d * sp * dt; }
      // choque con las secciones
      let nearest = null, nd = 1e9;
      for (const u of S.units) {
        const hold = u.broken <= 0;
        for (const a of u.ag) {
          if (!a.hp) continue;
          const ddx = m.x - a.x, ddy = m.y - a.y, dd = Math.hypot(ddx, ddy);
          if (dd < nd) { nd = dd; nearest = a; nearest.u = u; }
          if (hold && dd < 15) {
            const k = (15 - dd) / Math.max(dd, 0.01); m.x += ddx * k; m.y += ddy * k;
            u.contacts++; u.coh -= (0.1 + m.aggr / 400) * dt * (u.task && u.task.type === 'adv' ? 2 : 1);
            m.aggr = clamp(m.aggr + (u.task && u.task.type === 'adv' ? 5 : 1.4) * dt, 0, 100);
            if (m.family && u.task && u.task.type === 'adv' && !m.hurtF) { m.hurtF = true; S.hurtCivU++; S.pen += 10; G.addRep(-6, -4); G.msg('Tu avance ha arrollado a familias que estaban en el flanco.', 'bad'); }
          }
        }
        if (u.coh <= 0 && u.broken <= 0) { u.coh = 0; u.broken = 6; G.msg(`${u.name}: el cordón se rompe.`, 'bad'); Sfx.bad(); }
      }
      // proyectiles
      m.throwCd -= dt;
      if (m.type !== 'pacifico' && !m.family && m.aggr > 62 && m.throwCd <= 0 && nearest && nd < 330) {
        S.proj.push({ x: m.x, y: m.y, tx: nearest.x, ty: nearest.y, u: nearest.u, t: 0, dur: nd / 230 });
        m.throwCd = rnd(2.4, 4.5) * (1.4 - m.aggr / 150); m.thrown = 4;
      }
      // ataque a la sede
      if (m.y > 690 && m.x > 470 && m.x < 1030 && m.aggr > 50 && m.type !== 'pacifico') S.integrity = Math.max(0, S.integrity - 0.45 * dt);
      // obstáculos
      for (const w of this.WALLS) {
        const cx = clamp(m.x, w.x, w.x + w.w), cy = clamp(m.y, w.y, w.y + w.h), ex = m.x - cx, ey = m.y - cy, ed = Math.hypot(ex, ey);
        if (ed < 7) { if (ed < 0.01) m.y = w.y - 7; else { m.x = cx + ex / ed * 7; m.y = cy + ey / ed * 7; } }
      }
    }
    // separación ligera entre manifestantes
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) {
      const a = crowd[i], b = crowd[j]; if (a.state !== 'march' || b.state !== 'march') continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 11 && d > 0.01) { const k = (11 - d) / d * 0.5; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
    }
    S.crowd = crowd.filter((m) => !m.remove);
  },
  updateProj(dt) {
    const S = this.S;
    for (const p of S.proj) {
      p.t += dt; const k = Math.min(1, p.t / p.dur);
      p.px = lerp(p.x, p.tx, k); p.py = lerp(p.y, p.ty, k) - Math.sin(k * Math.PI) * 18;
      if (k >= 1) {
        p.dead = true; const u = p.u;
        let tgt = null, bd = 22;
        for (const a of u.ag) if (a.hp) { const d = Math.hypot(a.x - p.tx, a.y - p.ty); if (d < bd) { bd = d; tgt = a; } }
        const blockP = u.broken > 0 ? 0.4 : u.task ? 0.6 : 0.82;
        if (tgt && Math.random() > blockP) {
          if (Math.random() < 0.4) { tgt.hp = 0; S.hurtA++; u.coh -= 6; G.msg(`${u.name}: un agente herido por un objeto.`, 'bad'); Sfx.hit(); this.layout(u); }
          else u.coh -= 4;
        } else u.coh -= 1.2;
      }
    }
    S.proj = S.proj.filter((p) => !p.dead);
  },

  /* ---------- Fin y evaluación ---------- */
  finish(msg, failed) {
    const S = this.S; if (S.over) return; S.over = true;
    G.mode = 'report'; $('uip').classList.add('hidden'); $('dilema').classList.add('hidden'); document.body.classList.remove('uipmode');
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
    G.backToMenu = true;
    Enc.show(rating, `${score} puntos · +${xp} XP`, L);
  },

  /* ---------- Dibujo ---------- */
  render() {
    const S = this.S; if (!S) return;
    const z = this.cam.z, cy0 = (VH - this.BAR) / 2;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, VW, VH - this.BAR + 6); ctx.clip();
    ctx.translate(VW / 2, cy0); ctx.scale(z, z); ctx.translate(-this.cam.x, -this.cam.y);
    const x0 = this.cam.x - VW / 2 / z, x1 = this.cam.x + VW / 2 / z, y0 = this.cam.y - cy0 / z, y1 = this.cam.y + cy0 / z;
    // plaza y rejilla
    ctx.fillStyle = COL.walk; ctx.fillRect(260, -300, 980, 1300);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = Math.floor(x0 / 80) * 80; x < x1; x += 80) { ctx.moveTo(x, y0); ctx.lineTo(x, y1); }
    for (let y = Math.floor(y0 / 80) * 80; y < y1; y += 80) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(107,183,255,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(750, 380, 70, 0, TAU); ctx.arc(750, 380, 34, 0, TAU); ctx.stroke();
    // zona de protección
    ctx.strokeStyle = COL.amber; ctx.lineWidth = 1.5; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(470, 690); ctx.lineTo(1030, 690); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.amber; ctx.font = '11px monospace'; ctx.fillText('ZONA DE PROTECCIÓN', 482, 683);
    // edificios
    for (const w of this.WALLS) {
      ctx.fillStyle = w === this.WALLS[2] ? COL.comis : COL.bld; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.fillStyle = World.hatch; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = COL.bldEdge; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center'; ctx.fillText('SEDE INSTITUCIONAL', 750, 830);
    ctx.fillStyle = '#0b2036'; ctx.fillRect(560, 842, 380, 8); ctx.fillStyle = S.integrity > 50 ? COL.blue : COL.red; ctx.fillRect(560, 842, 380 * S.integrity / 100, 8); ctx.textAlign = 'left';
    // entrada de la multitud
    ctx.fillStyle = 'rgba(207,230,255,0.5)'; ctx.font = '12px monospace'; ctx.fillText('▼ CALLE DE ACCESO (norte)', 590, 14);
    // manifestantes
    for (const m of S.crowd) {
      if (m.x < x0 - 20 || m.x > x1 + 20 || m.y < y0 - 20 || m.y > y1 + 20) continue;
      if (m.state === 'down') { ctx.fillStyle = '#7e8da0'; ctx.beginPath(); ctx.ellipse(m.x, m.y, 8, 4, 0.5, 0, TAU); ctx.fill(); continue; }
      ctx.fillStyle = this.aggrColor(m.aggr); ctx.strokeStyle = '#06182b'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(m.x, m.y, 6.5, 0, TAU); ctx.fill(); ctx.stroke();
      if (m.family) { ctx.strokeStyle = '#46d3a6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.x, m.y, 10, 0, TAU); ctx.stroke(); }
      if (m.thrown > 0) { ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(m.x, m.y, 11 + Math.sin(G.t * 10), 0, TAU); ctx.stroke(); }
    }
    // proyectiles
    ctx.fillStyle = '#ffb020'; for (const p of S.proj) { ctx.beginPath(); ctx.arc(p.px || p.x, p.py || p.y, 3, 0, TAU); ctx.fill(); }
    // secciones
    const sel = S.units[this.sel];
    for (const u of S.units) {
      const isSel = u === sel;
      if (u.task) {
        const tx = u.task.m ? u.task.m.x : u.task.tx, ty = u.task.m ? u.task.m.y : u.task.ty;
        ctx.strokeStyle = u.task.type === 'adv' ? COL.amber : u.task.type === 'arr' ? COL.red : 'rgba(61,139,255,0.8)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.stroke();
      }
      const lx = Math.cos(u.face + Math.PI / 2), ly = Math.sin(u.face + Math.PI / 2);
      for (const a of u.ag) {
        if (!a.hp) { ctx.fillStyle = '#ff9f43'; ctx.fillRect(a.x - 5, a.y - 2, 10, 4); continue; }
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(u.face);
        ctx.fillStyle = u.broken > 0 ? '#5b7da3' : '#2d63d6'; ctx.strokeStyle = '#e8f3ff'; ctx.lineWidth = 1.5;
        ctx.fillRect(-3, -9, 6, 18); ctx.strokeRect(-3, -9, 6, 18);
        ctx.fillStyle = '#e8f3ff'; ctx.beginPath(); ctx.arc(-6, 0, 4, 0, TAU); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = isSel ? '#fff' : '#9fd0ff'; ctx.font = 'bold 14px monospace'; ctx.textAlign = 'center'; ctx.fillText(String(u.i + 1), u.x + lx * 0, u.y + 30); ctx.textAlign = 'left';
      ctx.fillStyle = '#0b2036'; ctx.fillRect(u.x - 22, u.y + 36, 44, 5); ctx.fillStyle = u.coh > 40 ? COL.blue : COL.red; ctx.fillRect(u.x - 22, u.y + 36, 44 * clamp(u.coh, 0, 100) / 100, 5);
      if (isSel) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(u.x, u.y, 58, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        if (this.order === 'ball' && u.role === 'mat') { ctx.strokeStyle = 'rgba(255,77,94,0.5)'; ctx.beginPath(); ctx.arc(u.x, u.y, 360, 0, TAU); ctx.stroke(); } }
    }
    ctx.restore();
  },
  aggrColor(a) {
    const mix = (c1, c2, t) => `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * t)).join(',')})`;
    const t = clamp(a, 0, 100) / 100, W = [223, 233, 243], A = [255, 176, 32], R = [255, 77, 94];
    return t < 0.5 ? mix(W, A, t * 2) : mix(A, R, (t - 0.5) * 2);
  },
};
