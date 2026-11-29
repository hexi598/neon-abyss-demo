class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.28;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime);
    }
    return this.muted;
  }

  tone({ type = 'square', freq = 440, endFreq = null, duration = 0.1, gain = 0.25, delay = 0 }) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ duration = 0.12, gain = 0.25, filterFreq = 1200, delay = 0 }) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  playShoot(weaponId) {
    if (weaponId === 'scatter') {
      this.noise({ duration: 0.11, gain: 0.32, filterFreq: 1800 });
      this.tone({ type: 'sawtooth', freq: 210, endFreq: 65, duration: 0.11, gain: 0.24 });
    } else if (weaponId === 'rail') {
      this.tone({ type: 'sawtooth', freq: 920, endFreq: 260, duration: 0.16, gain: 0.24 });
      this.tone({ type: 'triangle', freq: 1400, endFreq: 420, duration: 0.12, gain: 0.16 });
    } else if (weaponId === 'tesla') {
      this.tone({ type: 'sawtooth', freq: 1180, endFreq: 420, duration: 0.09, gain: 0.2 });
      this.noise({ duration: 0.06, gain: 0.18, filterFreq: 3200 });
    } else if (weaponId === 'seeker') {
      this.tone({ type: 'sine', freq: 520, endFreq: 860, duration: 0.09, gain: 0.2 });
    } else {
      this.tone({ type: 'square', freq: 620, endFreq: 190, duration: 0.07, gain: 0.16 });
    }
  }

  playZap() {
    this.tone({ type: 'sawtooth', freq: 1320, endFreq: 340, duration: 0.08, gain: 0.15 });
  }

  playCrit() {
    this.tone({ type: 'triangle', freq: 1080, endFreq: 1560, duration: 0.08, gain: 0.18 });
  }

  playJump(doubleJump = false) {
    const base = doubleJump ? 360 : 240;
    this.tone({ type: 'triangle', freq: base, endFreq: base * 2.1, duration: 0.11, gain: 0.22 });
  }

  playDash() {
    this.noise({ duration: 0.1, gain: 0.18, filterFreq: 2400 });
    this.tone({ type: 'sine', freq: 440, endFreq: 150, duration: 0.12, gain: 0.2 });
  }

  playHit() {
    this.tone({ type: 'square', freq: 170, endFreq: 95, duration: 0.05, gain: 0.14 });
  }

  playEnemyDeath() {
    this.noise({ duration: 0.14, gain: 0.24, filterFreq: 1400 });
    this.tone({ type: 'sawtooth', freq: 280, endFreq: 55, duration: 0.16, gain: 0.22 });
  }

  playExplosion() {
    this.noise({ duration: 0.34, gain: 0.45, filterFreq: 700 });
    this.tone({ type: 'sawtooth', freq: 130, endFreq: 32, duration: 0.34, gain: 0.35 });
  }

  playHurt() {
    this.tone({ type: 'sawtooth', freq: 180, endFreq: 60, duration: 0.22, gain: 0.35 });
    this.noise({ duration: 0.16, gain: 0.25, filterFreq: 900 });
  }

  playPickup(type = 'coin') {
    if (type === 'relic' || type === 'core') {
      [523, 659, 784, 1046].forEach((f, i) => {
        this.tone({ type: 'triangle', freq: f, duration: 0.16, gain: 0.24, delay: i * 0.065 });
      });
    } else if (type === 'egg') {
      this.tone({ type: 'sine', freq: 480, endFreq: 720, duration: 0.12, gain: 0.22 });
    } else if (type === 'heart') {
      this.tone({ type: 'triangle', freq: 587, duration: 0.1, gain: 0.22 });
      this.tone({ type: 'triangle', freq: 880, duration: 0.14, gain: 0.22, delay: 0.07 });
    } else {
      this.tone({ type: 'sine', freq: 920, endFreq: 1380, duration: 0.08, gain: 0.18 });
    }
  }

  playSynergy() {
    [440, 554, 659, 880, 1108, 1318].forEach((f, i) => {
      this.tone({ type: 'triangle', freq: f, duration: 0.22, gain: 0.24, delay: i * 0.055 });
    });
  }

  playTerminal() {
    this.tone({ type: 'sine', freq: 380, endFreq: 760, duration: 0.14, gain: 0.2 });
    this.tone({ type: 'triangle', freq: 640, endFreq: 980, duration: 0.16, gain: 0.18, delay: 0.08 });
  }

  playEggHatch() {
    [440, 554, 659, 880].forEach((f, i) => {
      this.tone({ type: 'square', freq: f, duration: 0.11, gain: 0.18, delay: i * 0.055 });
    });
  }

  playDoorUnlock() {
    this.tone({ type: 'triangle', freq: 392, duration: 0.1, gain: 0.2 });
    this.tone({ type: 'triangle', freq: 523, duration: 0.12, gain: 0.22, delay: 0.08 });
    this.tone({ type: 'triangle', freq: 784, duration: 0.18, gain: 0.24, delay: 0.16 });
  }

  playBossRoar() {
    this.tone({ type: 'sawtooth', freq: 160, endFreq: 48, duration: 0.55, gain: 0.35 });
    this.tone({ type: 'square', freq: 112, endFreq: 42, duration: 0.55, gain: 0.22, delay: 0.05 });
  }

  playPortal() {
    [330, 440, 554, 659, 880].forEach((f, i) => {
      this.tone({ type: 'sine', freq: f, duration: 0.18, gain: 0.22, delay: i * 0.06 });
    });
  }
}

export const audio = new SynthAudio();
