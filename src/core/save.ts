import { isCourseId } from "./courses";
import { STARTING_COINS, clampLevel } from "./upgrades";
import type { AgeGroup, CourseId, SaveData } from "./types";

export const SAVE_KEY = "orbitfling.save.v1";

export function defaultSave(): SaveData {
  return {
    version: 1,
    coins: STARTING_COINS,
    slingshot: 0,
    income: 0,
    hyperBooster: 0,
    rocketByCourse: { 1: 0, 2: 0, 3: 0 },
    bestDistance: 0,
    bestByCourse: { 1: 0, 2: 0, 3: 0 },
    unlockedCourses: [1],
    currentCourse: 1,
    mute: false,
    ageGroup: null,
    adsRemoved: false,
    starterPackBought: false,
    runs: 0,
  };
}

function asFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asAgeGroup(value: unknown): AgeGroup | null {
  // Saves written by the old Under 13 / 13+ gate are carried over to the 16+ checkbox.
  if (value === "under16" || value === "under13") return "under16";
  if (value === "16plus" || value === "13plus") return "16plus";
  return null;
}

function asCourseMap(value: unknown): Record<CourseId, number> {
  const fallback = { 1: 0, 2: 0, 3: 0 };
  if (!value || typeof value !== "object") return fallback;
  const record = value as Record<string, unknown>;
  return {
    1: clampLevel(asFiniteNumber(record["1"], 0)),
    2: clampLevel(asFiniteNumber(record["2"], 0)),
    3: clampLevel(asFiniteNumber(record["3"], 0)),
  };
}

function asUnlocked(value: unknown): CourseId[] {
  const unlocked = new Set<CourseId>([1]);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (isCourseId(item)) unlocked.add(item);
    }
  }
  return [...unlocked].sort((a, b) => a - b) as CourseId[];
}

export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const data = raw as Record<string, unknown>;
  const unlockedCourses = asUnlocked(data.unlockedCourses);
  const requested = isCourseId(data.currentCourse) ? data.currentCourse : 1;
  const currentCourse = unlockedCourses.includes(requested) ? requested : 1;
  return {
    version: 1,
    coins: Math.max(0, Math.floor(asFiniteNumber(data.coins, 0))),
    slingshot: clampLevel(asFiniteNumber(data.slingshot, 0)),
    income: clampLevel(asFiniteNumber(data.income, 0)),
    hyperBooster: clampLevel(asFiniteNumber(data.hyperBooster, 0)),
    rocketByCourse: asCourseMap(data.rocketByCourse),
    bestDistance: Math.max(0, asFiniteNumber(data.bestDistance, 0)),
    bestByCourse: asCourseMap(data.bestByCourse),
    unlockedCourses,
    currentCourse,
    mute: asBoolean(data.mute, false),
    ageGroup: asAgeGroup(data.ageGroup),
    adsRemoved: asBoolean(data.adsRemoved, false),
    starterPackBought: asBoolean(data.starterPackBought, false),
    runs: Math.max(0, Math.floor(asFiniteNumber(data.runs, 0))),
  };
}

export function loadSave(storage: Pick<Storage, "getItem">): SaveData {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return sanitizeSave(JSON.parse(raw) as unknown);
  } catch {
    return defaultSave();
  }
}

export function writeSave(storage: Pick<Storage, "setItem">, data: SaveData): void {
  storage.setItem(SAVE_KEY, JSON.stringify(sanitizeSave(data)));
}

export function cloneSave(data: SaveData): SaveData {
  return sanitizeSave(JSON.parse(JSON.stringify(data)) as unknown);
}
