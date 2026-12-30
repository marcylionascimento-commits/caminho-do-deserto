// Procedural Web Audio soundscape for Caminho do Deserto v0.4.0 (zero external audio files).

(() => {
  class DesertAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.paused = false;
    }

    unlock() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        this.ctx = new Ctor();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      return this.muted;
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    setPaused(paused) {
      this.paused = Boolean(paused);
    }

    tone(freqStart, freqEnd, duration, type, peak) {
      if (this.muted || this.paused || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freqStart, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak || 0.06, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {}
    }

    playPauseToggle(pausing) {
      const prevPaused = this.paused;
      this.paused = false;
      if (pausing) {
        this.tone(440, 310, 0.09, 'triangle', 0.045);
      } else {
        this.tone(330, 480, 0.09, 'triangle', 0.045);
      }
      this.paused = prevPaused;
    }

    playJump() { this.tone(240, 430, 0.11, 'sine', 0.05); }
    playLand() { this.tone(140, 72, 0.08, 'triangle', 0.04); }
    playStep() { this.tone(110, 68, 0.045, 'triangle', 0.02); }
    playCamelStep() { this.tone(92, 54, 0.055, 'triangle', 0.028); }
    playSlash() { this.tone(420, 180, 0.09, 'sawtooth', 0.03); }
    playSling() { this.tone(540, 290, 0.08, 'triangle', 0.04); }
    playChargeReady() { this.tone(520, 880, 0.16, 'sine', 0.05); }
    playSpecial() { this.tone(340, 720, 0.28, 'triangle', 0.075); }
    playAnointedStone() { this.tone(420, 960, 0.24, 'sine', 0.07); }
    playHitEnemy() { this.tone(220, 95, 0.10, 'square', 0.035); }
    playEnemyKo() { this.tone(300, 120, 0.22, 'sawtooth', 0.05); }
    playBlocked() { this.tone(680, 520, 0.09, 'square', 0.03); }
    playPlayerHit() { this.tone(190, 70, 0.20, 'sawtooth', 0.06); }
    playArmorBreak() { this.tone(480, 110, 0.26, 'sawtooth', 0.065); }
    playWater() { this.tone(440, 760, 0.16, 'sine', 0.05); }
    playArmorPickup() { this.tone(523, 784, 0.22, 'triangle', 0.06); }
    playSmoothStone() {
      this.tone(660, 990, 0.14, 'sine', 0.055);
      setTimeout(() => this.tone(990, 1320, 0.16, 'sine', 0.05), 80);
    }
    playAltar() {
      this.tone(392, 587, 0.26, 'triangle', 0.06);
      setTimeout(() => this.tone(587, 784, 0.28, 'sine', 0.05), 110);
    }
    playRespawn() { this.tone(320, 220, 0.22, 'triangle', 0.05); }
    playWeaponSwitch() { this.tone(380, 520, 0.07, 'sine', 0.035); }
    playBossStun() { this.tone(160, 62, 0.34, 'sawtooth', 0.08); }
    playBossSlam() { this.tone(110, 42, 0.30, 'triangle', 0.085); }
    playBossPhase() {
      this.tone(220, 147, 0.28, 'sawtooth', 0.07);
      setTimeout(() => this.tone(196, 294, 0.26, 'triangle', 0.06), 140);
    }
    playSpearEmbed() { this.tone(460, 120, 0.20, 'square', 0.055); }
    playBossKneel() { this.tone(260, 88, 0.45, 'sawtooth', 0.08); }
    playSwordUnlock() {
      this.tone(523, 659, 0.16, 'triangle', 0.06);
      setTimeout(() => this.tone(659, 784, 0.18, 'triangle', 0.06), 110);
      setTimeout(() => this.tone(784, 1046, 0.32, 'sine', 0.07), 230);
    }
    playVictory() {
      this.tone(440, 554, 0.18, 'triangle', 0.06);
      setTimeout(() => this.tone(554, 659, 0.20, 'triangle', 0.06), 120);
      setTimeout(() => this.tone(659, 880, 0.38, 'sine', 0.07), 260);
    }
    playMountCamel() { this.tone(280, 460, 0.18, 'triangle', 0.055); }
    playOasisDrink() { this.tone(480, 840, 0.22, 'sine', 0.05); }
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.DesertAudio = DesertAudio;
})();
