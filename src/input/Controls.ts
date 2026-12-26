import type { FlightInput, GamePhase } from "../core/types";

export class Controls {
  pitch = 0;
  bank = 0;
  boostQueued = false;
  pull = 0;
  aiming = false;
  pointerHeld = false;
  private launchReleased = false;
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private lastX = 0;
  private lastY = 0;
  private keys = new Set<string>();
  private phase: GamePhase = "pad";

  constructor(private readonly target: HTMLElement) {
    target.addEventListener("pointerdown", this.onPointerDown);
    target.addEventListener("pointermove", this.onPointerMove);
    target.addEventListener("pointerup", this.onPointerUp);
    target.addEventListener("pointercancel", this.onPointerUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== "aim") {
      this.aiming = false;
      if (phase !== "flight") this.pull = 0;
    }
    if (phase !== "flight") {
      this.pitch = 0;
      this.bank = 0;
    }
  }

  consumeBoost(): boolean {
    const queued = this.boostQueued;
    this.boostQueued = false;
    return queued;
  }

  consumeLaunch(): boolean {
    const released = this.launchReleased;
    this.launchReleased = false;
    return released;
  }

  decayFlightStick(dt: number): void {
    if (this.pointerHeld || this.phase !== "flight") return;
    const damp = Math.exp(-3.2 * dt);
    this.pitch *= damp;
    this.bank *= damp;
  }

  flightInput(): FlightInput {
    let pitch = this.pitch;
    let bank = this.bank;
    if (this.keys.has("arrowup") || this.keys.has("w")) pitch += 1;
    if (this.keys.has("arrowdown") || this.keys.has("s")) pitch -= 1;
    if (this.keys.has("arrowleft") || this.keys.has("a")) bank -= 1;
    if (this.keys.has("arrowright") || this.keys.has("d")) bank += 1;
    return {
      pitch: Math.max(-1, Math.min(1, pitch)),
      bank: Math.max(-1, Math.min(1, bank)),
      boost: this.consumeBoost() || this.keys.has(" "),
    };
  }

  dispose(): void {
    this.target.removeEventListener("pointerdown", this.onPointerDown);
    this.target.removeEventListener("pointermove", this.onPointerMove);
    this.target.removeEventListener("pointerup", this.onPointerUp);
    this.target.removeEventListener("pointercancel", this.onPointerUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (this.phase !== "pad" && this.phase !== "aim" && this.phase !== "flight") return;
    this.pointerId = event.pointerId;
    this.pointerHeld = true;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
    this.target.setPointerCapture(event.pointerId);
    if (this.phase === "pad" || this.phase === "aim") {
      this.aiming = true;
    }
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId) return;
    const dx = event.clientX - this.startX;
    const dy = event.clientY - this.startY;
    if (this.phase === "pad" || this.phase === "aim") {
      const dist = Math.hypot(dx, Math.max(0, dy));
      this.pull = Math.max(0, Math.min(1, dist / 150));
    } else if (this.phase === "flight") {
      const mx = event.clientX - this.lastX;
      const my = event.clientY - this.lastY;
      this.bank = Math.max(-1, Math.min(1, this.bank + mx / 90));
      this.pitch = Math.max(-1, Math.min(1, this.pitch - my / 90));
    }
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId) return;
    this.pointerId = null;
    this.pointerHeld = false;
    if ((this.phase === "pad" || this.phase === "aim") && this.aiming) {
      this.launchReleased = this.pull >= 0.12;
      this.aiming = false;
    }
    if (this.phase === "flight") {
      this.pitch *= 0.2;
      this.bank *= 0.2;
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    this.keys.add(key);
    if (key === " " || key.startsWith("arrow")) event.preventDefault();
    if (key === " " && this.phase === "flight") this.boostQueued = true;
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.key.toLowerCase());
  };
}
