// 程式化 Web Audio 音效合成器（無須外部音檔，零延遲觸發）
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastShootTime = 0;
    this.lastHitGateTime = 0;
    this.lastHitEnemyTime = 0;
    this.lastExplosionTime = 0;
    this.lastBossWarnTime = 0;
    this.lastBossAtkTime = 0;
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    return this.enabled;
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.init();
    return this.enabled;
  }

  playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.08) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  shoot(weaponType = 'rifle') {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastShootTime < 58) return;
    this.lastShootTime = now;

    if (weaponType === 'plasma') {
      this.playTone(580, 190, 0.08, 'sawtooth', 0.05);
    } else if (weaponType === 'shotgun') {
      this.playTone(220, 75, 0.09, 'square', 0.06);
    } else if (weaponType === 'gatling') {
      this.playTone(360, 140, 0.045, 'triangle', 0.045);
    } else {
      this.playTone(310, 120, 0.05, 'triangle', 0.04);
    }
  }

  hitGate(val) {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastHitGateTime < 45) return;
    this.lastHitGateTime = now;
    const pitch = Math.min(980, Math.max(280, 440 + val * 8));
    this.playTone(pitch, pitch * 1.15, 0.055, 'sine', 0.055);
  }

  gateFlipPositive() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(523, 784, 0.14, 'triangle', 0.1);
    setTimeout(() => this.playTone(784, 1046, 0.16, 'triangle', 0.1), 70);
  }

  passGoodGate() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(440, 660, 0.12, 'sine', 0.11);
    setTimeout(() => this.playTone(660, 880, 0.18, 'sine', 0.11), 65);
  }

  passBadGate() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(260, 110, 0.22, 'sawtooth', 0.09);
  }

  hitTarget() {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastHitEnemyTime < 50) return;
    this.lastHitEnemyTime = now;
    this.playTone(190, 95, 0.045, 'square', 0.035);
  }

  barrelBreak() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(320, 80, 0.16, 'sawtooth', 0.11);
    setTimeout(() => this.playTone(587, 880, 0.18, 'triangle', 0.1), 60);
  }

  explosion() {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastExplosionTime < 70) return;
    this.lastExplosionTime = now;
    this.playTone(150, 32, 0.28, 'sawtooth', 0.13);
    this.playTone(95, 28, 0.22, 'triangle', 0.11);
  }

  buff() {
    if (!this.enabled || !this.ctx) return;
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.04, 0.11, 'triangle', 0.09), idx * 55);
    });
  }

  bossWarning() {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastBossWarnTime < 900) return;
    this.lastBossWarnTime = now;
    this.playTone(440, 310, 0.16, 'sawtooth', 0.09);
    setTimeout(() => this.playTone(440, 310, 0.16, 'sawtooth', 0.09), 210);
  }

  bossAttack() {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastBossAtkTime < 120) return;
    this.lastBossAtkTime = now;
    this.playTone(210, 48, 0.22, 'sawtooth', 0.11);
  }

  upgrade() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(587, 880, 0.09, 'triangle', 0.09);
    setTimeout(() => this.playTone(880, 1175, 0.12, 'triangle', 0.09), 65);
  }

  uiClick() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(620, 420, 0.04, 'sine', 0.05);
  }

  victory() {
    if (!this.enabled || !this.ctx) return;
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.22, 'triangle', 0.11), idx * 110);
    });
  }

  defeat() {
    if (!this.enabled || !this.ctx) return;
    const notes = [349, 311, 277, 207];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 0.94, 0.25, 'sawtooth', 0.09), idx * 130);
    });
  }
}

export const sfx = new SoundFX();
