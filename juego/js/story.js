'use strict';
/* Modo Historia: tres misiones enlazadas (patrulla, UIP, GEO) con diálogos y decisiones.
   Personajes y hechos ficticios. */

const NAR = 'Narrador', MORA = 'Oficial Mora', CEN = 'Central', VID = 'Inspector Vidal', CAS = 'Subinspectora Castro';

const Story = {
  ST: null, beat: null,

  /* Cada elemento de la historia: diapositivas, decisiones o misiones. */
  PLOT: [
    { t: 'slides', chap: 'Prólogo · Ávila', slides: [
      { who: NAR, text: 'Escuela Nacional de Policía, Ávila. Tras meses de estudio, prácticas y pruebas físicas, hoy recibes tu destino: Seguridad Ciudadana en una gran ciudad.' },
      { who: MORA, text: 'Te doy la bienvenida. Soy el oficial Mora y seré tu tutor este primer turno. Regla número uno: la fuerza, la justa y proporcionada. Regla número dos: antes de actuar, mira.' },
    ] },
    { t: 'choice', q: '¿Cómo te presentas ante tu tutor?', opts: [
      ['Con humildad: vengo a aprender de quien lleva años en la calle.', 'humilde', { repC: 3 }, 'Mora asiente: «Eso es buena señal. Aquí se aprende escuchando a la gente».'],
      ['Con ambición: quiero llegar a un grupo especial.', 'ambicion', { repM: 3 }, 'Mora sonríe de lado: «Ambición no te falta. Que no te ciegue».'],
    ] },
    { t: 'mission', kind: 'patrol', chap: 'Capítulo 1 · Primer turno', intro: [
      { who: CEN, text: 'Indicativo en servicio. Se le irán asignando avisos. Atienda tres servicios. Priorice los urgentes: un aviso de riña no espera.' },
      { who: MORA, text: 'Te dejo el coche y la radio. Yo estaré cerca. Recuerda: presencia, voz, y solo si hace falta, contacto físico.' },
    ] },
    { t: 'fn', run: 'afterPatrol' },
    { t: 'mission', kind: 'uip', chap: 'Capítulo 2 · La concentración', intro: [
      { who: VID, text: 'Hay una concentración convocada frente a la sede institucional. Han pedido refuerzos y tu sección va a la línea. La mayoría irá con buena fe, pero se esperan algunos exaltados.' },
      { who: VID, text: 'Mantendréis el cordón en la calle de acceso. Primero, avisos por megafonía. La fuerza, solo cuando haga falta y siempre de forma gradual. Y hoy habrá decisiones que no vienen en el manual.' },
    ] },
    { t: 'fn', run: 'afterUip' },
    { t: 'choice', who: CAS, q: 'La subinspectora Castro te pregunta: «¿Abrimos un canal de negociación antes de entrar?»', opts: [
      ['Sí: que negocien primero. Ganamos tiempo y calma.', 'negociar', { repC: 2 }, '«Bien. Negociación activada. Aun así, preparaos: si algo se tuerce, entraremos.»'],
      ['No: hay que entrar ya. Cada minuto cuenta.', 'entrar', { repM: 2 }, '«Entendido. Entramos ya, y sin ruido innecesario.»'],
    ] },
    { t: 'mission', kind: 'geo', chap: 'Capítulo 3 · Calle del Olmo', intro: [
      { who: CEN, text: 'Aviso grave: dos personas retenidas en una vivienda por varios individuos armados. El GEO se desplaza y solicita apoyo de la unidad de Seguridad Ciudadana ya presente.' },
      { who: CAS, text: 'Soy la subinspectora Castro, jefa del grupo. Dos rehenes, tres hostiles estimados. Nuestra prioridad son las vidas de los rehenes; la segunda, las de mi equipo; la tercera, incluso las de los hostiles. Vais a entrar conmigo.' },
    ] },
    { t: 'fn', run: 'afterGeo' },
    { t: 'fn', run: 'epilogue' },
  ],

  /* ---------- Estado ---------- */
  has() { return !!(Save.data.story && Save.data.story.i > 0 && !Save.data.story.done); },
  start(fresh) {
    if (fresh || !Save.data.story) Save.data.story = { i: 0, res: {}, flags: {}, done: false };
    if (Save.data.story.done) Save.data.story = { i: 0, res: {}, flags: {}, done: false };
    this.ST = Save.data.story; Save.save();
    G.scene = 'story'; G.mode = 'story'; G.started = false; G.backToMenu = false; G.story = null; G.onClose = null;
    $('menu').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); setTouch(null);
    this.run();
  },
  run() {
    const st = this.ST, b = this.PLOT[st.i];
    if (!b) { this.exit(); return; }
    this.beat = b;
    if (b.t === 'slides') this.slides(b.chap, b.slides, () => this.advance());
    else if (b.t === 'choice') this.choice(b);
    else if (b.t === 'mission') this.slides(b.chap, b.intro, () => this.launch(b));
    else if (b.t === 'fn') { const out = this[b.run](); this.slides(out.chap, out.slides, () => this.advance(), out.end); }
  },
  advance() { this.ST.i++; Save.save(); this.run(); },
  exit() { $('story').classList.add('hidden'); toMenu(); },

  /* ---------- Interfaz ---------- */
  slides(chap, list, done, isEnd) {
    let k = 0; const el = $('story'); el.classList.remove('hidden');
    $('st-chap').textContent = chap || ''; $('st-opts').innerHTML = '';
    const show = () => {
      const s = list[k]; $('st-who').textContent = s.who || ''; $('st-text').innerHTML = s.text;
      $('st-next').textContent = k < list.length - 1 ? 'Continuar' : isEnd ? 'Volver al menú' : 'Continuar';
    };
    $('st-next').classList.remove('hidden'); $('st-next').onclick = () => { if (k < list.length - 1) { k++; show(); } else { el.classList.add('hidden'); done(); } };
    show();
  },
  choice(b) {
    $('story').classList.remove('hidden'); $('st-chap').textContent = 'Decisión'; $('st-who').textContent = NAR; $('st-text').textContent = b.q;
    $('st-next').classList.add('hidden'); const box = $('st-opts'); box.innerHTML = '';
    b.opts.forEach(([label, flag, rep, reply]) => {
      const btn = document.createElement('button'); btn.className = 'act lv1'; btn.textContent = label;
      btn.onclick = () => {
        this.ST.flags[flag] = true; if (rep) G.addRep(rep.repC || 0, rep.repM || 0);
        box.innerHTML = ''; $('st-who').textContent = b.who || MORA; $('st-text').textContent = reply;
        $('st-next').classList.remove('hidden'); $('st-next').textContent = 'Continuar'; $('st-next').onclick = () => { $('story').classList.add('hidden'); this.advance(); };
      };
      box.appendChild(btn);
    });
  },

  /* ---------- Misiones ---------- */
  launch(b) {
    $('story').classList.add('hidden');
    if (b.kind === 'patrol') newGame({ story: true, need: 3 });
    else if (b.kind === 'uip') UIP.start({ story: true });
    else if (b.kind === 'geo') {
      const repM = Save.data.repM, budget = repM >= 60 ? 4 : repM < 30 ? 2 : 3;
      GEO.open({ story: true, seed: 4107, budget, title: 'Calle del Olmo · Vivienda con rehenes', brief: `Dos rehenes en una vivienda y varios hostiles armados. Tu equipo puede llevar ${budget} elementos (${budget === 4 ? 'tus mandos confían en ti' : budget === 2 ? 'tus mandos limitan el material por tu reputación' : 'material estándar'}).` });
      if (this.ST.flags.negociar) { GEO.plan.neg = true; GEO.buildPlanUi(); }
    }
  },
  missionDone(kind, res) {
    this.ST.res[kind] = res; Save.save();
    $('uip').classList.add('hidden'); $('geo').classList.add('hidden'); $('hud').classList.add('hidden'); $('report').classList.add('hidden'); setTouch(null);
    document.body.classList.remove('uipmode', 'geomode');
    G.scene = 'story'; G.mode = 'story'; G.started = false; G.story = null; G.onClose = null; Sfx.setSiren(false);
    this.advance();
  },

  /* ---------- Diálogos según resultados ---------- */
  afterPatrol() {
    const r = this.ST.res.patrol || { avg: 50 }, good = r.avg >= 70;
    const t = [{ who: MORA, text: good ? 'Buen turno. Has priorizado bien y has sabido graduar la respuesta. Hay gente que tarda meses en ver eso.' : 'Ha estado bien para empezar, pero hay cosas que pulir: graduar la respuesta y no dejar avisos urgentes esperando. Para eso estoy.' }];
    if (r.failed > 0) t.push({ who: MORA, text: `Se te quedaron ${r.failed} aviso(s) sin atender. En la calle, cada minuto cuenta para alguien.` });
    t.push({ who: CEN, text: 'Se comunica a la jefatura: la unidad sigue sin novedad. Mañana se organiza un dispositivo especial frente a la sede institucional. Se solicitan voluntarios para la UIP.' });
    return { chap: 'Fin del turno', slides: t };
  },
  afterUip() {
    const r = this.ST.res.uip || { score: 50, choices: [] }, t = [];
    const esc = (r.choices || []).some((c) => c.includes('Escoltaste')), den = (r.choices || []).some((c) => c.includes('Denegaste'));
    t.push({ who: VID, text: r.score >= 75 ? 'La línea ha aguantado y la sede está a salvo. Esto es lo que buscamos: firmeza sin brusquedad.' : r.score >= 45 ? 'La sede se ha protegido, pero ha habido más desgaste del necesario. Hay que revisar cómo graduamos la respuesta.' : 'La operación ha sido difícil y habrá que analizar cada decisión. No es un fracaso personal: es un aprendizaje.' });
    if (esc) t.push({ who: VID, text: 'Me han contado que sacaste a las familias del flanco. Eso no sale en ninguna estadística, pero se recuerda.' });
    if (den) t.push({ who: VID, text: 'Denegaste el comunicado y mantuviste la posición. Fue una decisión defendible, aunque los organizadores lo van a recordar.' });
    if (r.failed) t.push({ who: VID, text: 'Dirección pedirá un informe detallado de lo ocurrido.' });
    t.push({ who: CEN, text: 'Aviso grave en la calle del Olmo. Se activa al GEO. Se solicita al resto de unidades que mantengan el perímetro.' });
    return { chap: 'Tras la concentración', slides: t };
  },
  afterGeo() {
    const r = this.ST.res.geo || { score: 50, saved: 0, hDead: 2 }, t = [];
    if (r.hDead === 0 && r.saved >= 2) t.push({ who: CAS, text: 'Los dos rehenes están a salvo y sin un rasguño. Eso es un trabajo limpio. Nadie entra en este grupo por disparar mejor, sino por decidir mejor.' });
    else if (r.saved >= 1) t.push({ who: CAS, text: 'Hemos sacado a parte de los rehenes con vida, pero no a todos. Eso pesa y lo analizaremos con calma. Lo importante es aprender de cada decisión.' });
    else t.push({ who: CAS, text: 'No hemos conseguido salvar a los rehenes. Es lo peor que puede pasar en este oficio. Lo revisaremos todo, paso a paso.' });
    if (r.killsU > 0) t.push({ who: CAS, text: 'Y hay un uso de la fuerza que no se sostiene. Asuntos Internos abrirá una investigación y tendrás que responder por ello.' });
    else if (r.arrests > 0) t.push({ who: CAS, text: `Has detenido a ${r.arrests} hostil(es) en lugar de abatirlos. Esa es la diferencia entre un tirador y un profesional.` });
    if (!r.alerted) t.push({ who: CAS, text: 'Entrasteis sin que os detectaran. Esa planificación se estudiará en la academia.' });
    return { chap: 'Calle del Olmo', slides: t };
  },
  epilogue() {
    const R = this.ST.res, p = R.patrol || { avg: 50 }, u = R.uip || { score: 50 }, g = R.geo || { score: 50 };
    const avg = Math.round((p.avg + u.score + g.score) / 3), sanc = (g.killsU > 0) || (u.rating === 'D');
    let fin;
    if (avg >= 85 && !sanc) fin = 'Tu expediente es ejemplar. Eres propuesto/a para un destino especializado y tu nombre empieza a sonar en el GEO y la UIP.';
    else if (avg >= 65 && !sanc) fin = 'Tu trabajo es sólido y reconocido. Continúas creciendo en la unidad, con buenos informes de tus superiores.';
    else if (!sanc) fin = 'Has completado tus primeros servicios con altibajos. Te asignan formación complementaria: la experiencia hará el resto.';
    else fin = 'Tu expediente incluye observaciones graves. Tendrás que ganarte de nuevo la confianza de tus mandos, y eso empieza por reconocer lo ocurrido.';
    Save.data.xp += 300; Save.data.story.done = true; Save.save();
    return { chap: 'Epílogo · Tu expediente', end: true, slides: [
      { who: NAR, text: `<b>Patrulla:</b> ${p.avg} puntos de media · <b>UIP:</b> ${u.score} puntos · <b>GEO:</b> ${g.score} puntos<br><b>Valoración global:</b> ${avg} puntos · <b>Reputación:</b> Ciudadanía ${Math.round(Save.data.repC)} · Mandos ${Math.round(Save.data.repM)}` },
      { who: NAR, text: fin },
      { who: NAR, text: 'Esto es solo el principio. Puedes rejugar la historia con otras decisiones o seguir en el Modo Libre, donde la carrera y la reputación continúan. (+300 XP por completar la historia).' },
    ] };
  },
};
