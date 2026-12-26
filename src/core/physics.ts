import { getCourse } from "./courses";
import {
  hyperBoosterDuration,
  hyperBoosterThrust,
  rocketFlightStats,
  slingshotLaunchSpeed,
} from "./upgrades";
import type { CourseId, FlightInput, FlightState } from "./types";

export const GROUND_Y = 0.62;
export const LAUNCH_PITCH = 0.58;
export const MAX_PITCH = 0.92;
export const MIN_PITCH = -0.88;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function length3(x: number, y: number, z: number): number {
  return Math.hypot(x, y, z);
}

export function createPadState(): FlightState {
  return {
    x: 0,
    y: 1.35,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    pitch: LAUNCH_PITCH,
    yaw: 0,
    roll: 0,
    speed: 0,
    stalled: false,
    alive: true,
    distance: 0,
    maxAltitude: 1.35,
    boostTime: 0,
    boostReady: true,
    elapsed: 0,
  };
}

export function createLaunchState(
  pull: number,
  slingshotLevel: number,
  rocketLevel: number,
): FlightState {
  const stats = rocketFlightStats(rocketLevel);
  const speed = slingshotLaunchSpeed(slingshotLevel, pull) * stats.launchBonus;
  const pitch = LAUNCH_PITCH;
  return {
    x: 0,
    y: 1.45,
    z: 0.4,
    vx: 0,
    vy: Math.sin(pitch) * speed,
    vz: Math.cos(pitch) * speed,
    pitch,
    yaw: 0,
    roll: 0,
    speed,
    stalled: false,
    alive: true,
    distance: 0,
    maxAltitude: 1.45,
    boostTime: 0,
    boostReady: true,
    elapsed: 0,
  };
}

export function isStalled(pitch: number, speed: number, rocketLevel: number): boolean {
  const stats = rocketFlightStats(rocketLevel);
  return pitch > stats.stallPitch && speed < stats.stallSpeed;
}

export function applyHyperBoost(state: FlightState, hyperLevel: number): FlightState {
  if (!state.alive || !state.boostReady || hyperLevel <= 0) return state;
  return {
    ...state,
    boostReady: false,
    boostTime: hyperBoosterDuration(hyperLevel),
    speed: state.speed + 3.5,
  };
}

export function stepFlight(
  state: FlightState,
  input: FlightInput,
  dt: number,
  rocketLevel: number,
  courseId: CourseId,
  hyperLevel = 0,
): FlightState {
  if (!state.alive) return { ...state };
  const step = clamp(dt, 0, 0.05);
  const stats = rocketFlightStats(rocketLevel);
  const gravity = getCourse(courseId).gravity;

  let pitch = clamp(state.pitch + input.pitch * stats.control * step, MIN_PITCH, MAX_PITCH);
  const yaw = state.yaw + input.bank * stats.control * 0.9 * step;
  const targetRoll = clamp(-input.bank * 0.72, -0.85, 0.85);
  const roll = state.roll + (targetRoll - state.roll) * Math.min(1, 7.5 * step);

  let boostTime = Math.max(0, state.boostTime - step);
  let boostReady = state.boostReady;
  let speed = state.speed;
  if (input.boost && boostReady && hyperLevel > 0) {
    boostTime = hyperBoosterDuration(hyperLevel);
    boostReady = false;
    speed += 3.2;
  }

  const stalled = isStalled(pitch, speed, rocketLevel);
  const thrust = stats.thrust + (boostTime > 0 ? hyperBoosterThrust(hyperLevel) : 0);
  const drag = stats.drag * speed * speed;

  if (stalled) {
    speed += (-8.2 - drag * 0.2) * step;
    pitch += (0.18 - pitch) * 1.6 * step;
  } else {
    const dive = Math.max(0, -pitch) * 7.2;
    const climb = Math.max(0, pitch) * 4.4;
    speed += (thrust + dive - climb - drag - 0.35) * step;
  }
  speed = clamp(speed, 0.45, 64);

  const fx = Math.sin(yaw) * Math.cos(pitch);
  const fy = Math.sin(pitch);
  const fz = Math.cos(yaw) * Math.cos(pitch);
  const align = stalled ? 1.4 : 4.2 + stats.control;

  let vx = state.vx + (fx * speed - state.vx) * Math.min(1, align * step);
  let vy = state.vy + (fy * speed - state.vy) * Math.min(1, align * step);
  let vz = state.vz + (fz * speed - state.vz) * Math.min(1, align * step);

  vy -= gravity * step;
  vy += stats.lift * speed * (stalled ? 0.12 : 1) * step;

  const x = state.x + vx * step;
  let y = state.y + vy * step;
  const z = state.z + vz * step;
  speed = Math.max(speed * 0.35 + length3(vx, vy, vz) * 0.65, 0.45);

  const elapsed = state.elapsed + step;
  const distance = Math.max(state.distance, Math.hypot(x, z));
  const maxAltitude = Math.max(state.maxAltitude, y);

  let alive = true;
  if (elapsed > 0.32 && y <= GROUND_Y) {
    y = GROUND_Y;
    alive = false;
    vy = 0;
  }

  return {
    x,
    y,
    z,
    vx,
    vy,
    vz,
    pitch,
    yaw,
    roll,
    speed,
    stalled,
    alive,
    distance,
    maxAltitude,
    boostTime,
    boostReady,
    elapsed,
  };
}

export interface SimResult {
  state: FlightState;
  distance: number;
  maxAltitude: number;
  time: number;
  stalledEver: boolean;
  peakSpeed: number;
}

export function simulateFlight(options: {
  pull?: number;
  slingshotLevel?: number;
  rocketLevel?: number;
  courseId?: CourseId;
  hyperLevel?: number;
  inputAt?: (time: number, state: FlightState) => FlightInput;
  maxTime?: number;
  dt?: number;
}): SimResult {
  const pull = options.pull ?? 1;
  const slingshotLevel = options.slingshotLevel ?? 0;
  const rocketLevel = options.rocketLevel ?? 0;
  const courseId = options.courseId ?? 1;
  const hyperLevel = options.hyperLevel ?? 0;
  const dt = options.dt ?? 1 / 60;
  const maxTime = options.maxTime ?? 18;
  const inputAt =
    options.inputAt ??
    (() => ({
      pitch: 0,
      bank: 0,
      boost: false,
    }));

  let state = createLaunchState(pull, slingshotLevel, rocketLevel);
  let stalledEver = false;
  let peakSpeed = state.speed;
  let time = 0;

  while (state.alive && time < maxTime) {
    const input = inputAt(time, state);
    state = stepFlight(state, input, dt, rocketLevel, courseId, hyperLevel);
    stalledEver = stalledEver || state.stalled;
    peakSpeed = Math.max(peakSpeed, state.speed);
    time += dt;
  }

  return {
    state,
    distance: state.distance,
    maxAltitude: state.maxAltitude,
    time,
    stalledEver,
    peakSpeed,
  };
}

export function passedFinishGate(
  previousZ: number,
  nextZ: number,
  x: number,
  y: number,
  gateDistance: number,
  gateY = 16,
  gateRadius = 16,
): boolean {
  if (!(previousZ < gateDistance && nextZ >= gateDistance)) return false;
  const dy = y - gateY;
  return Math.hypot(x, dy) <= gateRadius;
}
