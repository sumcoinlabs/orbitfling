import { describe, expect, it } from "vitest";
import {
  createLaunchState,
  isStalled,
  passedFinishGate,
  simulateFlight,
  stepFlight,
} from "./physics";

describe("flight physics", () => {
  it("lets a bare tin capsule hop only a few meters on a full first launch", () => {
    const result = simulateFlight({
      pull: 1,
      slingshotLevel: 0,
      rocketLevel: 0,
      courseId: 1,
    });
    expect(result.distance).toBeGreaterThan(1.2);
    expect(result.distance).toBeLessThan(16);
    expect(result.state.alive).toBe(false);
  });

  it("launches farther when the slingshot is upgraded", () => {
    const weak = simulateFlight({ slingshotLevel: 0, rocketLevel: 0, pull: 1 });
    const strong = simulateFlight({ slingshotLevel: 6, rocketLevel: 0, pull: 1 });
    expect(strong.distance).toBeGreaterThan(weak.distance * 1.6);
  });

  it("gains speed when the nose is dipped", () => {
    let diving = createLaunchState(1, 2, 2);
    let climbing = createLaunchState(1, 2, 2);
    for (let i = 0; i < 18; i += 1) {
      diving = stepFlight(diving, { pitch: 0, bank: 0, boost: false }, 1 / 60, 2, 1);
      climbing = stepFlight(climbing, { pitch: 0, bank: 0, boost: false }, 1 / 60, 2, 1);
    }
    for (let i = 0; i < 22; i += 1) {
      diving = stepFlight(diving, { pitch: -1, bank: 0, boost: false }, 1 / 60, 2, 1);
      climbing = stepFlight(climbing, { pitch: 1, bank: 0, boost: false }, 1 / 60, 2, 1);
    }
    expect(diving.speed).toBeGreaterThan(climbing.speed);
    expect(diving.pitch).toBeLessThan(climbing.pitch);
  });

  it("climbs when the nose is pulled up at healthy speed", () => {
    let state = createLaunchState(1, 4, 4);
    const startY = state.y;
    for (let i = 0; i < 20; i += 1) {
      state = stepFlight(state, { pitch: 0.7, bank: 0, boost: false }, 1 / 60, 4, 1);
    }
    expect(state.y).toBeGreaterThan(startY);
  });

  it("stalls if the rocket is over-pitched at low speed", () => {
    expect(isStalled(0.8, 3.2, 0)).toBe(true);
    expect(isStalled(0.1, 12, 0)).toBe(false);

    let state = createLaunchState(0.35, 0, 0);
    state = { ...state, speed: 3.1, pitch: 0.82, vy: 1.2 };
    const stalled = stepFlight(state, { pitch: 1, bank: 0, boost: false }, 1 / 60, 0, 1);
    expect(stalled.stalled).toBe(true);
    expect(stalled.speed).toBeLessThan(state.speed);
  });

  it("flies dramatically farther once fins, nose, and engine are attached", () => {
    const bare = simulateFlight({ rocketLevel: 0, slingshotLevel: 3, pull: 1, maxTime: 20 });
    const evolved = simulateFlight({
      rocketLevel: 4,
      slingshotLevel: 3,
      pull: 1,
      maxTime: 20,
      inputAt: (_t, state) => ({
        pitch: state.y < 8 ? 0.15 : state.speed < 10 ? -0.35 : 0.05,
        bank: 0,
        boost: false,
      }),
    });
    expect(evolved.distance).toBeGreaterThan(bare.distance * 4);
    expect(evolved.distance).toBeGreaterThan(40);
  });

  it("detects a clean pass through the orbital finish gate", () => {
    expect(passedFinishGate(200, 214, 0.4, 15.6, 210)).toBe(true);
    expect(passedFinishGate(200, 214, 22, 15.6, 210)).toBe(false);
    expect(passedFinishGate(220, 230, 0, 16, 210)).toBe(false);
  });
});
