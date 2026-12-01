'use strict';
/* Avisos de servicio por pasos (sin sospechoso hostil): cada decisión tiene su consecuencia y su explicación. */

const CASES = {
  accidente: {
    title: 'Accidente de tráfico', prio: 'alta', mult: 1.2, spawn: 'car',
    text: 'Colisión entre dos turismos en un cruce. Hay una persona en el suelo y otra discutiendo.',
    steps: [
      () => ({ q: 'Llegas al cruce: un turismo cruzado en la calzada, un conductor sentado en el suelo y otro gritando.', opts: [
        { l: 'Señalizar con el coche y las luces, y avisar al 112 para la ambulancia', lv: 0, sc: 15, c: 2, say: 'Primero la seguridad de la zona y la asistencia sanitaria.' },
        { l: 'Ayudar al herido a levantarse enseguida', lv: 1, sc: -10, c: -1, say: 'No se mueve a un herido sin necesidad: puede haber lesiones que empeoren.' },
        { l: 'Separar a los conductores y pedirles la documentación', lv: 1, sc: 3, say: 'Es necesario, pero lo urgente es el herido y señalizar.' },
      ] }),
      () => ({ q: 'Llega la ambulancia. El conductor que gritaba huele a alcohol.', opts: [
        { l: 'Someterle a la prueba de alcoholemia con las garantías legales', lv: 1, sc: 15, m: 2, say: 'Procedimiento correcto: prueba con etilómetro y garantías.' },
        { l: 'Pedirle que se marche a casa a descansar', lv: 0, sc: -15, c: -2, m: -3, say: 'Conducir bajo los efectos del alcohol puede ser delito.' },
        { l: 'Esposarle sin más comprobaciones', lv: 2, sc: -12, c: -3, say: 'Desproporcionado: no hay resistencia ni peligro inminente.' },
      ] }),
      () => ({ q: 'Hay que preparar el atestado.', opts: [
        { l: 'Tomar declaración por separado, hacer un croquis y fotografiar la escena', lv: 0, sc: 10, m: 2, say: 'Así el atestado queda bien fundamentado.' },
        { l: 'Dejar que se pongan de acuerdo entre ellos', lv: 0, sc: -6, m: -2, say: 'El atestado debe ser objetivo, no un acuerdo entre partes.' },
      ] }),
    ],
  },
  domestica: {
    title: 'Discusión violenta en un domicilio', prio: 'alta', mult: 1.4, spawn: 'spot',
    text: 'Una vecina avisa de gritos y golpes en un piso. Silencio repentino.',
    steps: [
      () => ({ q: 'En la puerta del piso. Abre una persona nerviosa: «No pasa nada, ya se ha acabado».', opts: [
        { l: 'Pedir con tacto entrar para comprobar el estado de las personas', lv: 0, sc: 15, c: 2, say: 'Con indicios de violencia hay que comprobar la situación.' },
        { l: 'Aceptar que no pasa nada y marcharse', lv: 0, sc: -20, c: -3, m: -3, say: 'Había indicios: marcharse sin comprobar deja a alguien en riesgo.' },
        { l: 'Entrar a la fuerza', lv: 3, sc: -12, c: -3, m: -3, say: 'Sin consentimiento ni peligro inminente acreditado, no procede.' },
      ] }),
      () => ({ q: 'Dentro: una persona tiene un golpe en el brazo y otra está muy alterada.', opts: [
        { l: 'Separarlas en estancias distintas y hablar con cada una por separado', lv: 1, sc: 15, c: 2, say: 'Así la víctima puede hablar sin presión.' },
        { l: 'Hablar con las dos a la vez en el salón', lv: 0, sc: -10, say: 'Con el agresor delante, la víctima suele inhibirse.' },
        { l: 'Detener a la más alterada sin más comprobaciones', lv: 2, sc: -8, c: -2, say: 'La alteración no es prueba de culpa: hay que reunir indicios.' },
      ] }),
      () => ({ q: 'La persona con el golpe confirma agresiones anteriores.', opts: [
        { l: 'Activar el protocolo: valoración policial del riesgo, atestado, asistencia a la víctima y detención si hay indicios', lv: 2, sc: 20, c: 3, m: 3, say: 'Es la respuesta completa: protección de la víctima y atestado.' },
        { l: 'Recomendarles que lo arreglen hablando', lv: 0, sc: -25, c: -4, m: -4, say: 'Es un posible delito: no se resuelve con una conversación.' },
        { l: 'Tomar nota y marcharse', lv: 0, sc: -20, c: -3, m: -3, say: 'Sin protección ni atestado, la víctima queda desamparada.' },
      ] }),
    ],
  },
  ruidos: {
    title: 'Fiesta con música muy alta', prio: 'baja', mult: 0.9, spawn: 'two',
    text: 'Varios vecinos se quejan de una fiesta con música a todo volumen de madrugada.',
    steps: [
      () => ({ q: 'Llegas al portal: música muy alta y un grupo de jóvenes en la puerta.', opts: [
        { l: 'Hablar con quien responde, con cordialidad, y pedir que bajen el volumen', lv: 1, sc: 12, c: 2, say: 'La mediación suele bastar.' },
        { l: 'Levantar denuncia directamente sin avisar', lv: 1, sc: -2, c: -1, say: 'Cabe, pero lo proporcionado es avisar primero.' },
        { l: 'Cortar la luz del piso', lv: 3, sc: -12, c: -3, say: 'No tienes competencia para eso: es una actuación arbitraria.' },
      ] }),
      () => ({ q: 'Bajan la música, pero un joven se encara contigo.', opts: [
        { l: 'Mantener la calma, identificarle y explicarle la posible sanción', lv: 1, sc: 12, c: 1, m: 2, say: 'Sin entrar en provocaciones, con firmeza.' },
        { l: 'Responderle con el mismo tono', lv: 0, sc: -10, c: -2, say: 'Entrar en la provocación escala la situación.' },
        { l: 'Reducirle contra la pared', lv: 2, sc: -15, c: -3, m: -3, say: 'Una discusión verbal no justifica el uso de la fuerza.' },
      ] }),
    ],
  },
  perdido: {
    title: 'Persona mayor desorientada', prio: 'baja', mult: 0.8, spawn: 'ped',
    text: 'Una persona mayor deambula sin rumbo y no sabe dónde está.',
    steps: [
      () => ({ q: 'La encuentras en mitad de la acera, confusa y con frío.', opts: [
        { l: 'Acercarte con calma, presentarte y preguntarle cómo se llama', lv: 0, sc: 12, c: 3, say: 'Un trato sereno la tranquiliza.' },
        { l: 'Llevarla al coche sin explicarle nada', lv: 1, sc: -5, c: -1, say: 'Puede asustarse: hay que explicar y pedir su colaboración.' },
        { l: 'Dejarla: seguro que sabe volver', lv: 0, sc: -15, c: -3, say: 'Una persona desorientada necesita ayuda.' },
      ] }),
      () => ({ q: 'Lleva una pulsera con un teléfono de contacto.', opts: [
        { l: 'Llamar al contacto y acompañarla hasta que llegue su familiar', lv: 0, sc: 15, c: 3, m: 1, say: 'Final feliz: vuelve a casa con su familia.' },
        { l: 'Dejarla en una cafetería cercana', lv: 0, sc: -8, c: -1, say: 'No se deja sola a quien está desorientado.' },
      ] }),
    ],
  },
  alarma: {
    title: 'Alarma en una joyería', prio: 'media', mult: 1.1, spawn: 'spot',
    text: 'Salta la alarma de una joyería. La persiana parece forzada.',
    steps: [
      () => ({ q: 'La persiana está levantada a medias y hay luz dentro.', opts: [
        { l: 'Pedir refuerzos y asegurar el perímetro antes de entrar', lv: 0, sc: 15, m: 2, say: 'Prudencia: no se entra solo en un posible robo.' },
        { l: 'Entrar tú solo para comprobarlo ya', lv: 2, sc: -12, hp: 15, m: -2, say: 'Te expones sin necesidad ante un posible intruso.' },
        { l: 'Marcharte: seguro que es falsa alarma', lv: 0, sc: -15, m: -3, say: 'No se descarta un delito sin comprobar.' },
      ] }),
      (x) => (x.intruder
        ? { q: 'Una persona sale por la trastienda e intenta huir.', opts: [
          { l: 'Darle el alto identificándote y mantener el cordón con el refuerzo', lv: 1, sc: 12, c: 1, m: 3, say: 'Detención sin riesgos innecesarios.' },
          { l: 'Disparar al aire', lv: 4, sc: -20, c: -3, m: -5, say: 'El arma no se usa para amedrentar: es una grave infracción.' },
          { l: 'Perseguirle tú solo sin avisar', lv: 1, sc: -6, hp: 10, say: 'Sin cobertura, te arriesgas más de la cuenta.' },
        ] }
        : { q: 'No hay nadie: el viento golpeó la persiana. El titular llega.', opts: [
          { l: 'Hablar con el titular, anotar la incidencia y recomendar revisar la alarma', lv: 0, sc: 10, c: 1, m: 1, say: 'Falsa alarma bien gestionada.' },
          { l: 'Reñirle por haberte hecho venir', lv: 0, sc: -6, c: -2, say: 'Una alarma se atiende siempre; el trato debe ser correcto.' },
        ] }),
    ],
  },
  ebrio: {
    title: 'Persona ebria en un banco', prio: 'baja', mult: 0.8, spawn: 'ped',
    text: 'Un varón duerme en un banco, ha bebido y hace frío.',
    steps: [
      () => ({ q: 'Está tumbado, responde con dificultad y huele a alcohol.', opts: [
        { l: 'Comprobar si responde y su respiración, avisar al 112 y a un familiar', lv: 0, sc: 15, c: 2, say: 'Una intoxicación etílica puede ser grave: hay que valorarlo.' },
        { l: 'Pedirle que se marche y seguir con tu ronda', lv: 0, sc: -10, c: -1, say: 'Podría empeorar con el frío y la bebida.' },
        { l: 'Detenerle por beber en la vía pública', lv: 2, sc: -12, c: -2, say: 'Eso no justifica una detención y aquí lo prioritario es su salud.' },
      ] }),
    ],
  },
};

