// All sound is synthesised with WebAudio oscillators: a gentle
// pentatonic music loop per depth plus named sound effects. No files,
// starts on first interaction, mutable with the HUD button or N key.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.noteIndex = 0;
    this.depthIndex = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.16, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, vol, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const gain = this.ctx.createGain();
    gain.gain.value = vol || 0.12;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'key': this.tone(880, 0.18, 'triangle', 0.2); this.tone(1318, 0.28, 'triangle', 0.18, null, 0.09); break;
      case 'relic': [659, 880, 1108, 1318].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.16, null, i * 0.08)); break;
      case 'shard': this.tone(1568, 0.09, 'sine', 0.07); break;
      case 'flare': this.noise(0.35, 0.14); this.tone(392, 0.4, 'sine', 0.12, 784); break;
      case 'dash': this.noise(0.16, 0.08); break;
      case 'hurt': this.tone(220, 0.35, 'sawtooth', 0.14, 110); break;
      case 'gate': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.18, null, i * 0.12)); break;
      case 'brazier': this.noise(0.5, 0.1); this.tone(330, 0.5, 'sine', 0.1, 495); break;
      case 'trap': this.tone(147, 0.25, 'square', 0.1, 98); break;
      case 'portal': this.tone(587, 0.45, 'sine', 0.14, 1174); break;
      case 'buy': this.tone(988, 0.15, 'triangle', 0.16); this.tone(1318, 0.22, 'triangle', 0.14, null, 0.08); break;
      case 'feat': [784, 988, 1174].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.15, null, i * 0.09)); break;
      case 'event': this.tone(196, 0.8, 'sine', 0.22); this.tone(294, 0.8, 'sine', 0.12, null, 0.05); break;
      case 'click': this.tone(660, 0.06, 'triangle', 0.08); break;
      case 'route': this.tone(523, 0.12, 'sine', 0.1, 659); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.18, null, i * 0.14)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, null, i * 0.18)); break;
    }
  }

  // Slow pentatonic plucks; root rises a step each depth.
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = 0.62;
    const scale = [0, 2, 4, 7, 9, 12, 9, 7];
    const root = 220 * Math.pow(2, (this.depthIndex % 4) / 12);
    const semis = scale[this.noteIndex % scale.length];
    this.noteIndex++;
    this.tone(root * Math.pow(2, semis / 12), 0.55, 'triangle', 0.045);
    if (this.noteIndex % 8 === 0) this.tone(root / 2, 1.6, 'sine', 0.05);
  }
}
