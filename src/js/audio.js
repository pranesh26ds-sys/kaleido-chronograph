/**
 * Procedural Web Audio API engine for subtle chronograph background rhythm
 * and interactive sound effects (no external audio files required).
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.volume = 0.75;
    this.sfxEnabled = true;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
  }

  #playTone(freq, duration, type = 'sine', gainLevel = 0.12, delay = 0) {
    if (!this.ctx || !this.masterGain || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /**
   * Subtle procedural ambient beat pulse (background music/rhythm).
   * @param {number} beatCount
   */
  playBeatTick(beatCount) {
    const scale = [220, 261.63, 293.66, 329.63, 392.0];
    const isDownbeat = beatCount % 4 === 0;
    this.#playTone(isDownbeat ? 110 : 164.81, isDownbeat ? 0.28 : 0.16, 'triangle', isDownbeat ? 0.09 : 0.045);
    const melodyFreq = scale[beatCount % scale.length];
    this.#playTone(melodyFreq, 0.35, 'sine', 0.03, 0.02);
  }

  playSplit() {
    this.#playTone(523.25, 0.18, 'sine', 0.11);
    this.#playTone(783.99, 0.24, 'triangle', 0.07, 0.04);
  }

  playJudgment(type) {
    if (type === 'PERFECT') {
      this.#playTone(659.25, 0.2, 'sine', 0.1);
      this.#playTone(987.77, 0.26, 'sine', 0.08, 0.04);
    } else if (type === 'GOOD') {
      this.#playTone(440, 0.16, 'triangle', 0.07);
    } else {
      this.#playTone(130.81, 0.22, 'sawtooth', 0.05);
    }
  }

  playVictory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.#playTone(freq, 0.38, 'triangle', 0.1, i * 0.09);
    });
  }

  playDefeat() {
    [293.66, 246.94, 196.0].forEach((freq, i) => {
      this.#playTone(freq, 0.42, 'sine', 0.09, i * 0.12);
    });
  }
}
