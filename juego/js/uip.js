'use strict';
/* UIP · Día de partido. Fase 1: control de acceso a los tornos (decisiones rápidas con la cola presionando).
   Fase 2: incidentes en la grada, consecuencia de lo que dejaste pasar y de imprevistos. */

const PERFILES = [
  ['familia', 'Familia con dos niños', '#7aa7d6'], ['local', 'Aficionado local con bufanda', '#2f6fd0'], ['ultra', 'Integrante de un grupo de animación', '#1b1b22'],
  ['joven', 'Grupo de jóvenes', '#c9a46c'], ['mayor', 'Abonado veterano', '#8a9a7a'], ['turista', 'Turista con mochila', '#b97b7b'],
];

/* Qué hace falta hacer con cada situación: acción correcta y puntuaciones por acción. */
const ACCESO = {
  limpio: { pasar: [6, 'Entra sin problemas.'], negar: [-10, 'No había motivo: queja del aficionado.', 1], detener: [-18, 'Detención sin motivo: grave desproporción.', 2] },
  navaja: { pasar: [-25, '¡Entra con un arma blanca!'], negar: [3, 'Denegar no basta: un arma blanca debe intervenirse.'], detener: [14, 'Correcto: se interviene el arma y se actúa con las garantías.'] },
  prohibido: { pasar: [-18, 'Entra con material pirotécnico.'], negar: [12, 'Se retira el material y se le deniega la entrada.'], detener: [-8, 'Desproporcionado: es una infracción administrativa.', 1] },
  sancionado: { pasar: [-22, 'Entra una persona con prohibición de acceso.'], negar: [12, 'Figura en la lista de sancionados: se le deniega la entrada.'], detener: [-8, 'Sin delito no procede detener.', 1] },
  falsa: { pasar: [-10, 'Entra con una entrada falsa.'], negar: [10, 'Entrada falsificada: no accede.'], detener: [-6, 'Se le deniega, no se detiene por esto.', 1] },
  ebrio: { pasar: [-18, 'Entra una persona ebria.'], negar: [10, 'Estado de embriaguez: se le deniega la entrada.'], detener: [-10, 'Ebrio no es delito: se le deniega.', 1] },
  sector: { pasar: [-14, 'Un aficionado rival entra por el acceso equivocado.'], negar: [8, 'Se le indica su acceso correcto.'], detener: [-10, 'No hay motivo para detenerle.', 1] },
  botella: { pasar: [-6, 'Entra con una botella de cristal.'], negar: [2, 'Se le deniega por una botella: se podía retirar y dejarle pasar.'], detener: [-12, 'Desproporcionado.', 1] },
};

