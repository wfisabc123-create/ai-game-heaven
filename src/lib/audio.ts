// Synesthetic Web Audio Synthesizer powering all 4 AI 게임천국 experiments.

class LabAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  // Continuous tension drone (Entropy Harvest)
  private tensionOsc: OscillatorNode | null = null;
  private tensionSub: OscillatorNode | null = null;
  private tensionGain: GainNode | null = null;

  // Continuous dissonance hum (Phase Lock)
  private phaseOscA: OscillatorNode | null = null;
  private phaseOscB: OscillatorNode | null = null;
  private phaseGain: GainNode | null = null;

  private lastCascadeTime = 0;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensure();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.stopTension();
      this.stopPhaseDrone();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playUi(high = false): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(high ? 820 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(high ? 1240 : 380, now + 0.05);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // ===== GAME 1: ENTROPY HARVEST =====
  public updateTension(ratio: number, danger: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    if (!this.tensionOsc) {
      this.tensionOsc = ctx.createOscillator();
      this.tensionSub = ctx.createOscillator();
      this.tensionGain = ctx.createGain();
      this.tensionOsc.type = 'sawtooth';
      this.tensionSub.type = 'sine';
      this.tensionGain.gain.setValueAtTime(0.001, now);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      this.tensionOsc.connect(filter);
      this.tensionSub.connect(filter);
      filter.connect(this.tensionGain);
      this.tensionGain.connect(this.master);
      this.tensionOsc.start(now);
      this.tensionSub.start(now);
    }

    const baseFreq = 110 + ratio * 480 + danger * 180;
    this.tensionOsc.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.tensionSub?.frequency.setTargetAtTime(baseFreq * 0.502 + danger * 9, now, 0.03);
    this.tensionGain?.gain.setTargetAtTime(0.08 + Math.min(0.18, ratio * 0.14), now, 0.04);
  }

  public stopTension(): void {
    if (this.tensionGain && this.ctx) {
      this.tensionGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
    }
    try {
      this.tensionOsc?.stop(this.ctx ? this.ctx.currentTime + 0.06 : 0);
      this.tensionSub?.stop(this.ctx ? this.ctx.currentTime + 0.06 : 0);
    } catch {
      // ignore
    }
    this.tensionOsc = null;
    this.tensionSub = null;
    this.tensionGain = null;
  }

  public playHeartbeat(intensity: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + intensity * 40, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.12);
    g.gain.setValueAtTime(0.24 + intensity * 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playHarvest(razorEdge: boolean): void {
    this.stopTension();
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const notes = razorEdge
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]
      : [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const st = now + i * 0.045;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(razorEdge ? 0.2 : 0.15, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + (razorEdge ? 0.45 : 0.28));
      osc.connect(g);
      g.connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.48);
    });
  }

  public playMeltdown(): void {
    this.stopTension();
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  // ===== GAME 2: SYNAPSE CASCADE =====
  public playCascadeNote(chainIndex: number, golden = false): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    if (now - this.lastCascadeTime < 0.024) return;
    this.lastCascadeTime = now;

    // Lush Lydian / Maj9 celestial scale across 3 octaves
    const scale = [
      261.63, 293.66, 329.63, 392.0, 440.0, 493.88,
      523.25, 587.33, 659.25, 783.99, 880.0, 987.77,
      1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
    ];
    const freq = scale[Math.min(scale.length - 1, chainIndex % scale.length)];

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = golden ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (golden) {
      osc.frequency.setValueAtTime(freq * 1.5, now + 0.05);
    }
    g.gain.setValueAtTime(golden ? 0.18 : 0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (golden ? 0.32 : 0.22));
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  // ===== GAME 3: PHASE LOCK =====
  public updatePhaseDrone(detuneAmount: number): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;

    if (!this.phaseOscA) {
      this.phaseOscA = ctx.createOscillator();
      this.phaseOscB = ctx.createOscillator();
      this.phaseGain = ctx.createGain();
      this.phaseOscA.type = 'sine';
      this.phaseOscB.type = 'triangle';
      this.phaseGain.gain.setValueAtTime(0.001, now);
      this.phaseOscA.connect(this.phaseGain);
      this.phaseOscB.connect(this.phaseGain);
      this.phaseGain.connect(this.master);
      this.phaseOscA.start(now);
      this.phaseOscB.start(now);
    }

    // Slight beating dissonance proportional to alignment error!
    this.phaseOscA.frequency.setTargetAtTime(220, now, 0.04);
    this.phaseOscB?.frequency.setTargetAtTime(220 + detuneAmount * 22, now, 0.04);
    this.phaseGain?.gain.setTargetAtTime(0.045 + detuneAmount * 0.03, now, 0.05);
  }

  public stopPhaseDrone(): void {
    if (this.phaseGain && this.ctx) {
      this.phaseGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.02);
    }
    try {
      this.phaseOscA?.stop(this.ctx ? this.ctx.currentTime + 0.06 : 0);
      this.phaseOscB?.stop(this.ctx ? this.ctx.currentTime + 0.06 : 0);
    } catch {
      // ignore
    }
    this.phaseOscA = null;
    this.phaseOscB = null;
    this.phaseGain = null;
  }

  public playPhaseChord(layer: number, perfect: boolean): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    // Build a crystalline chord progressively as layers lock!
    const chord = [220, 277.18, 329.63, 415.3, 493.88, 659.25, 880];
    const count = Math.min(chord.length, Math.max(2, layer + 1));
    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(chord[i] * (perfect ? 1 : 0.992), now);
      g.gain.setValueAtTime((perfect ? 0.14 : 0.08) / Math.sqrt(count), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + (perfect ? 0.65 : 0.25));
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.68);
    }
  }

  public playPhaseShatter(): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const sparkle = [440, 554.37, 659.25, 830.61, 987.77, 1318.51, 1760];
    sparkle.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const st = now + idx * 0.032;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.58);
    });
  }

  public playMiss(): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(88, now + 0.18);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  // ===== GAME 4: PARASITE ENGINE =====
  public playGlitchPop(pitchBoost = 0): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    const base = 320 + Math.min(900, pitchBoost * 45) + Math.random() * 80;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.055);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playMutation(): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const notes = [196, 246.94, 311.13, 392, 523.25, 783.99];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      const st = now + i * 0.055;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.45);
      osc.connect(g);
      g.connect(this.master!);
      osc.start(st);
      osc.stop(st + 0.48);
    });
  }
}

export const labAudio = new LabAudio();
