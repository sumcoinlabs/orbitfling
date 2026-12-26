import type { CourseDef, CourseId } from "./types";

export const COURSES: Record<CourseId, CourseDef> = {
  1: {
    id: 1,
    family: "Backyard Bottle Rocket",
    skyName: "Sunny Launchpad Sky",
    gateDistance: 210,
    gravity: 12.4,
    ringCount: 9,
    debrisCount: 7,
    fogNear: 80,
    fogFar: 460,
  },
  2: {
    id: 2,
    family: "Retro Silver Rocket",
    skyName: "Stratosphere",
    gateDistance: 460,
    gravity: 10.6,
    ringCount: 14,
    debrisCount: 12,
    fogNear: 90,
    fogFar: 720,
  },
  3: {
    id: 3,
    family: "Sci-Fi Star Cruiser",
    skyName: "Deep Orbit",
    gateDistance: 820,
    gravity: 8.2,
    ringCount: 18,
    debrisCount: 16,
    fogNear: 120,
    fogFar: 1100,
  },
};

export const COURSE_IDS: CourseId[] = [1, 2, 3];

export function getCourse(id: CourseId): CourseDef {
  return COURSES[id];
}

export function isCourseId(value: unknown): value is CourseId {
  return value === 1 || value === 2 || value === 3;
}

export function nextCourseId(id: CourseId): CourseId | null {
  if (id === 1) return 2;
  if (id === 2) return 3;
  return null;
}
