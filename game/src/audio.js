// Ember Orbit — synthesized sound. No audio files: every effect is a small
// WebAudio patch, so the game stays silent-file-free and works offline.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  tone(freqA, freqB, seconds, type, volume) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqB), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise(seconds, volume, lowpass) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  shoot() { this.tone(880, 320, 0.08, 'square', 0.10); }
  hit() { this.noise(0.12, 0.25, 2400); this.tone(220, 60, 0.14, 'sawtooth', 0.18); }
  boom() { this.noise(0.35, 0.4, 900); this.tone(160, 40, 0.3, 'sawtooth', 0.25); }
  pickup() { this.tone(660, 990, 0.09, 'sine', 0.2); this.tone(990, 1320, 0.1, 'sine', 0.14); }
  hurt() { this.tone(300, 55, 0.35, 'sawtooth', 0.3); this.noise(0.25, 0.3, 1200); }
  waveStart() { this.tone(330, 660, 0.18, 'triangle', 0.22); }
  gameOver() {
    this.tone(392, 392, 0.22, 'triangle', 0.22);
    setTimeout(() => this.tone(311, 311, 0.22, 'triangle', 0.22), 220);
    setTimeout(() => this.tone(233, 180, 0.5, 'triangle', 0.22), 440);
  }
}
