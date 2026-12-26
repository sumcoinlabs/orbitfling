import * as THREE from "three";
import { AudioEngine } from "../audio/AudioEngine";
import { getCourse, nextCourseId } from "../core/courses";
import { evolutionFromRocketLevel } from "../core/evolution";
import {
  applyHyperBoost,
  createLaunchState,
  createPadState,
  passedFinishGate,
  stepFlight,
} from "../core/physics";
import { cloneSave, loadSave, writeSave } from "../core/save";
import type { ShopItem } from "../core/shop";
import type {
  AgeGroup,
  CourseId,
  FlightState,
  GamePhase,
  RunResult,
  SaveData,
  UpgradeKind,
} from "../core/types";
import { canAfford, coinsForRun, upgradeCost } from "../core/upgrades";
import { Controls } from "../input/Controls";
import { ChaseCamera } from "../render/ChaseCamera";
import { createRocketVisual, type RocketVisual } from "../render/RocketFactory";
import { applyCourseAtmosphere, createLights, createWorld, type WorldVisual } from "../render/WorldFactory";
import { UI } from "../ui/UI";

export interface GameSnapshot {
  phase: GamePhase;
  coins: number;
  rocketLevel: number;
  parts: number;
  distance: number;
  speed: number;
  course: CourseId;
  lastRunDistance: number;
  pull: number;
}

