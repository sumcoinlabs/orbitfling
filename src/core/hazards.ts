import type { CourseDef } from "./types";

export interface RingDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: "coin" | "energy";
  value: number;
}

export interface DebrisDef {
  x: number;
  y: number;
  z: number;
  radius: number;
  spin: number;
  kind: "crate" | "scrap" | "satellite";
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildCourseHazards(course: CourseDef): { rings: RingDef[]; debris: DebrisDef[] } {
  const rand = mulberry32(course.id * 997 + 42);
  const rings: RingDef[] = [];
  const debris: DebrisDef[] = [];
  const start = 28;
  const end = course.gateDistance - 22;
  const span = Math.max(40, end - start);

  for (let i = 0; i < course.ringCount; i += 1) {
    const t = (i + 1) / (course.ringCount + 1);
    const z = start + span * t;
    const lane = Math.sin(i * 1.7 + course.id) * (3.2 + course.id);
    rings.push({
      x: lane,
      y: 6.5 + Math.sin(i * 0.9) * 2.4 + course.id * 0.6,
      z,
      radius: 2.35,
      kind: i % 3 === 0 ? "energy" : "coin",
      value: i % 3 === 0 ? 0 : 6 + course.id * 2,
    });
  }

  for (let i = 0; i < course.debrisCount; i += 1) {
    const z = start + 10 + rand() * (span - 8);
    debris.push({
      x: (rand() - 0.5) * (16 + course.id * 3),
      y: 4.2 + rand() * (8 + course.id * 1.5),
      z,
      radius: 1.15 + rand() * 0.7,
      spin: 0.4 + rand() * 1.4,
      kind: course.id === 3 ? "satellite" : rand() > 0.5 ? "crate" : "scrap",
    });
  }

  return { rings, debris };
}