const INCIDENTES = {
  navaja: { t: 'Persona con un arma blanca en la grada', d: 'Un espectador enseña una navaja a otro tras una discusión.', grave: true, opts: [
    { l: 'Acudir con apoyo, dar el alto y detenerle de forma controlada', sc: 14, p: 0.85, win: 'Detenido sin heridos.', lose: 'Forcejea y hiere levemente a un compañero.', fsc: -4, inj: 1 },
    { l: 'Desde lejos, pedir por megafonía que la guarde', sc: 2, p: 0.3, win: 'La guarda y se calma.', lose: 'No hace caso: alguien sale herido.', fsc: -14, inj: 1 },
    { l: 'Cargar contra la zona con las defensas', sc: -16, p: 0, lose: 'Cargaste en un área con familias: heridos y quejas.', fsc: -16, inj: 2, comp: 2 } ] },
  bengala: { t: 'Bengala encendida en la grada', d: 'Un grupo ha encendido una bengala. Hay humo y gente alrededor.', opts: [
    { l: 'Acudir con el equipo, retirarla y expulsar a quien la encendió', sc: 14, p: 0.85, win: 'Bengala retirada y persona expulsada.', lose: 'Se resiste, pero se retira la bengala.', fsc: 2 },
    { l: 'Pedir por megafonía que la apaguen', sc: 4, p: 0.45, win: 'La apagan.', lose: 'No hacen caso: el humo se extiende.', fsc: -8 },
    { l: 'Cargar contra el sector', sc: -16, p: 0, lose: 'Cargaste contra un sector con familias: heridos y quejas.', fsc: -16, inj: 2, comp: 2 } ] },
  petardos: { t: 'Petardos en la grada', d: 'Varios petardos explotan junto a un sector con niños.', opts: [
    { l: 'Localizar al autor, retirar el material y expulsarle', sc: 14, p: 0.8, win: 'Autor identificado y expulsado.', lose: 'Se pierde al autor entre la gente.', fsc: -2 },
    { l: 'Avisar por megafonía de que habrá sanciones', sc: 3, p: 0.4, win: 'Cesan los petardos.', lose: 'Siguen lanzándolos.', fsc: -8, inj: 1 } ] },
  pelea: { t: 'Pelea en la grada', d: 'Varios aficionados se pelean. Hay empujones y golpes.', grave: true, opts: [
    { l: 'Separar con el equipo, aislar a los agresores y atender a los heridos', sc: 14, p: 0.85, win: 'Pelea contenida sin más heridos.', lose: 'Un agente recibe un golpe al separar.', fsc: -3, inj: 1 },
    { l: 'Llamar a la calma por megafonía', sc: 4, p: 0.35, win: 'Se separan solos.', lose: 'La pelea crece.', fsc: -12, inj: 1 },
    { l: 'Cargar con las defensas contra todos', sc: -16, p: 0, lose: 'Golpeas a personas ajenas a la pelea: heridos y quejas.', fsc: -16, inj: 2, comp: 2 } ] },
  objeto: { t: 'Objetos lanzados al campo', d: 'Alguien lanza una botella de cristal al césped.', opts: [
    { l: 'Identificar al autor con cámaras y expulsarle', sc: 12, p: 0.75, win: 'Autor identificado y expulsado.', lose: 'No se le localiza a tiempo.', fsc: -3 },
    { l: 'Ignorarlo: es solo una botella', sc: -6, p: 0, lose: 'Otros imitan la acción y hay un herido.', fsc: -10, inj: 1 } ] },
  invasion: { t: 'Un aficionado salta al campo', d: 'Una persona salta al césped y corre hacia el área.', opts: [
    { l: 'Cordón en el campo y acompañarle fuera sin brusquedad', sc: 12, p: 0.85, win: 'Sale acompañado sin incidentes.', lose: 'Se escabulle un rato, pero se le acaba reteniendo.', fsc: 0 },
    { l: 'Perseguirle y placarle bruscamente ante todos', sc: -14, p: 0, lose: 'Lo placas con dureza ante miles de personas: queja y polémica.', fsc: -14, comp: 2 } ] },
  menor: { t: 'Menor perdido', d: 'Un niño llora: no encuentra a sus padres en la grada.', opts: [
    { l: 'Acompañarle al punto de información y avisar por megafonía', sc: 12, p: 0.95, win: 'Se reencuentra con su familia.', lose: 'Tarda en aparecer la familia, pero queda a salvo.', fsc: 2 },
    { l: 'Decirle que espere sentado a que lo encuentren', sc: -10, p: 0, lose: 'Un menor no se deja solo: se aleja y se pierde.', fsc: -10, comp: 1 } ] },
  indispuesto: { t: 'Persona indispuesta', d: 'Un abonado se ha desmayado en la grada.', opts: [
    { l: 'Despejar el espacio y avisar a los sanitarios', sc: 12, p: 0.95, win: 'Atendido por los sanitarios.', lose: 'Se recupera, atendido por los sanitarios.', fsc: 2 },
    { l: 'Dejarle en manos de quien tiene al lado', sc: -8, p: 0, lose: 'Tarda demasiado en llegar la ayuda.', fsc: -8, inj: 1 } ] },
};

