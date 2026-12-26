export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private wind: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private engine: { osc: OscillatorNode; gain: GainNode } | null = null;
  muted = false;

  unlock(): void {
    const ctx = this.ensure();
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) {
      this.master.gain.value = muted ? 0 : 0.22;
    }
  }

  startBeds(): void {
    const ctx = this.ensure();
    if (!this.wind) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 90;
      filter.type = "bandpass";
      filter.frequency.value = 420;
      filter.Q.value = 0.7;
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master!);
      osc.start();
      this.wind = { osc, gain, filter };
    }
    if (!this.engine) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = 70;
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(this.master!);
      osc.start();
      this.engine = { osc, gain };
    }
  }

  setFlightBeds(speed: number, thrusting: boolean, flying: boolean): void {
    if (!this.wind || !this.engine || !this.ctx) return;
    const now = this.ctx.currentTime;
    const windAmt = flying ? Math.min(0.09, 0.015 + speed * 0.0024) : 0;
    this.wind.gain.gain.setTargetAtTime(windAmt, now, 0.08);
    this.wind.filter.frequency.setTargetAtTime(280 + speed * 18, now, 0.1);
    const engAmt = flying && thrusting ? 0.05 : 0;
    this.engine.gain.gain.setTargetAtTime(engAmt, now, 0.06);
    this.engine.osc.frequency.setTargetAtTime(62 + speed * 1.6, now, 0.08);
  }

  click(): void {
    this.blip(520, 0.05, "square", 0.05);
  }

  stretch(pull: number): void {
    this.blip(180 + pull * 220, 0.04, "sawtooth", 0.03);
  }

  launch(): void {
    this.sweep(140, 420, 0.28, "sawtooth", 0.09);
    this.noiseBurst(0.18, 0.08);
  }

  ring(kind: "coin" | "energy"): void {
    if (kind === "energy") {
      this.blip(740, 0.09, "sine", 0.07);
      this.blip(980, 0.12, "triangle", 0.05);
    } else {
      this.blip(880, 0.08, "square", 0.05);
      this.blip(1320, 0.1, "sine", 0.04);
    }
  }

  bump(): void {
    this.noiseBurst(0.16, 0.1);
    this.blip(110, 0.16, "square", 0.07);
  }

  land(): void {
    this.sweep(180, 70, 0.22, "triangle", 0.08);
  }

  upgrade(): void {
    this.blip(392, 0.08, "triangle", 0.06);
    this.blip(523, 0.1, "triangle", 0.06);
    this.blip(659, 0.14, "sine", 0.05);
  }

  deny(): void {
    this.blip(160, 0.12, "square", 0.05);
  }

  gate(): void {
    this.blip(523, 0.12, "sine", 0.06);
    this.blip(659, 0.14, "sine", 0.06);
    this.blip(784, 0.2, "triangle", 0.07);
  }

  boost(): void {
    this.sweep(220, 640, 0.24, "sawtooth", 0.08);
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.22;
      master.connect(ctx.destination);
      this.ctx = ctx;
      this.master = master;
    }
    return this.ctx;
  }

  private blip(freq: number, dur: number, type: OscillatorType, gainValue: number): void {
    if (this.muted) return;
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainValue;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  private sweep(
    from: number,
    to: number,
    dur: number,
    type: OscillatorType,
    gainValue: number,
  ): void {
    if (this.muted) return;
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), ctx.currentTime + dur);
    gain.gain.value = gainValue;
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.master!);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  private noiseBurst(dur: number, gainValue: number): void {
    if (this.muted) return;
    const ctx = this.ensure();
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    src.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.value = 900;
    gain.gain.value = gainValue;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master!);
    src.start();
  }
}
