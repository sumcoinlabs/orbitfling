import { describe, expect, it } from "vitest";
import {
  coinsForRun,
  hyperBoosterDuration,
  incomeMultiplier,
  rocketFlightStats,
  slingshotLaunchSpeed,
  upgradeCost,
} from "./upgrades";

describe("upgrade math", () => {
  it("raises slingshot launch speed with level and pull", () => {
    expect(slingshotLaunchSpeed(0, 1)).toBeGreaterThan(slingshotLaunchSpeed(0, 0.3));
    expect(slingshotLaunchSpeed(5, 1)).toBeGreaterThan(slingshotLaunchSpeed(0, 1));
  });

  it("scales upgrade costs upward for every track", () => {
    expect(upgradeCost("slingshot", 1)).toBeGreaterThan(upgradeCost("slingshot", 0));
    expect(upgradeCost("rocket", 3)).toBeGreaterThan(upgradeCost("rocket", 1));
    expect(upgradeCost("income", 4)).toBeGreaterThan(upgradeCost("income", 2));
  });

  it("increases income multiplier and run payouts", () => {
    expect(incomeMultiplier(0)).toBe(1);
    expect(incomeMultiplier(3)).toBeCloseTo(2.2);
    const base = coinsForRun(40, 0, 0, false);
    expect(base).toBeGreaterThan(40);
    const boosted = coinsForRun(40, 3, 0, false);
    const gated = coinsForRun(40, 0, 5, true);
    expect(boosted).toBeGreaterThan(base);
    expect(gated).toBeGreaterThan(base);
  });

  it("improves rocket flight stats as parts attach", () => {
    const bare = rocketFlightStats(0);
    const fins = rocketFlightStats(2);
    const full = rocketFlightStats(4);
    expect(fins.lift).toBeGreaterThan(bare.lift);
    expect(fins.control).toBeGreaterThan(bare.control);
    expect(full.thrust).toBeGreaterThan(fins.thrust);
    expect(full.drag).toBeLessThan(bare.drag);
    expect(rocketFlightStats(6).thrust).toBeGreaterThan(full.thrust);
  });

  it("keeps hyper-booster locked at level 0 and longer when upgraded", () => {
    expect(hyperBoosterDuration(0)).toBe(0);
    expect(hyperBoosterDuration(2)).toBeGreaterThan(hyperBoosterDuration(1));
  });
});
