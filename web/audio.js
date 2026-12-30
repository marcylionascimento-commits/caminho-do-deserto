// Zero-dependency procedural Web Audio synthesizer for Caminho do Deserto & Vale de Elá.

(() => {
  const MUTE_KEY = 'caminho_deserto_muted_v1';

  class DesertAudio {
    constructor() {
      this.ctx = null;
      this.noiseBuffer = null;
      this.windGain = null;
      this.muted = this.readMuted();
      this.unlocked = false;
    }

    readMuted() {
      try {
        return localStorage.getItem(MUTE_KEY) === '1';
      } catch {
        return false;
      }
    }

    isMuted() {
      return this.muted;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      try {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      } catch {
        // Ignore storage failures
      }
      this.updateWindLevel();
    }

    unlock() {
      try {
        if (!this.ctx) {
          const AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtor) return;
          this.ctx = new AudioCtor();
          this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.0);
          this.startWindBed();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
        this.updateWindLevel();
      } catch {
        this.unlocked = false;
      }
    }

    setPaused(paused) {
      try {
        if (!this.windGain || !this.ctx) return;
        const target = paused || this.muted ? 0 : 0.02;
        this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.2);
      } catch {
        // Ignore
      }
    }

    createNoiseBuffer(ctx, seconds) {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = last * 2.8;
      }
      return buffer;
    }

    startWindBed() {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 330;
      filter.Q.value = 0.7;

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.12;
      lfoGain.gain.value = 100;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.windGain = gain;
    }

    updateWindLevel() {
      try {
        if (!this.ctx || !this.windGain) return;
        const target = this.muted || document.hidden ? 0 : 0.02;
        this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
      } catch {
        // Ignore
      }
    }

    canPlay() {
      return this.unlocked && !this.muted && this.ctx && this.ctx.state === 'running';
    }

    tone(type, freqStart, freqEnd, duration, peak, delay = 0) {
      if (!this.canPlay()) return;
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
      }
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }

    brush(volume, freq, duration) {
      if (!this.canPlay() || !this.noiseBuffer) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t, Math.random() * 1.4, duration + 0.02);
    }

    playJump() { this.tone('triangle', 260, 440, 0.14, 0.08); }
    playStep() { this.brush(0.025, 700 + Math.random() * 160, 0.06); }
    playLand() { this.brush(0.07, 480, 0.11); }
    playSlash() { this.brush(0.11, 1650, 0.11); this.tone('triangle', 520, 220, 0.09, 0.05); }
    playSling() { this.brush(0.1, 2100, 0.08); this.tone('sine', 780, 320, 0.09, 0.05); }
    playAnointedStone() {
      this.brush(0.14, 2400, 0.18);
      this.tone('triangle', 660, 1240, 0.2, 0.07);
      this.tone('sine', 990, 1480, 0.26, 0.05, 0.03);
    }
    playWeaponSwitch() { this.tone('triangle', 380, 560, 0.07, 0.045); }
    playChargeReady() { this.tone('sine', 587.33, 880.0, 0.22, 0.065); }
    playSpecial() {
      this.brush(0.15, 1900, 0.28);
      this.tone('sawtooth', 220, 620, 0.22, 0.055);
      this.tone('triangle', 440, 880, 0.34, 0.07, 0.04);
    }
    playHitEnemy() { this.brush(0.12, 620, 0.09); this.tone('square', 170, 88, 0.09, 0.05); }
    playEnemyKo() { this.tone('triangle', 330, 140, 0.24, 0.07); }
    playBossStun() {
      this.tone('sine', 440, 220, 0.48, 0.085);
      this.tone('triangle', 880, 660, 0.42, 0.06, 0.03);
      this.brush(0.14, 520, 0.22);
    }
    playBossSlam() {
      this.brush(0.18, 280, 0.32);
      this.tone('sawtooth', 96, 48, 0.34, 0.085);
    }
    playBlocked() { this.tone('square', 820, 680, 0.09, 0.045); this.tone('triangle', 1240, 960, 0.14, 0.04); }
    playPlayerHit() { this.brush(0.14, 340, 0.18); this.tone('sawtooth', 140, 68, 0.2, 0.075); }
    playArmorBreak() { this.tone('square', 520, 140, 0.28, 0.075); this.brush(0.16, 1400, 0.26); }
    playWater() {
      this.tone('sine', 523.25, 783.99, 0.18, 0.06);
      this.tone('sine', 783.99, 1046.5, 0.22, 0.05, 0.07);
    }
    playAltar() {
      this.brush(0.1, 840, 0.42);
      this.tone('sine', 293.66, 293.66, 0.65, 0.06);
      this.tone('sine', 440.0, 440.0, 0.65, 0.055, 0.08);
      this.tone('sine', 587.33, 587.33, 0.72, 0.05, 0.16);
    }
    playRespawn() { this.tone('triangle', 220, 392, 0.28, 0.06); }
    playVictory() {
      [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
        this.tone('triangle', f, f, 0.52, 0.07, i * 0.11);
      });
    }
    playCamelStep() {
      this.brush(0.055, 340 + Math.random() * 90, 0.085);
      this.tone('sine', 96, 62, 0.07, 0.045);
    }
    playMountCamel() {
      this.brush(0.1, 900, 0.18);
      this.tone('triangle', 329.63, 493.88, 0.24, 0.065);
      this.tone('sine', 493.88, 659.25, 0.28, 0.05, 0.07);
    }
    playOasisDrink() {
      this.tone('sine', 523.25, 783.99, 0.22, 0.06);
      this.tone('sine', 659.25, 987.77, 0.24, 0.055, 0.06);
      this.tone('sine', 783.99, 1174.66, 0.3, 0.05, 0.12);
    }
    playTypewriter() {
      const now = performance.now();
      if (this._lastTypeMs && now - this._lastTypeMs < 46) return;
      this._lastTypeMs = now;
      this.tone('triangle', 520 + Math.random() * 80, 440, 0.025, 0.018);
    }
    playScrollUnroll() {
      this.brush(0.09, 1450, 0.32);
      this.tone('sine', 293.66, 293.66, 0.45, 0.045, 0.02);
      this.tone('sine', 440.0, 440.0, 0.5, 0.04, 0.09);
    }
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.DesertAudio = DesertAudio;
})();
