export type AgeGroup = "under13" | "13plus";

export type CourseId = 1 | 2 | 3;

export type RocketPartId = "leftFin" | "rightFin" | "noseCone" | "engine";

export type UpgradeKind = "slingshot" | "rocket" | "income";

export type GamePhase = "age" | "pad" | "aim" | "flight" | "results";

export interface EvolutionState {
  rocketLevel: number;
  attachedCount: number;
  leftFin: boolean;
  rightFin: boolean;
  noseCone: boolean;
  engine: boolean;
  nextPart: RocketPartId | null;
  nextPartLabel: string;
  tuneLevel: number;
  fullyAssembled: boolean;
}

export interface RocketFlightStats {
  launchBonus: number;
  lift: number;
  drag: number;
  thrust: number;
  control: number;
  stallSpeed: number;
  stallPitch: number;
}

export interface FlightInput {
  pitch: number;
  bank: number;
  boost: boolean;
}

export interface FlightState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitch: number;
  yaw: number;
  roll: number;
  speed: number;
  stalled: boolean;
  alive: boolean;
  distance: number;
  maxAltitude: number;
  boostTime: number;
  boostReady: boolean;
  elapsed: number;
}

export interface CourseDef {
  id: CourseId;
  family: string;
  skyName: string;
  gateDistance: number;
  gravity: number;
  ringCount: number;
  debrisCount: number;
  fogNear: number;
  fogFar: number;
}

export interface SaveData {
  version: 1;
  coins: number;
  slingshot: number;
  income: number;
  hyperBooster: number;
  rocketByCourse: Record<CourseId, number>;
  bestDistance: number;
  bestByCourse: Record<CourseId, number>;
  unlockedCourses: CourseId[];
  currentCourse: CourseId;
  mute: boolean;
  ageGroup: AgeGroup | null;
  adsRemoved: boolean;
  starterPackBought: boolean;
  runs: number;
}

export interface RunResult {
  distance: number;
  coins: number;
  rings: number;
  clearedGate: boolean;
  crashed: boolean;
  courseId: CourseId;
}
