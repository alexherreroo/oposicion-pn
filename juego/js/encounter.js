'use strict';
/* Intervención por turnos: escalera de respuesta y evaluación de proporcionalidad */

const ACTIONS = [
  { id: 'obs', lv: 0, tag: 'Presencia', label: 'Observar y mantener distancia' },
  { id: 'verbal', lv: 1, tag: 'Verbal', label: 'Dar órdenes verbales («¡Policía, identifíquese!»)' },
  { id: 'doc', lv: 1, tag: 'Control', label: 'Pedir documentación' },
  { id: 'cacheo', lv: 1, tag: 'Control', label: 'Cacheo superficial' },
  { id: 'refuerzo', lv: 0, tag: 'Apoyo', label: 'Pedir refuerzos a Central' },
  { id: 'reducir', lv: 2, tag: 'Reducción', label: 'Reducir y esposar' },
  { id: 'defensa', lv: 3, tag: 'Defensa', label: 'Defensa extensible' },
  { id: 'arma', lv: 4, tag: 'Arma de fuego', label: 'Arma de fuego' },
];
const ACTITUD = [
  'Se muestra tranquilo y colabora.',
  'Está nervioso, rehúye la mirada y responde con evasivas.',
  'Se muestra agresivo: increpa, se encara y aprieta los puños.',
  'Mantiene una mano oculta en la cintura y amenaza con violencia.',
];
const ACTITUD_GRUPO = [
  'Ya se han separado y escuchan.',
  'Siguen discutiendo a gritos, pero sin llegar a las manos.',
  'Se empujan y se golpean entre ellos.',
  'Uno de ellos ha sacado un arma blanca.',
];
const NOMBRES = ['Varón de unos 30 años', 'Mujer joven', 'Varón de mediana edad', 'Varón joven', 'Mujer de mediana edad'];

function makeSuspect(kind) {
  const dist = { identidad: [0.55, 0.3, 0.1, 0.05], altercado: [0, 0.6, 0.32, 0.08], persecucion: [0.2, 0.4, 0.28, 0.12] }[kind];
  let r = Math.random(), threat = 0;
  for (let i = 0; i < 4; i++) { r -= dist[i]; if (r <= 0) { threat = i; break; } }
  const base = [10, 35, 60, 75][threat];
  const s = {
    kind, group: kind === 'altercado', threat, tension: clamp(base + rnd(-8, 8), 0, 95),
    name: kind === 'altercado' ? pick(['Dos varones', 'Una pareja', 'Dos mujeres', 'Dos jóvenes']) : pick(NOMBRES),
    suspicious: kind === 'identidad' ? chance(0.7) : true,
    warrant: chance(kind === 'persecucion' ? 0.25 : 0.15),
    item: chance(0.35) ? pick(['droga', 'navaja', 'objeto robado']) : null,
    armed: false, status: 'activo', warrantKnown: false, itemFound: false, injured: false,
  };
  if (threat === 3) { s.armed = true; s.item = pick(['arma', 'navaja']); }
  return s;
}

