/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterVolume: GainNode | null = null;
  private ambientOscillator1: OscillatorNode | null = null;
  private ambientOscillator2: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  public enabled: boolean = false;

  constructor() {
    // Lazy initialize when user interacts
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterVolume = this.ctx.createGain();
      this.masterVolume.gain.setValueAtTime(0.3, this.ctx.currentTime);
      this.masterVolume.connect(this.ctx.destination);
      this.enabled = true;
      this.startAmbient();
    } catch (e) {
      console.warn("Audio Context failed to initialize:", e);
    }
  }

  toggle(state: boolean) {
    this.enabled = state;
    if (state) {
      this.init();
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      if (this.ambientGain) {
        this.ambientGain.gain.setTargetAtTime(0.08, this.ctx!.currentTime, 0.5);
      }
    } else {
      if (this.ambientGain) {
        this.ambientGain.gain.setTargetAtTime(0, this.ctx ? this.ctx.currentTime : 0, 0.2);
      }
    }
  }

  private startAmbient() {
    if (!this.ctx || !this.masterVolume || !this.enabled) return;

    try {
      // Harmonic ambient drone oscillator 1 (Base root note - low space drone)
      this.ambientOscillator1 = this.ctx.createOscillator();
      this.ambientOscillator1.type = "sine";
      this.ambientOscillator1.frequency.setValueAtTime(55, this.ctx.currentTime); // A1

      // Harmonic ambient drone oscillator 2 (Deep fifth - chaotic tension)
      this.ambientOscillator2 = this.ctx.createOscillator();
      this.ambientOscillator2.type = "sawtooth";
      this.ambientOscillator2.frequency.setValueAtTime(82.4, this.ctx.currentTime); // E2

      // Bandpass filter to make it moody and watery
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.setValueAtTime(3, this.ctx.currentTime);
      filter.frequency.setValueAtTime(120, this.ctx.currentTime);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

      this.ambientOscillator1.connect(filter);
      this.ambientOscillator2.connect(filter);
      filter.connect(this.ambientGain);
      this.ambientGain.connect(this.masterVolume);

      this.ambientOscillator1.start();
      this.ambientOscillator2.start();
    } catch (err) {
      console.warn("Could not start ambient drone:", err);
    }
  }

  updateAmbientIntensity(population: number) {
    if (!this.ctx || !this.enabled || !this.ambientOscillator1 || !this.ambientOscillator2) return;

    const baseFreq = 55 + Math.min(population * 1.5, 40); // slide base tone up as we get crowded
    const tensionFreq = 82.4 + Math.min(population * 2.5, 70); 

    this.ambientOscillator1.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.8);
    this.ambientOscillator2.frequency.setTargetAtTime(tensionFreq, this.ctx.currentTime, 0.8);

    // Increase ambient volume slightly as population increases, indicating mounting pressure
    const targetGain = Math.min(0.08 + (population * 0.004), 0.2);
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.5);
    }
  }

  playSpawnSound() {
    if (!this.ctx || !this.masterVolume || !this.enabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, now); // Low sweep up
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.3);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(now + 0.4);
  }

  playCollectSound() {
    if (!this.ctx || !this.masterVolume || !this.enabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    // Short high crisp ping tone
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.15); // C6

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(now + 0.2);
  }

  playHitSound() {
    if (!this.ctx || !this.masterVolume || !this.enabled) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.linearRampToValueAtTime(30, now + 0.25);

    // Low pass filter on the warning hit
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(180, now);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterVolume);

    osc.start();
    osc.stop(now + 0.3);
  }

  playPuzzleSolvedSound() {
    if (!this.ctx || !this.masterVolume || !this.enabled) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = "triangle";
    osc1.frequency.setValueAtTime(329.63, now); // E4
    osc1.frequency.setValueAtTime(440, now + 0.15); // A4
    osc1.frequency.setValueAtTime(554.37, now + 0.3); // C#5

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(164.81, now); // E3
    osc2.frequency.exponentialRampToValueAtTime(220, now + 0.4);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterVolume);

    osc1.start();
    osc2.start();
    osc1.stop(now + 0.6);
    osc2.stop(now + 0.6);
  }
}

export const audio = new AudioEngine();
