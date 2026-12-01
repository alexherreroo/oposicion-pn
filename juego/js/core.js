'use strict';
/* Utilidades, entrada, audio y guardado */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Entrada ---------- */
const Input = {
  keys: {}, hit: {}, joy: { x: 0, y: 0 },
  down(k) { return !!this.keys[k]; },
  pressed(k) { return !!this.hit[k]; },
  endFrame() { this.hit = {}; },
  press(k) { if (!this.keys[k]) this.hit[k] = true; this.keys[k] = true; },
  release(k) { this.keys[k] = false; },
  axis() {
    let x = (this.down('d') || this.down('arrowright') ? 1 : 0) - (this.down('a') || this.down('arrowleft') ? 1 : 0);
    let y = (this.down('s') || this.down('arrowdown') ? 1 : 0) - (this.down('w') || this.down('arrowup') ? 1 : 0);
    x += this.joy.x; y += this.joy.y;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  },
  init() {
    addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.press(k);
    });
    addEventListener('keyup', (e) => this.release(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys = {}; this.joy.x = this.joy.y = 0; });
    // Controles táctiles
    const joy = document.getElementById('joy');
    const knob = document.getElementById('joyknob');
    if (joy) {
      let id = null;
      const move = (e) => {
        const r = joy.getBoundingClientRect();
        let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
        this.joy.x = dx; this.joy.y = dy;
        knob.style.transform = `translate(${dx * 38}px,${dy * 38}px)`;
      };
      joy.addEventListener('pointerdown', (e) => { id = e.pointerId; joy.setPointerCapture(id); move(e); });
      joy.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
      const end = (e) => { if (e.pointerId === id) { id = null; this.joy.x = this.joy.y = 0; knob.style.transform = ''; } };
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => joy.addEventListener(ev, end));
    }
    document.querySelectorAll('[data-key]').forEach((b) => {
      const k = b.dataset.key;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* sin captura */ } this.press(k); });
      const up = (e) => { if (e) e.preventDefault(); this.release(k); };
      ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach((ev) => b.addEventListener(ev, up));
    });
    // Evita selección de texto, menú contextual y gestos del navegador al mantener pulsado
    ['contextmenu', 'selectstart', 'dragstart', 'gesturestart'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault()));
    const t = document.getElementById('touch');
    if (t) ['touchstart', 'touchmove'].forEach((ev) => t.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
    document.addEventListener('visibilitychange', () => { this.keys = {}; this.joy.x = this.joy.y = 0; });
  },
};

/* ---------- Audio sintetizado ---------- */
const Sfx = {
  ctx: null, on: true, sirenOsc: null, sirenGain: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
  },
  tone(f, d = 0.1, type = 'square', v = 0.05, delay = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + d + 0.02);
  },
  ok() { this.tone(660, 0.1, 'triangle', 0.06); this.tone(880, 0.14, 'triangle', 0.06, 0.1); },
  noise(d = 0.2, v = 0.2, cut = 4000) {
    if (!this.ctx || !this.on) return;
    const n = Math.floor(this.ctx.sampleRate * d), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), f = this.ctx.createBiquadFilter();
    s.buffer = buf; g.gain.value = v; f.type = 'lowpass'; f.frequency.value = cut; s.connect(f); f.connect(g); g.connect(this.ctx.destination); s.start();
  },
  shot() { this.noise(0.14, 0.22, 3500); this.tone(110, 0.08, 'square', 0.05); },
  boom() { this.noise(0.7, 0.45, 900); this.tone(55, 0.5, 'sine', 0.3); },
  door() { this.tone(150, 0.09, 'square', 0.05); this.noise(0.06, 0.08, 1200); },
  ui() { this.tone(520, 0.05, 'triangle', 0.04); },
  bad() { this.tone(180, 0.25, 'sawtooth', 0.06); },
  radio() { this.tone(1200, 0.06, 'square', 0.03); this.tone(900, 0.06, 'square', 0.03, 0.08); },
  hit() { this.tone(90, 0.18, 'sawtooth', 0.09); },
  setSiren(on) {
    if (!this.ctx) return;
    if (on && !this.sirenOsc && this.on) {
      this.sirenOsc = this.ctx.createOscillator(); this.sirenGain = this.ctx.createGain();
      this.sirenOsc.type = 'sawtooth'; this.sirenGain.gain.value = 0.025;
      this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.ctx.destination); this.sirenOsc.start();
    } else if (!on && this.sirenOsc) {
      try { this.sirenOsc.stop(); } catch (e) { /* ya parada */ }
      this.sirenOsc = null;
    }
  },
  tick(t) { if (this.sirenOsc) this.sirenOsc.frequency.value = 760 + 260 * Math.sin(t * 6); },
};

/* ---------- Guardado ---------- */
const RANGOS = [['Policía', 0], ['Oficial de Policía', 300], ['Subinspector', 800], ['Inspector', 1600], ['Inspector Jefe', 3000]];
const Save = {
  key: 'pn_servicio_v1',
  def() { return { xp: 0, repC: 50, repM: 50, stats: { avisos: 0, detenciones: 0, identificaciones: 0, persecuciones: 0, excesos: 0, turnos: 0, operaciones: 0 }, tips: {} }; },
  data: null,
  load() {
    this.data = this.def();
    try {
      const d = JSON.parse(localStorage.getItem(this.key) || 'null');
      if (d) { Object.assign(this.data, d); this.data.stats = Object.assign(this.def().stats, d.stats || {}); }
    } catch (e) { /* sin guardado */ }
  },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ } },
  reset() { this.data = this.def(); this.save(); },
  rankIndex() { let r = 0; RANGOS.forEach((x, i) => { if (this.data.xp >= x[1]) r = i; }); return r; },
};

/* ---------- Ajustes y consejos ---------- */
const Settings = {
  key: 'pn_settings_v1', d: { quality: 'auto', sound: true, shake: true, big: false, tips: true },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) { /* por defecto */ } this.apply(); },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { /* sin almacenamiento */ } },
  apply() {
    Sfx.on = this.d.sound; document.body.classList.toggle('bigbtn', !!this.d.big);
    if (typeof R3D !== 'undefined' && R3D.on) R3D.setQuality(this.d.quality);
  },
};
const Tips = {
  show(key, text) {
    if (!Settings.d.tips || !Save.data) return;
    Save.data.tips = Save.data.tips || {};
    if (Save.data.tips[key]) return;
    Save.data.tips[key] = 1; Save.save(); G.msg('Consejo: ' + text, 'radio');
  },
};
