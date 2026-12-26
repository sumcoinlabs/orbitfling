import { evolutionFromRocketLevel } from "./evolution";
import type { RocketFlightStats, UpgradeKind } from "./types";

export const STARTING_COINS = 18;

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.floor(level));
}

export function upgradeCost(kind: UpgradeKind, currentLevel: number): number {
  const level = clampLevel(currentLevel);
  const base = kind === "slingshot" ? 14 : kind === "rocket" ? 16 : 18;
  const growth = kind === "slingshot" ? 1.36 : kind === "rocket" ? 1.4 : 1.38;
  return Math.round(base * growth ** level);
}

export function slingshotLaunchSpeed(level: number, pull: number): number {
  const sling = clampLevel(level);
  const clampedPull = Math.min(1, Math.max(0, pull));
  const power = 5.4 + sling * 1.7;
  return power * (0.22 + 0.78 * clampedPull);
}

export function incomeMultiplier(level: number): number {
  return 1 + clampLevel(level) * 0.4;
}

export function coinsForDistance(distance: number, incomeLevel: number): number {
  const meters = Math.max(0, distance);
  return Math.floor(meters * 2.2 * incomeMultiplier(incomeLevel));
}

export function coinsForRun(
  distance: number,
  incomeLevel: number,
  ringCoins: number,
  clearedGate: boolean,
): number {
  const travel = coinsForDistance(distance, incomeLevel);
  const rings = Math.max(0, Math.floor(ringCoins));
  const bonus = clearedGate ? Math.round(40 * incomeMultiplier(incomeLevel)) : 0;
  const consolation = travel + rings + bonus === 0 ? 2 : 0;
  return travel + rings + bonus + consolation;
}

export function hyperBoosterDuration(level: number): number {
  const lv = clampLevel(level);
  if (lv <= 0) return 0;
  return 1.15 + lv * 0.45;
}

export function hyperBoosterThrust(level: number): number {
  const lv = clampLevel(level);
  if (lv <= 0) return 0;
  return 11 + lv * 2.4;
}

export function rocketFlightStats(rocketLevel: number): RocketFlightStats {
  const evo = evolutionFromRocketLevel(rocketLevel);
  const fins = (evo.leftFin ? 1 : 0) + (evo.rightFin ? 1 : 0);
  const tune = evo.tuneLevel;
  return {
    launchBonus:
      1 + fins * 0.05 + (evo.noseCone ? 0.07 : 0) + (evo.engine ? 0.04 : 0) + tune * 0.025,
    lift: 0.035 + fins * 0.16 + (evo.noseCone ? 0.1 : 0) + (evo.engine ? 0.04 : 0) + tune * 0.03,
    drag: Math.max(
      0.018,
      0.072 - fins * 0.004 - (evo.noseCone ? 0.022 : 0) - (evo.engine ? 0.004 : 0) - tune * 0.0015,
    ),
    thrust: evo.engine ? 13.5 + tune * 2.1 : 0,
    control: 0.42 + fins * 0.38 + (evo.noseCone ? 0.16 : 0) + (evo.engine ? 0.08 : 0) + tune * 0.04,
    stallSpeed: Math.max(3.4, 8.6 - fins * 1.15 - (evo.noseCone ? 0.7 : 0) - tune * 0.15),
    stallPitch: 0.56 + fins * 0.03 + (evo.noseCone ? 0.04 : 0),
  };
}

export function canAfford(coins: number, cost: number): boolean {
  return coins >= cost && cost >= 0;
}
