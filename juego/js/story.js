'use strict';
/* Modo Historia v2: prólogo, seis capítulos y epílogo con cuatro finales.
   Las decisiones cambian diálogos, material, relaciones y final. Personajes y hechos ficticios. */

const WHO = {
  'Narrador': ['N', '#7aa7d6'], 'Oficial Mora': ['M', '#35d39a'], 'Central': ['C', '#ffb020'], 'Inspector Vidal': ['V', '#6ea8ff'],
  'Subinspectora Castro': ['S', '#ff7a8a'], 'Inspector Salgado': ['I', '#c9a46c'], 'Tú': ['TÚ', '#9fd0ff'],
};
const NAR = 'Narrador', MORA = 'Oficial Mora', CEN = 'Central', VID = 'Inspector Vidal', CAS = 'Subinspectora Castro', SAL = 'Inspector Salgado';
const sl = (who, text) => ({ who, text });

const Story = {
  ST: null, cur: null, replay: false, typing: null,

  /* ---------- Guion ---------- */
  PLOT: [
    { id: 'p0', title: 'Prólogo · Ávila', beats: [
      { t: 'slides', slides: [
        sl(NAR, 'Escuela Nacional de Policía, Ávila. Tras meses de estudio, prácticas y pruebas físicas, hoy recibes tu destino: Seguridad Ciudadana en una gran ciudad.'),
        sl(MORA, 'Te doy la bienvenida. Soy el oficial Mora y seré tu tutor. Regla número uno: la fuerza, la justa y proporcionada. Regla número dos: antes de actuar, mira.') ] },
      { t: 'choice', q: '¿Cómo te presentas ante tu tutor?', opts: [
        { l: 'Con humildad: vengo a aprender de quien lleva años en la calle.', set: { humilde: 1 }, rep: [3, 0], rel: { mora: 1 }, reply: [MORA, 'Eso es buena señal. Aquí se aprende escuchando a la gente.'] },
        { l: 'Con ambición: quiero llegar a un grupo especial.', set: { ambicion: 1 }, rep: [0, 3], rel: { castro: 1 }, reply: [MORA, 'Ambición no te falta. Que no te ciegue: lo importante no es llegar, sino cómo.'] } ] },
    ] },
    { id: 'c1', title: 'Capítulo 1 · Primer turno', beats: [
      { t: 'slides', slides: [sl(CEN, 'Indicativo en servicio. Se le irán asignando avisos. Atienda tres servicios. Priorice los urgentes: una riña no espera.'), sl(MORA, 'Te dejo el coche y la radio. Presencia, voz y, solo si hace falta, contacto físico. Recuerda que algunos avisos no tienen sospechoso: ahí lo que cuenta es el procedimiento.')] },
      { t: 'mission', kind: 'patrol', need: 3, key: 'patrol1' },
      { t: 'fn', run: 'afterPatrol1' },
    ] },
    { id: 'c2', title: 'Capítulo 2 · Turno de noche', beats: [
      { t: 'slides', slides: [sl(NAR, 'Pasan las semanas y el turno de noche se te hace familiar: bares, sirenas, algún susto. Una madrugada, Mora para a un conductor que va algo rápido.'),
        sl(MORA, 'Es un amigo de toda la vida, ya me conoces. Va un poco pasado de velocidad, nada más. Tú eres quien lleva el talonario…')] },
      { t: 'choice', q: '¿Qué haces con la denuncia?', opts: [
        { l: 'Tramitarla: la ley es igual para todos.', set: { multa: 'tramitar' }, rep: [2, 2], rel: { mora: -1 }, reply: [MORA, 'No me ha hecho gracia… pero tienes razón. Mañana se lo cuento yo.'] },
        { l: 'Dejarlo pasar: es un conocido y solo iba un poco rápido.', set: { multa: 'tapar' }, rep: [0, -4], rel: { mora: 1 }, reply: [MORA, 'Gracias. Esto queda entre nosotros.'] } ] },
      { t: 'slides', slides: [sl(CEN, 'Turno de noche. Atienda cuatro servicios. Hay más tráfico y más alcohol por la calle.')] },
      { t: 'mission', kind: 'patrol', need: 4, key: 'patrol2' },
      { t: 'fn', run: 'afterPatrol2' },
    ] },
    { id: 'c3', title: 'Capítulo 3 · Día de partido', beats: [
      { t: 'slides', slides: [sl(VID, 'Este domingo hay derbi y la UIP necesita refuerzos. Os quiero en los accesos al estadio y luego dentro, atentos a lo que se cuele.'),
        sl(VID, 'En los tornos hay que decidir rápido, pero con criterio: revisar a todo el mundo colapsa la cola; no revisar a nadie, da problemas dentro. Lo que dejéis pasar lo atenderéis después en la grada.')] },
      { t: 'mission', kind: 'uip', key: 'uip' },
      { t: 'fn', run: 'afterUip' },
    ] },
    { id: 'c4', title: 'Capítulo 4 · Calle del Olmo', beats: [
      { t: 'slides', slides: [sl(CEN, 'Aviso grave: dos personas retenidas en una vivienda por varios individuos armados. Se activa al GEO y se pide apoyo a la unidad de Seguridad Ciudadana ya presente.'),
        sl(CAS, 'Soy la subinspectora Castro, jefa del grupo. Dos rehenes, unos tres hostiles. Nuestra prioridad son las vidas de los rehenes; la segunda, las de mi equipo; la tercera, incluso las de los hostiles. Vais a entrar conmigo.')] },
      { t: 'choice', who: CAS, q: 'Castro te pregunta: «¿Abrimos un canal de negociación antes de entrar?»', opts: [
        { l: 'Sí: que negocien primero. Ganamos tiempo y calma.', set: { negociar: 1 }, rep: [2, 0], rel: { castro: 1 }, reply: [CAS, 'Bien. Negociación activada. Aun así, preparaos: si algo se tuerce, entraremos.'] },
        { l: 'No: hay que entrar ya. Cada minuto cuenta.', set: { entrar: 1 }, rep: [0, 2], rel: { castro: 0 }, reply: [CAS, 'Entendido. Entramos ya, y sin ruido innecesario.'] } ] },
      { t: 'mission', kind: 'geo', key: 'geo1', layout: 'vivienda', seed: 4107, brief: 'Dos rehenes en una vivienda y varios hostiles armados.' },
      { t: 'fn', run: 'afterGeo1' },
    ] },
    { id: 'c5', title: 'Capítulo 5 · Asuntos Internos', beats: [
      { t: 'slides', slides: [sl(NAR, 'Una semana después te citan en jefatura. Tras un despacho de puerta gris te espera el inspector Salgado, de Asuntos Internos.'),
        sl(SAL, 'Siéntese. Esto no es un interrogatorio, es una revisión de sus actuaciones recientes. Quiero que me cuente lo ocurrido con sus propias palabras.')] },
      { t: 'choice', if: (s) => s.flags.multa === 'tapar', who: SAL, q: 'Salgado: «Hay una denuncia de tráfico que no se llegó a tramitar una madrugada en la que usted patrullaba con el oficial Mora. ¿Sabe algo?»', opts: [
        { l: 'Lo reconozco: no la tramité y fue un error. Colaboraré en lo que haga falta.', set: { honest: 1 }, rep: [1, -2], rel: { mora: -1 }, reply: [SAL, 'Se lo agradezco. Reconocer un error pesa mucho en su favor.'] },
        { l: 'No recuerdo nada de eso.', set: { lie: 1 }, rep: [0, 0], rel: {}, reply: [SAL, 'Entiendo. Dejaremos constancia de su declaración.'] },
        { l: 'Me acojo a mi derecho a no declarar sin un abogado.', set: { callar: 1 }, rep: [0, -1], rel: {}, reply: [SAL, 'Es su derecho. Lo anotaré.'] } ] },
      { t: 'choice', if: (s) => (s.res.uip && (s.res.uip.complaints > 0 || s.res.uip.injuries > 1)), who: SAL, q: 'Salgado: «En el estadio hubo quejas y heridos. ¿Cómo valora su actuación en los accesos y en la grada?»', opts: [
        { l: 'Hubo errores míos y los analizo para no repetirlos.', set: { honest: 1 }, rep: [1, 1], rel: { vidal: 1 }, reply: [SAL, 'Una respuesta madura. Pasamos a lo siguiente.'] },
        { l: 'Con la presión de la cola era imposible hacerlo mejor.', set: { excusa: 1 }, rep: [0, -1], rel: {}, reply: [SAL, 'Tomo nota. La presión no exime de proporcionalidad, pero la tendremos en cuenta.'] } ] },
      { t: 'choice', if: (s) => (s.res.geo1 && s.res.geo1.killsU > 0), who: SAL, q: 'Salgado: «En la calle del Olmo abatió usted a una persona que, según el atestado, se rendía. Explíquelo.»', opts: [
        { l: 'Fue un fallo de apreciación en segundos. Asumo la responsabilidad.', set: { honest: 1 }, rep: [1, -3], rel: { castro: -1 }, reply: [SAL, 'Asumirlo es lo mínimo. Habrá consecuencias, pero también tendremos en cuenta cómo reacciona.'] },
        { l: 'Pensé que seguía armado. Lo habría hecho cualquier compañero.', set: { excusa: 1 }, rep: [0, -4], rel: { castro: -1 }, reply: [SAL, 'Eso se contrastará con las imágenes y el testimonio de su equipo.'] } ] },
      { t: 'fn', run: 'afterIA' },
    ] },
    { id: 'c6', title: 'Capítulo 6 · La nave', beats: [
      { t: 'slides', slides: [sl(CEN, 'Último aviso grave del mes: varios individuos armados retienen a trabajadores en una nave industrial. El GEO solicita de nuevo a la unidad.'),
        sl(CAS, 'Esta vez es más complicado: mucho espacio abierto, cajas altas y un grupo mejor organizado. Mirad bien el plano antes de entrar.')] },
      { t: 'mission', kind: 'geo', key: 'geo2', layout: 'almacen', seed: 9031, brief: 'Varios individuos armados retienen a trabajadores en un almacén.' },
      { t: 'fn', run: 'afterGeo2' },
    ] },
    { id: 'ep', title: 'Epílogo · Tu expediente', beats: [{ t: 'fn', run: 'epilogue' }] },
  ],

  /* ---------- Estado y menús ---------- */
  fresh() { return { c: 0, b: 0, res: {}, flags: {}, rel: { mora: 0, vidal: 0, castro: 0 }, done: false, unlocked: 0, best: {}, scores: {} }; },
  has() { const s = Save.data.story; return !!(s && typeof s.c === 'number' && (s.c > 0 || s.b > 0) && !s.done); },
  start(fresh) {
    if (fresh || !Save.data.story || typeof Save.data.story.c !== 'number' || Save.data.story.done) Save.data.story = this.fresh();
    this.ST = Save.data.story; this.replay = false; Save.save(); this.enter(); this.run();
  },
  enter() {
    G.scene = 'story'; G.mode = 'story'; G.started = false; G.backToMenu = false; G.story = null; G.onClose = null;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); $('chapters').classList.add('hidden'); setTouch(null);
  },
  chapters() {
    if (Save.data.story && typeof Save.data.story.c !== 'number') Save.data.story = null;
    const st = Save.data.story || this.fresh(), box = $('ch-list'); box.innerHTML = '';
    this.PLOT.forEach((ch, i) => {
      const unlocked = i <= (st.unlocked || 0) && i < this.PLOT.length - 1 || (i === this.PLOT.length - 1 && st.done), best = st.best && st.best[ch.id];
      const b = document.createElement('button'); b.className = 'act lv1'; b.disabled = !unlocked;
      b.innerHTML = `<span><b>${ch.title}</b><br><small>${unlocked ? (best !== undefined ? `Mejor: ${best} puntos` : i < (st.unlocked || 0) ? 'Completado' : 'Disponible') : 'Bloqueado'}</small></span>`;
      b.onclick = () => { this.ST = Save.data.story = st; this.replay = i < (st.unlocked || 0) || !!st.done; if (this.replay && !st.resume) st.resume = { c: st.c, b: st.b }; st.c = i; st.b = 0; Save.save(); this.enter(); this.run(); };
      box.appendChild(b);
    });
    $('chapters').classList.remove('hidden'); $('menu').classList.add('hidden');
  },

  /* ---------- Motor ---------- */
  ch() { return this.PLOT[this.ST.c]; },
  run() {
    const st = this.ST, ch = this.ch(); if (!ch) { this.exit(); return; }
    let b = ch.beats[st.b];
    while (b && b.if && !b.if(st)) { st.b++; b = ch.beats[st.b]; }
    if (!b) { this.endChapter(); return; }
    this.cur = b;
    if (b.t === 'slides') this.slides(ch.title, b.slides, () => this.advance());
    else if (b.t === 'choice') this.choice(b);
    else if (b.t === 'mission') this.launch(b);
    else if (b.t === 'fn') { const out = this[b.run](); this.slides(out.chap || ch.title, out.slides, () => this.advance(), out.end); }
  },
  advance() { this.ST.b++; Save.save(); this.run(); },
  endChapter() {
    const st = this.ST, ch = this.ch();
    st.unlocked = Math.max(st.unlocked || 0, st.c + 1);
    if (this.replay) { if (st.resume) { st.c = st.resume.c; st.b = st.resume.b; st.resume = null; } this.replay = false; Save.save(); this.exit(true); return; }
    st.c++; st.b = 0; Save.save();
    if (!this.PLOT[st.c]) { this.exit(); return; }
    // pausa entre capítulos
    this.slides('Fin del capítulo', [sl(NAR, `${ch.title} completado. Tu progreso se ha guardado.`)], () => this.run());
  },
  exit(toChapters) { $('story').classList.add('hidden'); toMenu(); if (toChapters) this.chapters(); },

  /* ---------- Interfaz ---------- */
  say(text, el) {
    clearInterval(this.typing); let i = 0; const total = text.length; el.innerHTML = '';
    const plain = text.replace(/<[^>]+>/g, ''); if (/<[^>]+>/.test(text) || plain.length < 6) { el.innerHTML = text; this.typing = null; return; }
    this.typing = setInterval(() => { i += 2; el.textContent = text.slice(0, i); if (i >= total) { clearInterval(this.typing); this.typing = null; } }, 18);
    this.fullText = text;
  },
  slides(chap, list, done, isEnd) {
    let k = 0; const el = $('story'); el.classList.remove('hidden'); $('st-chap').textContent = chap || ''; $('st-opts').innerHTML = '';
    const show = () => {
      const s = list[k], w = WHO[s.who] || ['?', '#7aa7d6'];
      $('st-who').textContent = s.who || ''; $('st-av').textContent = w[0]; $('st-av').style.background = w[1]; $('st-text').dataset.full = s.text;
      this.say(s.text, $('st-text'));
      $('st-next').textContent = k < list.length - 1 ? 'Continuar' : isEnd ? 'Volver al menú' : 'Continuar';
    };
    $('st-next').classList.remove('hidden');
    $('st-next').onclick = () => {
      if (this.typing) { clearInterval(this.typing); this.typing = null; $('st-text').innerHTML = $('st-text').dataset.full; return; }
      if (k < list.length - 1) { k++; show(); } else { el.classList.add('hidden'); done(); }
    };
    show();
  },
  choice(b) {
    const st = this.ST; $('story').classList.remove('hidden'); $('st-chap').textContent = 'Decisión'; $('st-who').textContent = b.who || NAR;
    const w = WHO[b.who || NAR]; $('st-av').textContent = w[0]; $('st-av').style.background = w[1];
    clearInterval(this.typing); this.typing = null; $('st-text').textContent = b.q; $('st-next').classList.add('hidden'); const box = $('st-opts'); box.innerHTML = '';
    b.opts.forEach((o) => {
      const btn = document.createElement('button'); btn.className = 'act lv1'; btn.textContent = o.l;
      btn.onclick = () => {
        for (const k in (o.set || {})) st.flags[k] = o.set[k] === 1 ? (st.flags[k] || 0) + 1 : o.set[k];
        if (o.rep) G.addRep(o.rep[0], o.rep[1]);
        const notes = []; for (const k in (o.rel || {})) { st.rel[k] = (st.rel[k] || 0) + o.rel[k]; if (o.rel[k]) notes.push(`${{ mora: 'Mora', vidal: 'Vidal', castro: 'Castro' }[k]}: confianza ${o.rel[k] > 0 ? '↑' : '↓'}`); }
        box.innerHTML = ''; const [who, text] = o.reply; const ww = WHO[who] || ['?', '#7aa7d6'];
        $('st-who').textContent = who; $('st-av').textContent = ww[0]; $('st-av').style.background = ww[1]; $('st-text').textContent = text;
        if (notes.length) G.msg(notes.join(' · '), 'radio');
        $('st-next').classList.remove('hidden'); $('st-next').textContent = 'Continuar'; $('st-next').onclick = () => { $('story').classList.add('hidden'); this.advance(); };
      };
      box.appendChild(btn);
    });
  },

  /* ---------- Misiones ---------- */
  gearBudget() { const st = this.ST, repM = Save.data.repM; return clamp(3 + (st.rel.castro >= 1 ? 1 : 0) + (st.rel.mora >= 1 ? 1 : 0) - (repM < 30 ? 1 : 0), 2, 5); },
  launch(b) {
    $('story').classList.add('hidden'); this.mkey = b.key;
    if (b.kind === 'patrol') newGame({ story: true, need: b.need });
    else if (b.kind === 'uip') UIP.start({ story: true });
    else if (b.kind === 'geo') {
      const budget = this.gearBudget(), avg = this.avg(), diff = b.key === 'geo2' ? (avg >= 75 ? 'dificil' : 'normal') : 'normal';
      const why = this.ST.rel.mora >= 1 && this.ST.rel.castro >= 1 ? 'tus compañeros confían en ti' : this.ST.rel.mora >= 1 || this.ST.rel.castro >= 1 ? 'alguien confía en ti' : Save.data.repM < 30 ? 'tus mandos limitan el material por tu reputación' : 'material estándar';
      GEO.open({ story: true, kind: 'geo', seed: b.seed, layout: b.layout, diff, budget, title: `${LAYOUTS[b.layout].n} · Operación GEO`, brief: `${b.brief} Tu equipo puede llevar ${budget} elementos (${why}). Dificultad: ${DIFFS[diff].n}.` });
      if (this.ST.flags.negociar && b.key === 'geo1') { GEO.plan.neg = true; GEO.buildPlanUi(); }
    }
  },
  missionDone(kind, res) {
    const st = this.ST, key = this.mkey || kind; st.res[key] = res; st.res[kind] = res;
    const sc = kind === 'patrol' ? res.avg : res.score; st.scores[key] = sc; st.best = st.best || {}; st.best[this.ch().id] = Math.max(st.best[this.ch().id] || 0, sc); Save.save();
    $('uip').classList.add('hidden'); $('geo').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); setTouch(null);
    document.body.classList.remove('uipmode', 'geomode');
    G.scene = 'story'; G.mode = 'story'; G.started = false; G.story = null; G.onClose = null; Sfx.setSiren(false);
    this.advance();
  },
  avg() { const v = Object.values(this.ST.scores || {}); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 60; },

  /* ---------- Diálogos según resultados ---------- */
  afterPatrol1() {
    const r = this.ST.res.patrol1 || { avg: 50, failed: 0 }, good = r.avg >= 70, t = [];
    t.push(sl(MORA, good ? 'Buen turno. Has priorizado bien y has sabido graduar la respuesta. Hay gente que tarda meses en ver eso.' : 'Ha estado bien para empezar, pero hay cosas que pulir: graduar la respuesta y no dejar avisos urgentes esperando. Para eso estoy.'));
    if (r.failed > 0) t.push(sl(MORA, `Se te quedaron ${r.failed} aviso(s) sin atender. En la calle, cada minuto cuenta para alguien.`));
    if (good) this.ST.rel.mora++;
    return { slides: t };
  },
  afterPatrol2() {
    const f = this.ST.flags, r = this.ST.res.patrol2 || { avg: 50 }, t = [];
    t.push(sl(CEN, `Turno finalizado. Valoración de la noche: ${r.avg >= 75 ? 'sobresaliente' : r.avg >= 50 ? 'correcta' : 'mejorable'}.`));
    t.push(f.multa === 'tapar' ? sl(MORA, 'Sabía que podía contar contigo. Pero ten cuidado: estas cosas, a veces, se acaban sabiendo.') : sl(MORA, 'Respeto lo que hiciste con aquella denuncia, aunque me escociera. Así es como se ganan las cosas en este oficio.'));
    return { slides: t };
  },
  afterUip() {
    const r = this.ST.res.uip || { score: 50 }, t = [];
    t.push(sl(VID, r.score >= 75 ? 'Buen operativo. Accesos ordenados y la grada, bajo control. Esto es justo lo que buscamos: firmeza sin brusquedad.' : r.score >= 45 ? 'El partido se pudo celebrar, pero con más desgaste del necesario. Hay que afinar criterios en los accesos.' : 'Ha sido una jornada complicada y habrá que analizar cada decisión. No es un fracaso personal: es un aprendizaje.'));
    if (r.navaja) t.push(sl(VID, 'Se coló una navaja en la grada. Tuvimos suerte de que no pasara nada peor. A esas personas hay que pararlas en el torno.'));
    if (r.aval > 0) t.push(sl(VID, 'Hubo una avalancha en los tornos. A veces conviene pedir más agentes antes de que la cola se desborde.'));
    if (r.score >= 75) this.ST.rel.vidal++;
    t.push(sl(CEN, 'Aviso grave en la calle del Olmo. Se activa al GEO. Se solicita al resto de unidades que mantengan el perímetro.'));
    return { slides: t };
  },
  afterGeo1() {
    const r = this.ST.res.geo1 || { score: 50, saved: 0, hDead: 2 }, t = [];
    if (r.hDead === 0 && r.saved >= 2) t.push(sl(CAS, 'Todos los rehenes a salvo y sin un rasguño. Eso es un trabajo limpio. Nadie entra en este grupo por disparar mejor, sino por decidir mejor.'));
    else if (r.saved >= 1) t.push(sl(CAS, 'Hemos sacado a parte de los rehenes con vida, pero no a todos. Eso pesa y lo analizaremos con calma.'));
    else t.push(sl(CAS, 'No hemos conseguido salvar a los rehenes. Es lo peor que puede pasar en este oficio. Lo revisaremos todo, paso a paso.'));
    if (r.killsU > 0) t.push(sl(CAS, 'Y hay un uso de la fuerza que no se sostiene. Asuntos Internos abrirá una investigación y tendrás que responder por ello.'));
    else if (r.arrests > 0) t.push(sl(CAS, `Has detenido a ${r.arrests} hostil(es) en lugar de abatirlos. Esa es la diferencia entre un tirador y un profesional.`));
    if (!r.alerted) t.push(sl(CAS, 'Entrasteis sin que os detectaran. Esa planificación se estudiará en la academia.'));
    if (r.score >= 75) this.ST.rel.castro++;
    return { slides: t };
  },
  afterIA() {
    const f = this.ST.flags, t = [];
    if (f.lie) t.push(sl(SAL, 'Los registros muestran que su declaración no es exacta. Eso pesa más que el error original: la confianza se rompe con la mentira, no con el fallo.'), sl(NAR, 'Sales del despacho con un nudo en el estómago. Has aprendido una lección dura sobre la honestidad.'));
    else if (f.honest) t.push(sl(SAL, 'Gracias por su claridad. Reconocer los errores es lo que distingue a un profesional. Archivamos con un apercibimiento leve.'), sl(NAR, 'Sales con un peso menos: decir la verdad cuesta, pero se duerme mejor.'));
    else if (f.callar || f.excusa) t.push(sl(SAL, 'Quedará constancia de su declaración. Le recomiendo reflexionar: asumir los errores suele ser la mejor defensa.'));
    else t.push(sl(SAL, 'Revisión rutinaria: no hay nada que objetar a sus actuaciones. Es lo que esperamos de un agente. Puede retirarse.'), sl(NAR, 'Sales aliviado/a: lo hiciste bien y se nota.'));
    return { slides: t };
  },
  afterGeo2() {
    const r = this.ST.res.geo2 || { score: 50, saved: 0, hDead: 1 }, t = [];
    t.push(sl(CAS, r.hDead === 0 && r.saved > 0 ? 'Impecable. Esto es exactamente lo que enseñamos: planificar, decidir y proteger.' : r.saved > 0 ? 'Hemos salvado a parte de los trabajadores. Duele lo que no se pudo, y lo estudiaremos.' : 'No lo conseguimos. Revisaremos cada decisión con calma.'));
    if (this.ST.rel.mora >= 2) t.push(sl(MORA, 'Orgulloso/a de ti. Cuando llegaste solo sabías de manuales; hoy sabes de personas.'));
    return { slides: t };
  },
  epilogue() {
    const st = this.ST, R = st.res, f = st.flags, avg = this.avg();
    const killsU = ((R.geo1 && R.geo1.killsU) || 0) + ((R.geo2 && R.geo2.killsU) || 0), sanc = killsU > 0 || !!f.lie || (R.uip && R.uip.failed);
    let fin, titulo;
    if (avg >= 85 && !sanc) { titulo = 'Excelencia'; fin = 'Tu expediente es ejemplar. La subinspectora Castro te propone para un destino en el GEO, y el inspector Vidal te quiere en la UIP. Elegirás entre dos puertas abiertas.'; }
    else if (avg >= 65 && !sanc) { titulo = 'Referente en la calle'; fin = 'Tu trabajo es sólido y reconocido. Continúas en Seguridad Ciudadana como referente de tus compañeros, y el oficial Mora te cede el testigo como tutor de la siguiente promoción.'; }
    else if (sanc) { titulo = 'Expediente con observaciones'; fin = 'Tu expediente incluye observaciones graves. Tendrás que ganarte de nuevo la confianza de tus mandos, y eso empieza por reconocer lo ocurrido y mejorar cada día.'; }
    else { titulo = 'Aprendiendo el oficio'; fin = 'Has completado tus primeros meses con altibajos. Te asignan formación complementaria: la experiencia hará el resto, y tienes tiempo por delante.'; }
    if (f.multa === 'tramitar') fin += ' Aquella denuncia que no quisiste dejar pasar es la anécdota con la que Mora te presentará a los nuevos.';
    if (f.honest) fin += ' Todos recuerdan que, cuando tocó responder, dijiste la verdad.';
    st.done = true; st.unlocked = this.PLOT.length - 1; Save.data.xp += 400; Save.save();
    const nm = (v) => (v > 0 ? `+${v}` : `${v}`);
    return { chap: 'Epílogo · Tu expediente', end: true, slides: [
      sl(NAR, `<b>Final: ${titulo}</b><br><br><b>Valoración global:</b> ${avg} puntos<br><b>Misiones:</b> ${Object.entries(st.scores).map(([k, v]) => `${{ patrol1: 'Turno 1', patrol2: 'Noche', uip: 'Partido', geo1: 'Olmo', geo2: 'Nave' }[k] || k} ${v}`).join(' · ')}<br><b>Reputación:</b> Ciudadanía ${Math.round(Save.data.repC)} · Mandos ${Math.round(Save.data.repM)}<br><b>Confianza:</b> Mora ${nm(st.rel.mora)} · Vidal ${nm(st.rel.vidal)} · Castro ${nm(st.rel.castro)}`),
      sl(NAR, fin),
      sl(NAR, 'Esto es solo el principio. Puedes rejugar capítulos desde «Capítulos» o seguir en el Modo Libre, donde la carrera y la reputación continúan. (+400 XP por completar la historia).'),
    ] };
  },
};