const Case = {
  c: null, def: null, ctx: null, step: 0, sum: 0, rep: [0, 0], log: [], best: 0, worst: 0, over: false,
  start(call) {
    this.c = call; this.def = CASES[call.case]; this.step = 0; this.sum = 0; this.rep = [0, 0]; this.log = []; this.over = false;
    this.ctx = { intruder: Math.random() < 0.5 };
    this.best = 0; this.worst = 0;
    this.def.steps.forEach((fn) => { const o = fn(this.ctx).opts; this.best += Math.max(...o.map((x) => x.sc)); this.worst += Math.min(...o.map((x) => x.sc)); });
    G.mode = 'enc'; $('enc').classList.add('case'); $('enc').classList.remove('hidden');
    this.render();
  },
  render() {
    const st = this.def.steps[this.step](this.ctx);
    $('enc-title').textContent = this.def.title; $('enc-desc').textContent = st.q;
    const lg = $('enc-log'); lg.innerHTML = this.log.slice(-5).map((l) => `<div class="${l.cls}">${l.t}</div>`).join(''); lg.scrollTop = lg.scrollHeight;
    const box = $('enc-actions'); box.innerHTML = '';
    st.opts.forEach((o, i) => {
      const b = document.createElement('button'); b.className = 'act lv' + o.lv; b.innerHTML = `<span class="tag">Paso ${this.step + 1}/${this.def.steps.length}</span> ${o.l}`;
      b.onclick = () => this.pick(i); box.appendChild(b);
    });
  },
  pick(i) {
    if (this.over) return;
    const st = this.def.steps[this.step](this.ctx), o = st.opts[i];
    this.sum += o.sc; this.rep[0] += o.c || 0; this.rep[1] += o.m || 0;
    if (o.hp) { G.p.hp = Math.max(25, G.p.hp - o.hp); Sfx.hit(); }
    const good = o.sc >= 8; (good ? Sfx.ok : Sfx.bad).call(Sfx);
    this.log.push({ t: `${good ? '✔' : o.sc < 0 ? '✘' : '•'} ${o.say}`, cls: good ? 'ok' : o.sc < 0 ? 'bad' : 'warn' });
    this.step++;
    if (this.step >= this.def.steps.length) this.finish(); else this.render();
  },
  finish() {
    this.over = true;
    const span = Math.max(1, this.best - this.worst), score = Math.round(clamp(((this.sum - this.worst) / span) * 100, 0, 100));
    const rating = score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : score >= 35 ? 'C' : 'D';
    const xp = Math.round(score * this.def.mult);
    G.addRep(this.rep[0], this.rep[1]);
    const st = Save.data.stats; st.avisos++; Save.data.xp += xp; Save.save();
    const lines = this.log.map((l) => l.t.replace(/^[✔✘•] /, (m) => m)).map((t) => `<div>${t}</div>`);
    $('enc').classList.add('hidden'); $('enc').classList.remove('case');
    G.lastScore = score;
    Enc.show(rating, `${score} puntos · +${xp} XP`, ['<b>Resumen de tus decisiones:</b>', ...this.log.map((l) => l.t), '<i>Cada aviso tiene un procedimiento: seguridad, asistencia y proporcionalidad.</i>'].concat(lines.length ? [] : []));
    G.endCall(this.c, { status: 'liberado' }, 'ok');
  },
};