declare global {
  interface Window {
    __ORBITFLING__?: {
      snapshot: () => GameSnapshot;
    };
  }
}

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly chase: ChaseCamera;
  private readonly audio = new AudioEngine();
  private readonly controls: Controls;
  private readonly ui: UI;
  private save: SaveData;
  private phase: GamePhase = "age";
  private world: WorldVisual | null = null;
  private rocket: RocketVisual | null = null;
  private flight: FlightState = createPadState();
  private lastTime = 0;
  private ringsCollected = 0;
  private ringCoins = 0;
  private clearedGate = false;
  private crashed = false;
  private lastResult: RunResult | null = null;
  private doubled = false;
  private shopOpen = false;
  private adBusy = false;
  private stretchTick = 0;

  constructor(
    canvas: HTMLCanvasElement,
    uiRoot: HTMLElement,
  ) {
    this.save = loadSave(localStorage);
    this.audio.setMuted(this.save.mute);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.chase = new ChaseCamera(1);
    this.controls = new Controls(canvas);
    this.ui = new UI(uiRoot, {
      onAge: (age) => this.chooseAge(age),
      onUpgrade: (kind) => this.buyUpgrade(kind),
      onHyper: () => this.watchHyperAd(),
      onBoost: () => this.triggerBoost(),
      onMute: () => this.toggleMute(),
      onShopToggle: () => this.toggleShop(),
      onShopBuy: (id) => this.buyShop(id),
      onCourse: (id) => this.selectCourse(id),
      onResultsClose: () => this.closeResults(),
      onDoubleCoins: () => this.watchDoubleAd(),
    });
    this.ui.setMuted(this.save.mute);
    this.ui.refreshShop(this.save);
    this.rebuildCourse();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.__ORBITFLING__ = { snapshot: () => this.snapshot() };
    if (this.save.ageGroup) {
      this.phase = "pad";
      this.ui.setAgeVisible(false);
    } else {
      this.ui.setAgeVisible(true);
    }
  }

  start(): void {
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.renderer.render(this.scene, this.chase.camera);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private snapshot(): GameSnapshot {
    return {
      phase: this.phase,
      coins: this.save.coins,
      rocketLevel: this.save.rocketByCourse[this.save.currentCourse],
      parts: evolutionFromRocketLevel(this.save.rocketByCourse[this.save.currentCourse]).attachedCount,
      distance: this.flight.distance,
      speed: this.flight.speed,
      course: this.save.currentCourse,
      lastRunDistance: this.lastResult?.distance ?? 0,
      pull: this.controls.pull,
    };
  }

  private persist(): void {
    writeSave(localStorage, this.save);
  }

  private chooseAge(age: AgeGroup): void {
    this.audio.unlock();
    this.audio.click();
    this.save.ageGroup = age;
    this.persist();
    this.phase = "pad";
    this.controls.setPhase("pad");
    this.ui.setAgeVisible(false);
    this.ui.refreshShop(this.save);
  }

  private toggleMute(): void {
    this.audio.unlock();
    this.save.mute = !this.save.mute;
    this.audio.setMuted(this.save.mute);
    this.ui.setMuted(this.save.mute);
    this.audio.click();
    this.persist();
  }

  private toggleShop(): void {
    this.audio.unlock();
    this.audio.click();
    this.shopOpen = !this.shopOpen;
    this.ui.setShopOpen(this.shopOpen);
    this.ui.refreshShop(this.save);
  }

  private selectCourse(id: CourseId): void {
    if (this.phase === "flight" || !this.save.unlockedCourses.includes(id)) return;
    this.audio.click();
    this.save.currentCourse = id;
    this.persist();
    this.rebuildCourse();
  }

  private buyUpgrade(kind: UpgradeKind): void {
    if (this.phase === "flight" || this.phase === "age") return;
    this.audio.unlock();
    const level =
      kind === "rocket" ? this.save.rocketByCourse[this.save.currentCourse] : this.save[kind];
    const cost = upgradeCost(kind, level);
    if (!canAfford(this.save.coins, cost)) {
      this.audio.deny();
      return;
    }
    this.save.coins -= cost;
    if (kind === "rocket") {
      this.save.rocketByCourse[this.save.currentCourse] = level + 1;
      this.attachRocket();
    } else {
      this.save[kind] = level + 1;
    }
    this.audio.upgrade();
    this.persist();
  }

  private buyShop(id: ShopItem["id"]): void {
    this.audio.unlock();
    if (id === "removeAds") {
      this.save.adsRemoved = true;
    } else if (id === "starter") {
      if (this.save.starterPackBought) return;
      this.save.starterPackBought = true;
      this.save.coins += 800;
      this.save.slingshot += 2;
      this.save.income += 1;
    } else if (id === "pouch") {
      this.save.coins += 500;
    } else if (id === "chest") {
      this.save.coins += 2000;
    } else if (id === "vault") {
      this.save.coins += 6000;
    }
    this.audio.upgrade();
    this.persist();
    this.ui.refreshShop(this.save);
  }

  private watchHyperAd(): void {
    if (this.adBusy || this.phase === "flight") return;
    this.playTestAd("Hyper-Booster unlock", () => {
      this.save.hyperBooster = Math.min(5, this.save.hyperBooster + 1);
      this.persist();
    });
  }

  private watchDoubleAd(): void {
    if (this.adBusy || !this.lastResult || this.doubled) return;
    this.playTestAd("2x Coins", () => {
      this.save.coins += this.lastResult!.coins;
      this.doubled = true;
      this.persist();
      this.ui.showResults(
        { ...this.lastResult!, coins: this.lastResult!.coins * 2 },
        true,
      );
    });
  }

  private playTestAd(label: string, onReward: () => void): void {
    this.adBusy = true;
    this.audio.unlock();
    this.ui.showAd(label);
    let left = 3;
    const timer = window.setInterval(() => {
      left -= 1;
      if (left <= 0) {
        window.clearInterval(timer);
        this.ui.hideAd();
        this.adBusy = false;
        onReward();
        this.audio.upgrade();
      } else {
        this.ui.setAdCount(String(left));
      }
    }, 700);
  }

  private triggerBoost(): void {
    if (this.phase !== "flight") return;
    const next = applyHyperBoost(this.flight, this.save.hyperBooster);
    if (next !== this.flight) {
      this.flight = next;
      this.audio.boost();
    }
  }

  private closeResults(): void {
    this.ui.hideResults();
    this.phase = "pad";
    this.flight = createPadState();
    this.controls.setPhase("pad");
    this.world?.setPull(0);
    if (this.rocket && this.world) {
      this.world.root.add(this.rocket.group);
    }
    this.chase.snapToPad();
  }

  private rebuildCourse(): void {
    const course = getCourse(this.save.currentCourse);
    while (this.scene.children.length) {
      this.scene.remove(this.scene.children[0]);
    }
    applyCourseAtmosphere(this.scene, course);
    createLights(this.scene, course.id);
    this.world = createWorld(course);
    this.scene.add(this.world.root);
    this.attachRocket();
    this.flight = createPadState();
    this.phase = this.save.ageGroup ? "pad" : "age";
    this.controls.setPhase(this.phase);
    this.chase.snapToPad();
    this.ringsCollected = 0;
    this.ringCoins = 0;
    this.clearedGate = false;
    this.crashed = false;
  }

  private attachRocket(): void {
    if (!this.world) return;
    if (this.rocket) {
      this.world.root.remove(this.rocket.group);
    }
    this.rocket = createRocketVisual(
      this.save.currentCourse,
      this.save.rocketByCourse[this.save.currentCourse],
    );
    this.world.root.add(this.rocket.group);
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.chase.resize(width / Math.max(1, height));
  }

  private update(dt: number): void {
    if (this.phase === "age" || this.adBusy) {
      this.syncVisuals(dt);
      this.paintHud();
      return;
    }

    if (this.phase === "pad" || this.phase === "aim") {
      this.updatePad(dt);
    } else if (this.phase === "flight") {
      this.updateFlight(dt);
    }

    this.syncVisuals(dt);
    this.paintHud();
  }

  private updatePad(dt: number): void {
    if (this.controls.aiming || this.controls.pull > 0) {
      this.phase = "aim";
      this.controls.setPhase("aim");
      this.world?.setPull(this.controls.pull);
      this.stretchTick += dt;
      if (this.stretchTick > 0.12 && this.controls.pull > 0.05) {
        this.audio.unlock();
        this.audio.startBeds();
        this.audio.stretch(this.controls.pull);
        this.stretchTick = 0;
      }
    }
    if (this.controls.consumeLaunch()) {
      this.launch(this.controls.pull);
    } else if (!this.controls.aiming && this.phase === "aim") {
      this.controls.pull = 0;
      this.phase = "pad";
      this.controls.setPhase("pad");
      this.world?.setPull(0);
    }
  }

  private launch(pull: number): void {
    this.audio.unlock();
    this.audio.startBeds();
    this.audio.launch();
    const rocketLevel = this.save.rocketByCourse[this.save.currentCourse];
    this.flight = createLaunchState(Math.max(pull, 0.12), this.save.slingshot, rocketLevel);
    this.world?.setPull(0);
    this.phase = "flight";
    this.controls.setPhase("flight");
    this.controls.pull = 0;
    this.ringsCollected = 0;
    this.ringCoins = 0;
    this.clearedGate = false;
    this.crashed = false;
    this.world?.rings.forEach((ring) => {
      ring.taken = false;
      ring.mesh.visible = true;
    });
  }

  private updateFlight(dt: number): void {
    this.controls.decayFlightStick(dt);
    const input = this.controls.flightInput();
    if (input.boost) this.triggerBoost();
    const rocketLevel = this.save.rocketByCourse[this.save.currentCourse];
    const prevZ = this.flight.z;
    this.flight = stepFlight(
      this.flight,
      input,
      dt,
      rocketLevel,
      this.save.currentCourse,
      this.save.hyperBooster,
    );

    const course = getCourse(this.save.currentCourse);
    if (
      !this.clearedGate &&
      passedFinishGate(prevZ, this.flight.z, this.flight.x, this.flight.y, course.gateDistance)
    ) {
      this.clearedGate = true;
      this.audio.gate();
    }

    this.collectRings();
    this.hitDebris();

    if (!this.flight.alive || this.crashed) {
      this.finishRun();
    }
  }

  private collectRings(): void {
    if (!this.world) return;
    for (const ring of this.world.rings) {
      if (ring.taken) continue;
      const dx = this.flight.x - ring.def.x;
      const dy = this.flight.y - ring.def.y;
      const dz = this.flight.z - ring.def.z;
      if (Math.hypot(dx, dy, dz) < ring.def.radius + 0.7) {
        ring.taken = true;
        ring.mesh.visible = false;
        this.ringsCollected += 1;
        if (ring.def.kind === "coin") this.ringCoins += ring.def.value;
        if (ring.def.kind === "energy") this.flight.speed += 2.4;
        this.audio.ring(ring.def.kind);
      }
    }
  }

  private hitDebris(): void {
    if (!this.world || this.crashed) return;
    for (const item of this.world.debris) {
      const dx = this.flight.x - item.def.x;
      const dy = this.flight.y - item.def.y;
      const dz = this.flight.z - item.def.z;
      if (Math.hypot(dx, dy, dz) < item.def.radius + 0.65) {
        this.crashed = true;
        this.flight.alive = false;
        this.audio.bump();
        return;
      }
    }
  }

  private finishRun(): void {
    const distance = this.flight.distance;
    const coins = coinsForRun(distance, this.save.income, this.ringCoins, this.clearedGate);
    this.save.coins += coins;
    this.save.runs += 1;
    this.save.bestDistance = Math.max(this.save.bestDistance, distance);
    this.save.bestByCourse[this.save.currentCourse] = Math.max(
      this.save.bestByCourse[this.save.currentCourse],
      distance,
    );
    if (this.clearedGate) {
      const next = nextCourseId(this.save.currentCourse);
      if (next && !this.save.unlockedCourses.includes(next)) {
        this.save.unlockedCourses = [...this.save.unlockedCourses, next];
      }
    }
    this.persist();
    this.lastResult = {
      distance,
      coins,
      rings: this.ringsCollected,
      clearedGate: this.clearedGate,
      crashed: this.crashed,
      courseId: this.save.currentCourse,
    };
    this.doubled = false;
    this.phase = "results";
    this.controls.setPhase("results");
    this.audio.land();
    this.audio.setFlightBeds(0, false, false);
    this.ui.showResults(this.lastResult, false);

    if (this.clearedGate) {
      const next = nextCourseId(this.lastResult.courseId);
      if (next) {
        this.save.currentCourse = next;
        this.persist();
        this.rebuildCourse();
        this.phase = "results";
        this.ui.showResults(this.lastResult, false);
      }
    }
  }

  private syncVisuals(dt: number): void {
    if (!this.rocket || !this.world) return;
    if (this.phase === "flight" || this.phase === "results") {
      this.rocket.group.position.set(this.flight.x, this.flight.y, this.flight.z);
      this.rocket.group.rotation.order = "YXZ";
      this.rocket.group.rotation.set(-this.flight.pitch, this.flight.yaw, this.flight.roll);
    } else {
      this.rocket.group.position.copy(this.world.rocketAnchor.position);
      this.rocket.group.rotation.set(-0.42, 0, 0);
    }

    if (this.rocket.flame) {
      const thrusting = this.phase === "flight" && evolutionFromRocketLevel(this.save.rocketByCourse[this.save.currentCourse]).engine;
      this.rocket.flame.visible = thrusting;
      const pulse = 0.85 + Math.sin(performance.now() / 70) * 0.15;
      this.rocket.flame.scale.set(pulse, pulse, 0.8 + this.flight.speed * 0.03);
    }

    for (const item of this.world.debris) {
      item.mesh.rotation.y += item.def.spin * dt;
      item.mesh.rotation.x += item.def.spin * 0.4 * dt;
    }
    this.world.gate.rotation.z += dt * 0.35;
    for (const ring of this.world.rings) {
      ring.mesh.rotation.z += dt * 0.8;
    }

    if (this.phase === "flight" || this.phase === "results") {
      this.chase.updateFlight(dt, this.rocket.group, this.flight);
    } else {
      this.chase.updatePad(dt, this.world.rocketAnchor);
    }

    const engineOn =
      this.phase === "flight" &&
      evolutionFromRocketLevel(this.save.rocketByCourse[this.save.currentCourse]).engine;
    this.audio.setFlightBeds(this.flight.speed, engineOn || this.flight.boostTime > 0, this.phase === "flight");
  }

  private paintHud(): void {
    const distance = this.phase === "flight" || this.phase === "results" ? this.flight.distance : 0;
    const speed = this.phase === "flight" ? this.flight.speed : 0;
    this.ui.updateHud(cloneSave(this.save), this.phase, distance, speed, this.controls.pull);
  }
}