const UIP = {
  S: null, opts: {}, uiT: 0,

  start(opts = {}) {
    if (!R3D.on) { G.msg('Este modo necesita 3D (WebGL) y tu dispositivo no lo admite.', 'warn'); return; }
    this.opts = opts; Sfx.init(); goFull(); G.clearMsgs();
    G.scene = 'uip'; G.mode = 'uip'; G.started = true; G.backToMenu = !opts.story;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); $('story').classList.add('hidden');
    $('uip').classList.remove('hidden'); document.body.classList.add('uipmode'); Sfx.setSiren(false); setTouch(null);
    // personas de la cola
    const plan = ['limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'limpio', 'ebrio', 'ebrio', 'navaja', 'prohibido', 'prohibido', 'botella', 'sancionado', 'sancionado', 'falsa', 'falsa', 'sector', 'sector', 'limpio'];
    for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]]; }
    const people = plan.map((k, i) => this.person(k, i));
    this.S = { phase: 1, t: 0, over: false, people, next: 0, queue: [], front: null, busy: 0, pressure: 20, sum1: 0, best1: 0, worst1: 0, comp: 0, inj: 0, inc: [], log: [], notes: [], handled: 0, auto: 0,
      aval: 0, t1: 110, arrive: 0, inci: [], i2: null, t2: 100, sum2: 0, best2: 0, worst2: 0, done2: 0, spawned: 0, entries: [], flags: {} };
    people.forEach((p) => { const a = ACCESO[p.kind]; p.best = Math.max(a.pasar[0], a.negar[0], a.detener[0]); p.worst = Math.min(a.pasar[0], a.negar[0], a.detener[0]); this.S.best1 += p.best; this.S.worst1 += p.worst; });
    R3D.reset(); R3D.cur = null;
    G.msg('Día de partido. Fase 1: controla el acceso. Decide rápido, pero con criterio.', 'ok');
    Tips.show('uip1', 'REVISAR muestra la entrada y la lista de sancionados; REGISTRAR, el contenido. Cuestan tiempo y la cola aprieta.');
    this.showPerson();
  },
  person(kind, i) {
    const pf = PERFILES[Math.floor(Math.random() * PERFILES.length)], p = { i, kind, prof: pf[0], name: pf[1], col: pf[2], cues: [], known: {}, searched: false, checked: false, x: 0, z: 14, tx: 0, tz: 14, st: 'wait', item: null, drunk: false, banned: false, falsa: false, sector: 'local' };
    if (kind === 'navaja') p.item = 'navaja'; else if (kind === 'prohibido') p.item = chance(0.65) ? 'bengala' : 'petardos'; else if (kind === 'botella') p.item = 'botella';
    if (kind === 'ebrio') p.drunk = true; if (kind === 'sancionado') p.banned = true; if (kind === 'falsa') p.falsa = true; if (kind === 'sector') p.sector = 'visitante';
    if (p.item && chance(0.72)) p.cues.push({ navaja: 'Se lleva la mano a la cintura al verte.', bengala: 'Lleva una mochila muy abultada y huele a pólvora.', petardos: 'Su mochila hace un ruido extraño al moverse.', botella: 'Se oye tintinear su bolsa.' }[p.item]);
    if (p.drunk && chance(0.9)) p.cues.push('Aliento a alcohol y camina con dificultad.');
    if (p.banned && chance(0.4)) p.cues.push('Su cara te suena de la lista de sancionados.');
    if (p.falsa && chance(0.3)) p.cues.push('La entrada tiene un aspecto extraño.');
    if (p.sector === 'visitante') p.cues.push('Su entrada es de un sector visitante, pero está en el acceso local.');
    if (kind === 'limpio' && chance(0.4)) p.cues.push(pick(['Sonríe y tiene la entrada en la mano.', 'Va tranquilo, charlando con los suyos.', 'Parece con prisa por entrar.']));
    if (kind !== 'limpio' && !p.cues.length && chance(0.5)) p.cues.push('Se muestra algo nervioso.');
    return p;
  },

  /* ---------- Fase 1: acceso ---------- */
  showPerson() {
    const S = this.S, p = S.front;
    $('u-person').classList.toggle('hidden', S.phase !== 1);
    if (!p) { $('u-pname').textContent = 'Esperando al siguiente aficionado…'; $('u-pcues').innerHTML = ''; $('u-pinfo').innerHTML = ''; this.btns(true); return; }
    $('u-pname').textContent = p.name + (p.sector === 'visitante' ? ' · entrada VISITANTE' : ' · entrada LOCAL');
    const cues = p.cues.map((c) => `<li>${c}</li>`).join('') || '<li>Sin nada llamativo.</li>';
    $('u-pcues').innerHTML = cues;
    const info = [];
    if (p.checked) info.push(p.falsa ? '<b class="bad">Entrada FALSA</b>' : '<b class="ok">Entrada válida</b>', p.banned ? '<b class="bad">En la lista de sancionados</b>' : '<b class="ok">No consta sanción</b>');
    if (p.searched) info.push(p.item ? `<b class="bad">Lleva: ${p.item}</b>` : '<b class="ok">No lleva nada ilícito</b>');
    $('u-pinfo').innerHTML = info.join('<br>');
    this.btns(S.busy > 0);
  },
  btns(dis) { document.querySelectorAll('#u-acts button').forEach((b) => { b.disabled = dis || !this.S.front || this.S.phase !== 1; }); },
  act(id) {
    const S = this.S; if (!S || S.over || S.phase !== 1 || S.busy > 0 || !S.front) return;
    const p = S.front; Sfx.ui();
    if (id === 'revisar') { if (p.checked) return; p.checked = true; S.busy = 1.8; S.pressure += 3; this.showPerson(); return; }
    if (id === 'registrar') { if (p.searched) return; p.searched = true; S.busy = 2.2; S.pressure += 4;
      if (p.kind === 'limpio' && !p.cues.length && chance(0.4)) { S.sum1 -= 4; S.comp += 0.5; S.log.push('✘ Registro a alguien sin ningún indicio: molestia innecesaria.'); G.addRep(-1, 0); }
      this.showPerson(); return; }
    const key = { pasar: 'pasar', negar: 'negar', detener: 'detener' }[id]; let kind = p.kind;
    let [sc, say, comp] = ACCESO[kind][key];
    if (kind === 'botella' && key === 'pasar' && p.searched) { sc = 8; say = 'Se le retira la botella y pasa.'; }
    S.sum1 += sc; S.comp += comp || 0; S.handled++;
    const good = sc >= 6; (good ? Sfx.ok : Sfx.bad).call(Sfx);
    if (!good) S.log.push(`✘ ${say}`);
    if (key === 'pasar') { if (sc < 0) this.leak(p, kind); p.st = 'pass'; p.tx = 0; p.tz = -22; } else { p.st = 'out'; p.tx = 16; p.tz = 6; if (key === 'detener' && sc > 0) { p.tx = 14; p.tz = 0; } }
    if (comp) G.addRep(-2 * comp, 0); if (sc >= 10) G.addRep(0, 1);
    G.msg((good ? '✔ ' : '✘ ') + say, good ? 'ok' : 'bad');
    S.queue = S.queue.filter((q) => q !== p); S.front = null; S.pressure = Math.max(0, S.pressure - 7); S.busy = 0.8; S.moving = [...(S.moving || []), p];
    this.advance();
  },
  leak(p, kind) { const S = this.S; if (kind === 'ebrio') S.inc.push('pelea'); else if (kind === 'sancionado') S.inc.push('pelea', 'objeto'); else if (kind === 'sector') S.inc.push('pelea'); else if (kind === 'prohibido') S.inc.push(p.item); else if (kind === 'navaja') S.inc.push('navaja'); else if (kind === 'botella') S.inc.push('objeto'); },
  advance() { const S = this.S; if (!S.front && S.queue.length) { S.front = S.queue[0]; S.front.st = 'front'; this.showPerson(); } else this.showPerson(); },

  /* ---------- Fase 2: grada ---------- */
  startPhase2() {
    const S = this.S; S.phase = 2; S.t = 0; $('u-person').classList.add('hidden'); $('u-list').classList.remove('hidden');
    const kinds = [...S.inc]; ['invasion', 'menor', 'indispuesto', 'objeto'].sort(() => Math.random() - 0.5).slice(0, 2 + (S.inc.length < 2 ? 1 : 0)).forEach((k) => kinds.push(k));
    const times = kinds.map((_, i) => 4 + i * (80 / Math.max(1, kinds.length)) + rnd(-3, 3));
    S.plan2 = kinds.map((k, i) => ({ k, at: times[i] })).sort((a, b) => a.at - b.at);
    S.t2 = 105;
    G.msg(S.inc.length ? `Fase 2: en la grada se han colado ${S.inc.length} problema(s) del acceso.` : 'Fase 2: acceso limpio. Atiende los imprevistos de la grada.', S.inc.length ? 'warn' : 'ok');
    Tips.show('uip2', 'toca un incidente de la lista para decidir cómo actuar. Los graves empeoran si tardas.');
    G.mode = 'uip'; this.refreshList();
  },
  spawnInc(k) {
    const S = this.S, d = INCIDENTES[k]; if (!d) return;
    const z = -(24.5 + rnd(0, 9)), tier = Math.round((-z - 23) / 1.6), inc = { id: ++S.spawned, k, d, x: 100 + rnd(-30, 30), z, y: 0.9 + tier * 0.9, ttl: d.grave ? 38 : 55, res: false };
    S.inci.push(inc); Sfx.radio(); G.msg(`INCIDENTE: ${d.t}`, d.grave ? 'bad' : 'warn');
    let best = 0, worst = 0; d.opts.forEach((o) => { best = Math.max(best, o.sc); }); S.best2 += best; S.worst2 += Math.min(...d.opts.map((o) => Math.min(o.sc, o.fsc !== undefined ? o.fsc : o.sc)));
    this.refreshList();
  },
  openInc(id) {
    const S = this.S, inc = S.inci.find((x) => x.id === id); if (!inc || inc.res || S.over) return;
    G.mode = 'dilema'; $('d-title').textContent = inc.d.t; $('d-text').textContent = inc.d.d;
    const box = $('d-opts'); box.innerHTML = '';
    inc.d.opts.forEach((o) => {
      const b = document.createElement('button'); b.className = 'act lv' + (o.sc < 0 ? 3 : o.sc > 10 ? 1 : 2); b.innerHTML = `<span><b>${o.l}</b></span>`;
      b.onclick = () => this.resolve(inc, o); box.appendChild(b);
    });
    const c = document.createElement('button'); c.className = 'act ghost'; c.textContent = 'Volver'; c.onclick = () => { $('dilema').classList.add('hidden'); G.mode = 'uip'; }; box.appendChild(c);
    $('dilema').classList.remove('hidden');
  },
  resolve(inc, o) {
    const S = this.S; inc.res = true; $('dilema').classList.add('hidden'); G.mode = 'uip';
    const ok = Math.random() < o.p; let sc = ok ? o.sc : (o.fsc !== undefined ? o.fsc : o.sc);
    S.sum2 += sc; S.done2++;
    if (!ok) { S.inj += o.inj || 0; S.comp += o.comp || 0; }
    const text = ok ? o.win : o.lose; (sc >= 6 ? Sfx.ok : Sfx.bad).call(Sfx);
    G.msg((sc >= 6 ? '✔ ' : '✘ ') + text, sc >= 6 ? 'ok' : 'bad'); if (sc < 6) S.log.push(`✘ ${inc.d.t}: ${text}`);
    if (o.comp && !ok) G.addRep(-3 * o.comp, -2); else if (sc >= 10) G.addRep(1, 1);
    S.inci = S.inci.filter((x) => x !== inc); this.refreshList();
  },
  refreshList() {
    const S = this.S, box = $('u-list'); if (!S || S.phase !== 2) return;
    const html = S.inci.length ? S.inci.map((x, i) => `<div class="citem p-${x.d.grave ? 'alta' : 'media'}" data-id="${x.id}"><small>${i + 1} · ${x.d.grave ? 'GRAVE' : 'INCIDENTE'}</small><b>${x.d.t}</b><span>${Math.max(0, Math.ceil(x.ttl))} s</span></div>`).join('') : '<div class="citem"><small>GRADA</small><b>Sin incidentes</b><p>Tranquilidad por ahora. Vigila.</p></div>';
    if (html !== box.dataset.h) { box.innerHTML = html; box.dataset.h = html; }
  },

  /* ---------- Bucle ---------- */
  update(dt) {
    const S = this.S; if (!S || S.over) return;
    S.t += dt; S.busy = Math.max(0, S.busy - dt);
    if (S.phase === 1) {
      // llegadas
      S.arrive -= dt;
      if (S.arrive <= 0 && S.next < S.people.length) { const p = S.people[S.next++]; p.x = 0; p.z = 14 + S.queue.length * 1.2; S.queue.push(p); S.arrive = rnd(3.4, 5.2); if (!S.front) this.advance(); }
      S.pressure = clamp(S.pressure + dt * (S.queue.length * 0.55 - 0.9), 0, 100);
      if (S.pressure >= 100) {
        S.aval++; S.pressure = 55; G.msg('¡Avalancha en los tornos! Entran varias personas sin control.', 'bad'); Sfx.bad(); G.addRep(-3, -3);
        for (let i = 0; i < 3 && S.queue.length; i++) { const p = S.queue.shift(); this.leak(p, p.kind); S.sum1 -= 6; S.handled++; p.st = 'pass'; p.tx = 0; p.tz = -22; S.moving = [...(S.moving || []), p]; if (p === S.front) S.front = null; }
        this.advance();
      }
      S.moving = (S.moving || []).filter((p) => p.st !== 'gone');
      for (const p of [...S.queue, ...S.moving]) {
        let tx = p.tx, tz = p.tz;
        if (p.st === 'wait' || p.st === 'front') { const idx = S.queue.indexOf(p); tx = idx > 0 ? (idx % 2 ? 0.7 : -0.7) : 0; tz = -10.4 + idx * 1.3; p.tx = tx; p.tz = tz; }
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
        if (d > 0.08) { const sp = Math.min(d, (p.st === 'pass' || p.st === 'out' ? 3.2 : 2.6) * dt); p.x += dx / d * sp; p.z += dz / d * sp; p.a = Math.atan2(dz, dx); p.walk = 1; } else { p.walk = 0; if (p.st === 'pass' || p.st === 'out') p.st = 'gone'; }
      }
      if (S.t >= S.t1 || (S.next >= S.people.length && !S.queue.length && !S.front && S.handled >= S.people.length - 0)) this.endPhase1();
    } else {
      const spawn = S.plan2.filter((x) => x.at <= S.t); spawn.forEach((x) => { this.spawnInc(x.k); S.plan2.splice(S.plan2.indexOf(x), 1); });
      for (const inc of [...S.inci]) {
        inc.ttl -= dt;
        if (inc.ttl <= 0) {
          S.inci = S.inci.filter((x) => x !== inc); S.done2++; const grave = inc.d.grave; S.sum2 += grave ? -16 : -8; S.inj += grave ? 2 : 1; S.comp += 0.5;
          S.log.push(`✘ ${inc.d.t}: no se atendió a tiempo.`); G.msg(`Sin atender: ${inc.d.t}. Hay heridos.`, 'bad'); Sfx.bad(); G.addRep(-2, -3); this.refreshList();
        }
      }
      if (S.t >= S.t2 || (!S.plan2.length && !S.inci.length && S.t > 20)) this.finish();
    }
    this.uiT += dt; if (this.uiT > 0.15) { this.uiT = 0; this.refreshUi(); if (S.phase === 2) this.refreshList(); }
  },
  endPhase1() {
    const S = this.S; if (S.phase !== 1) return;
    // los que no se atendieron pasan sin control
    [...S.queue, ...(S.front && !S.queue.includes(S.front) ? [S.front] : []), ...S.people.slice(S.next)].forEach((p) => { this.leak(p, p.kind); S.sum1 -= 5; S.auto++; });
    const span = Math.max(1, S.best1 - S.worst1); S.s1 = Math.round(clamp(((S.sum1 - S.worst1) / span) * 100, 0, 100));
    if (S.auto) S.log.push(`✘ ${S.auto} persona(s) pasaron sin ningún control.`);
    G.msg(`Fase 1 terminada: ${S.s1} puntos. Ahora, la grada.`, 'ok');
    S.phase = 2; this.startPhase2();
  },
  refreshUi() {
    const S = this.S; if (!S) return;
    if (S.phase === 1) {
      const rem = Math.max(0, Math.ceil(S.t1 - S.t)); $('u-time').textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
      $('u-ph').textContent = 'Fase 1 · Acceso'; $('u-l1').textContent = 'Cola'; $('u-bar1').style.width = clamp(S.pressure, 0, 100) + '%';
      $('u-st').textContent = `Atendidos ${S.handled}/${S.people.length} · En cola ${S.queue.length} · Quejas ${Math.floor(S.comp)}`;
      this.btns(S.busy > 0);
      $('u-busy').style.width = S.busy > 0 ? '100%' : '0%';
    } else {
      const rem = Math.max(0, Math.ceil(S.t2 - S.t)); $('u-time').textContent = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, '0')}`;
      $('u-ph').textContent = 'Fase 2 · Grada'; $('u-l1').textContent = 'Orden'; $('u-bar1').style.width = clamp(100 - S.inci.length * 25 - S.inj * 6, 0, 100) + '%';
      $('u-st').textContent = `Resueltos ${S.done2} · Heridos ${S.inj} · Quejas ${Math.floor(S.comp)}`;
    }
  },
  finish(msg, failed) {
    const S = this.S; if (!S || S.over) return; S.over = true;
    G.mode = 'report'; $('uip').classList.add('hidden'); $('dilema').classList.add('hidden'); document.body.classList.remove('uipmode'); setTouch(null);
    const aborted = failed === 'abort';
    if (S.s1 === undefined) { const span = Math.max(1, S.best1 - S.worst1); S.s1 = Math.round(clamp(((S.sum1 - S.worst1) / span) * 100, 0, 100)); }
    const span2 = Math.max(1, S.best2 - S.worst2), s2 = S.done2 ? Math.round(clamp(((S.sum2 - S.worst2) / span2) * 100, 0, 100)) : 50;
    let score = Math.round(S.s1 * 0.5 + s2 * 0.5 - 3 * S.inj - 4 * Math.floor(S.comp)); if (failed) score -= 20;
    score = Math.round(clamp(score, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const clean = S.inj === 0 && S.comp < 1, xp = Math.round(score * 2.2 * (aborted ? 0.2 : 1));
    if (clean && !failed) G.addRep(4, 5);
    Save.data.xp += xp; Save.data.stats.operaciones = (Save.data.stats.operaciones || 0) + 1; Save.save();
    const L = [`<b>${msg || 'Operativo finalizado.'}</b>`, `<b>Fase 1 · Acceso:</b> ${S.s1} puntos (${S.handled} atendidos, ${S.auto + S.aval * 3} sin control)`, `<b>Fase 2 · Grada:</b> ${s2} puntos`, `<b>Heridos:</b> ${S.inj} · <b>Quejas:</b> ${Math.floor(S.comp)} · <b>Avalanchas:</b> ${S.aval}`];
    [...new Set(S.log)].slice(0, 8).forEach((l) => L.push(l));
    L.push('<i>En eventos deportivos se combinan prevención en los accesos, proporcionalidad y atención a las personas más vulnerables (art. 5.2 LO 2/1986).</i>');
    this.result = { score, rating, failed: !!failed, clean, injuries: S.inj, complaints: Math.floor(S.comp), navaja: S.inc.includes('navaja'), aval: S.aval, s1: S.s1, s2 };
    if (this.opts.story) G.onClose = () => Story.missionDone('uip', this.result);
    Enc.show(rating, `${score} puntos · +${xp} XP`, L);
  },
};