const Enc = {
  call: null, npc: null, s: null, log: [], over: false,

  start(call, npc) {
    G.mode = 'enc';
    this.call = call; this.npc = npc; this.s = npc.s;
    this.log = []; this.over = false; this.turn = 0; this.pen = 0; this.bonus = 0; this.maxLv = 0;
    this.excess = 0; this.firearm = false; this.unjustFire = false; this.notes = [];
    this.hp0 = G.p.hp; this.backupIn = -1; this.backup = false; this.abandon = false; this.initThreat = this.s.threat;
    if (call.struggle) { this.s.tension = clamp(this.s.tension + 15, 0, 95); }
    this.say(call.type === 'altercado' ? `Llegas a la zona. ${this.s.name} discuten acaloradamente.` :
      call.type === 'persecucion' ? `Has alcanzado al sospechoso: ${this.s.name.toLowerCase()}.` :
        `Te aproximas a ${this.s.name.toLowerCase()} para un control de identidad.`);
    this.say(this.actitud());
    document.getElementById('enc').classList.remove('hidden');
    this.render();
  },

  actitud() { return (this.s.group ? ACTITUD_GRUPO : ACTITUD)[this.s.threat]; },
  say(t, cls) { this.log.push({ t, cls: cls || '' }); if (this.log.length > 40) this.log.shift(); },

  allowed() {
    const s = this.s;
    let a = Math.min(4, s.threat + 1);
    if (s.warrantKnown || (s.itemFound && s.item && s.item !== 'nada')) a = Math.max(a, 2);
    return a;
  },

  hurt(n, why) {
    n = Math.round(n); G.p.hp = Math.max(0, G.p.hp - n); Sfx.hit();
    this.say(`${why} (−${n} salud)`, 'bad');
  },

  render() {
    const s = this.s, $ = (id) => document.getElementById(id);
    $('enc-title').textContent = this.call.title;
    $('enc-desc').textContent = `${s.name}. ${this.actitud()}`;
    $('enc-tens').style.width = clamp(s.tension, 0, 100) + '%';
    $('enc-hp').style.width = clamp(G.p.hp, 0, 100) + '%';
    const lg = $('enc-log');
    lg.innerHTML = this.log.slice(-7).map((l) => `<div class="${l.cls}">${l.t}</div>`).join('');
    lg.scrollTop = lg.scrollHeight;
    const box = $('enc-actions'); box.innerHTML = '';
    const add = (id, lv, tag, label, extra) => {
      const b = document.createElement('button');
      b.className = 'act lv' + lv + (extra || '');
      b.innerHTML = `<span class="tag">${tag}</span> ${label}`;
      b.onclick = () => this.act(id);
      box.appendChild(b);
    };
    if (this.over) return;
    if (s.status !== 'activo') { add('cerrar', 0, 'Cierre', 'Cerrar la intervención y redactar el informe'); return; }
    for (const a of ACTIONS) {
      if (a.id === 'refuerzo' && (this.backup || this.backupIn >= 0)) continue;
      add(a.id, a.lv, a.tag, a.label);
    }
    add('cerrar', 0, 'Cierre', 'Dar por terminada la intervención (dejar marchar)', ' ghost');
  },

  /* Penaliza la desproporción: lv > permitido */
  proportion(lv) {
    if (lv < 2) return 0;
    const over = Math.max(0, lv - this.allowed());
    if (over > 0) {
      this.excess += over; this.pen += 14 * over; Save.data.stats.excesos++;
      G.addRep(-5 * over, -4 * over);
      this.say(`Fuerza desproporcionada: respuesta de nivel ${lv} ante una amenaza de nivel ${this.s.threat}.`, 'bad');
      Sfx.bad();
    }
    return over;
  },

  act(id) {
    if (this.over) return;
    const s = this.s;
    if (id === 'cerrar') { this.close(); return; }
    const A = ACTIONS.find((x) => x.id === id);
    this.turn++; Save.data.stats.turnos++;
    this.maxLv = Math.max(this.maxLv, A.lv);
    const riskBefore = s.threat;
    const p = (arr) => arr[s.threat];
    let used = false;

    switch (id) {
      case 'obs':
        if (s.threat === 0) { s.tension = Math.max(0, s.tension - 5); this.say('Mantienes la distancia y la situación se serena.'); }
        else { s.tension += 6; this.say('Mientras observas, la tensión sigue creciendo. Conviene actuar.'); }
        if (s.armed) this.say('Observas un bulto sospechoso bajo la ropa.', 'warn');
        break;
      case 'verbal': {
        if (Math.random() < p([1, 0.55, 0.25, 0.05])) {
          if (s.threat > 0) { s.threat--; s.tension = Math.max(10, s.tension - 30); this.say('Tu tono firme y sereno funciona: el sujeto se calma.', 'ok'); }
          else { s.tension = Math.max(0, s.tension - 25); this.say('Colabora de buen grado.', 'ok'); }
        } else { s.tension += 12; this.say(s.threat >= 3 ? 'Ignora tus órdenes y no suelta el arma.' : 'No hace caso y te responde con insultos.', 'warn'); }
        break;
      }
      case 'doc': {
        if (s.threat <= 1 && (s.threat === 0 || chance(0.7))) {
          s.warrantKnown = s.warrant; s.status = 'identificado';
          this.say(s.group ? 'Ambos aportan su documentación y quedan identificados.' : 'Aporta su DNI y queda identificado.', 'ok');
          if (s.warrant) { this.say('¡Consta una requisitoria judicial en vigor! Hay base legal para detenerle.', 'warn'); s.status = 'activo'; }
        } else { s.tension += 10; this.say('Se niega a identificarse y se pone más tenso.', 'warn'); }
        break;
      }
      case 'cacheo': {
        if (!(s.suspicious || s.item || s.threat >= 1)) { this.pen += 8; G.addRep(-2, -1); this.say('Cacheo sin indicios que lo justifiquen: puede ser una actuación arbitraria.', 'bad'); }
        if (s.threat >= 2) { s.tension += 15; this.say('No se deja registrar y forcejea.', 'warn'); }
        else {
          s.itemFound = true;
          if (s.item) {
            this.say(`Hallas: ${s.item}.`, 'ok');
            if (s.item === 'arma') { s.armed = false; this.say('Retiras el arma con seguridad antes de que pueda usarla.', 'ok'); }
          } else this.say('No lleva nada ilícito.');
          if (s.threat === 1 && chance(0.25)) { s.tension += 20; this.say('Se pone nervioso con el registro.', 'warn'); }
        }
        break;
      }
      case 'refuerzo':
        this.backupIn = 2; this.say('Central: «Recibido, patrulla de apoyo en camino».'); Sfx.radio();
        if (this.initThreat >= 2) this.bonus += 5;
        break;
      case 'reducir': {
        this.proportion(2); used = true;
        const pr = p([0.95, 0.85, 0.55, 0.25]) + (this.backup ? 0.25 : 0);
        if (Math.random() < pr) {
          s.status = 'detenido';
          const just = s.warrantKnown || s.itemFound || s.threat >= 1;
          if (just) { this.bonus += 10; this.say('Reduces y esposas al sujeto con las garantías debidas.', 'ok'); }
          else { this.pen += 10; this.say('Detención sin base clara: el sujeto era colaborador.', 'bad'); }
        } else {
          this.hurt(rnd(10, 18), 'Forcejea y te golpea al intentar reducirle');
          s.tension += 15; if (s.threat < 3) s.threat++;
          if (s.threat === 3 && !s.armed) { s.armed = true; s.item = s.item || 'navaja'; this.say('¡Ha sacado una navaja!', 'bad'); }
        }
        break;
      }
      case 'defensa': {
        this.proportion(3); used = true;
        if (Math.random() < p([0.95, 0.9, 0.8, 0.55])) {
          s.status = 'detenido'; s.injured = true;
          this.say('Neutralizas la agresión con la defensa y esposas al sujeto. Hay lesiones leves.', s.threat >= 2 ? 'ok' : 'warn');
          if (s.threat >= 2) this.bonus += 8;
        } else this.hurt(rnd(10, 16), 'Esquiva el golpe y te alcanza');
        break;
      }
      case 'arma': {
        this.firearm = true; used = true;
        const legit = s.threat >= 3 && s.armed;
        this.say('Uso de arma de fuego: solo procede ante riesgo grave para la vida (art. 5.2.d LO 2/1986).', 'warn');
        if (!legit) { this.unjustFire = true; this.pen += 60; G.addRep(-25, -25); Save.data.stats.excesos += 2; Sfx.bad(); this.say('No existía amenaza letal. Asuntos Internos abrirá un expediente.', 'bad'); s.status = 'herido'; s.injured = true; }
        else if (Math.random() < 0.9) { s.status = 'herido'; s.injured = true; this.say('Neutralizas la amenaza. Se solicita ambulancia y se abre el informe obligatorio de uso de arma.', 'ok'); this.bonus += 6; }
        else this.hurt(rnd(18, 28), 'Fallas el disparo y el agresor te hiere');
        break;
      }
    }

    // Riesgo por respuesta insuficiente
    if (s.status === 'activo' && !used && s.threat >= 2 && A.lv < s.threat && !this.backup && id !== 'refuerzo' && chance(0.4)) {
      this.hurt(8 * (s.threat - 1) + rnd(0, 6), 'La respuesta es demasiado tímida y el sujeto te agrede');
    }
    // Deriva y escalada
    if (s.status === 'activo') {
      if (s.threat >= 1) s.tension += 4;
      if (s.tension >= 100 && s.threat < 3) {
        s.threat++; s.tension = 62; this.say('La situación se agrava.', 'bad');
        if (s.threat === 3 && !s.armed) { s.armed = true; s.item = s.item || 'navaja'; this.say('¡Saca un arma blanca!', 'bad'); }
      }
      s.tension = clamp(s.tension, 0, 100);
      if (s.threat >= 3 && s.armed && s.tension >= 70 && id !== 'arma' && chance(0.5)) this.hurt(rnd(12, 22), 'El sujeto armado te ataca');
    }
    // Refuerzos
    if (this.backupIn > 0) {
      this.backupIn--;
      if (this.backupIn === 0) {
        this.backup = true; this.backupIn = -1; s.tension = Math.max(0, s.tension - 25);
        this.say('Llega la patrulla de apoyo: la superioridad numérica rebaja la tensión.', 'ok'); Sfx.ok();
      }
    }
    if (G.p.hp <= 0) { this.fail(); return; }
    this.render();
  },

  fail() {
    this.over = true;
    this.say('Quedas fuera de combate. Compañeros de la unidad toman el relevo.', 'bad');
    this.finish('Agente herido de gravedad', true);
  },

  close() {
    const s = this.s;
    if (s.status === 'activo') {
      if (s.threat === 0 || (s.threat === 1 && s.tension < 30)) { s.status = 'liberado'; if (s.warrantKnown) { this.pen += 20; this.say('Dejas marchar a alguien con requisitoria.', 'bad'); } }
      else { this.abandon = true; this.pen += 30; G.addRep(-4, -10); this.say('Abandonas una intervención con riesgo sin resolverla.', 'bad'); }
    }
    this.over = true;
    this.finish();
  },

  finish(forcedTitle, hurtOut) {
    const s = this.s, c = this.call;
    let score = { identidad: 100, altercado: 105, persecucion: 110 }[c.type] || 100;
    score -= this.pen; score += this.bonus;
    const dmg = this.hp0 - G.p.hp; score -= dmg * 0.3;
    if (this.turn > 8) score -= (this.turn - 8) * 2;
    const clean = this.excess === 0 && !this.unjustFire && !this.abandon && !hurtOut;
    if (clean && this.maxLv <= 1 && s.status !== 'activo') { score += 15; this.notes.push('Resolución con el mínimo de fuerza necesario (+15).'); }
    score = Math.round(clamp(score, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const mult = { identidad: 1, altercado: 1.2, persecucion: 1.4 }[c.type] || 1;
    let xp = Math.round(score * mult);
    if (hurtOut) xp = Math.round(xp * 0.3);
    if (clean) G.addRep(3, 4);
    if (!clean && !hurtOut) G.addRep(0, -1);

    const st = Save.data.stats;
    if (s.status === 'detenido') st.detenciones++;
    if (s.status === 'identificado' || s.status === 'liberado') st.identificaciones++;
    if (c.type === 'persecucion') st.persecuciones++;
    st.avisos++;
    Save.data.xp += xp; Save.save();

    const L = [];
    const resultado = { detenido: 'Detenido', identificado: 'Identificado', liberado: 'Liberado', herido: 'Herido (asistencia sanitaria)', activo: 'Sin resolver' }[s.status] || s.status;
    L.push(`<b>Resultado:</b> ${forcedTitle || resultado}`);
    L.push(`<b>Nivel máximo de fuerza empleado:</b> L${this.maxLv} · <b>Nivel adecuado por amenaza:</b> L${Math.min(4, this.initThreat + 1)} o inferior`);
    L.push(`<b>Proporcionalidad:</b> ${this.excess === 0 && !this.unjustFire ? 'correcta ✔' : 'desproporcionada ✘'}`);
    if (dmg > 0) L.push(`<b>Lesiones al agente:</b> ${dmg} puntos de salud`);
    if (s.warrant) L.push(s.warrantKnown ? 'Tenía requisitoria en vigor y fue localizada.' : 'Tenía una requisitoria que no llegaste a comprobar.');
    if (s.item) L.push(s.itemFound ? `Objeto localizado: ${s.item}.` : `Llevaba ${s.item} y no llegó a localizarse.`);
    this.notes.forEach((n) => L.push(n));
    L.push('<i>Principios: congruencia, oportunidad y proporcionalidad (art. 5.2.c LO 2/1986).</i>');
    this.show(`${rating}`, `${score} puntos · +${xp} XP`, L);

    G.lastScore = score; G.endCall(c, s, hurtOut ? 'herido' : 'ok');
    document.getElementById('enc').classList.add('hidden');
  },

  show(rating, sub, lines) {
    G.mode = 'report';
    const r = document.getElementById('report');
    document.getElementById('rep-rating').textContent = rating;
    document.getElementById('rep-rating').className = 'rate r' + rating;
    document.getElementById('rep-sub').textContent = sub;
    document.getElementById('rep-lines').innerHTML = lines.map((l) => `<div>${l}</div>`).join('');
    r.classList.remove('hidden');
  },
};
