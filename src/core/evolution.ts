import type { EvolutionState, RocketPartId } from "./types";

export const PART_ORDER: readonly RocketPartId[] = [
  "leftFin",
  "rightFin",
  "noseCone",
  "engine",
];

export const PART_LABELS: Record<RocketPartId, string> = {
  leftFin: "Left Stabilizer Fin",
  rightFin: "Right Stabilizer Fin",
  noseCone: "Aerodynamic Nose Cone",
  engine: "Main Thruster Engine",
};

export function clampRocketLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.floor(level));
}

export function evolutionFromRocketLevel(level: number): EvolutionState {
  const rocketLevel = clampRocketLevel(level);
  const attachedCount = Math.min(4, rocketLevel);
  const nextPart = attachedCount < 4 ? PART_ORDER[attachedCount] : null;
  return {
    rocketLevel,
    attachedCount,
    leftFin: attachedCount >= 1,
    rightFin: attachedCount >= 2,
    noseCone: attachedCount >= 3,
    engine: attachedCount >= 4,
    nextPart,
    nextPartLabel: nextPart ? PART_LABELS[nextPart] : "Fully assembled",
    tuneLevel: Math.max(0, rocketLevel - 4),
    fullyAssembled: attachedCount >= 4,
  };
}

export function attachedPartIds(level: number): RocketPartId[] {
  const evo = evolutionFromRocketLevel(level);
  return PART_ORDER.filter((part) => evo[part]);
}

export function describeRocketUpgrade(level: number): string {
  const evo = evolutionFromRocketLevel(level);
  if (!evo.fullyAssembled) {
    return `Next: ${evo.nextPartLabel}`;
  }
  if (evo.tuneLevel === 0) {
    return "Fully assembled";
  }
  return `Tune Lv ${evo.tuneLevel}`;
}
