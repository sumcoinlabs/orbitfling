import * as THREE from "three";
import type { FlightState } from "../core/types";

export class ChaseCamera {
  readonly camera: THREE.PerspectiveCamera;
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(62, aspect, 0.1, 1200);
    this.camera.position.set(0, 5.2, -13);
    this.resize(aspect);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.85 ? 74 : 62;
    this.camera.updateProjectionMatrix();
  }

  snapToPad(): void {
    this.camera.position.set(0, 5.4, -13.4);
    this.camera.lookAt(0, 8.2, 48);
  }

  updatePad(dt: number, rocket: THREE.Object3D): void {
    const portrait = this.camera.aspect < 0.85;
    this.desired.set(
      rocket.position.x,
      rocket.position.y + (portrait ? 3.6 : 3.3),
      rocket.position.z - (portrait ? 13.6 : 11.4),
    );
    this.look.set(0, portrait ? 8.5 : 9.5, 48);
    const k = 1 - Math.exp(-3.4 * dt);
    this.camera.position.lerp(this.desired, k);
    this.camera.lookAt(this.look);
  }

  updateFlight(dt: number, rocket: THREE.Object3D, state: FlightState): void {
    const back = this.camera.aspect < 0.85 ? 10.4 : 9.2;
    const height = 3.1;
    this.desired.set(
      rocket.position.x - Math.sin(state.yaw) * back,
      Math.max(2.6, rocket.position.y + height),
      rocket.position.z - Math.cos(state.yaw) * back,
    );
    this.look.set(
      rocket.position.x + Math.sin(state.yaw) * 12,
      rocket.position.y + 1.4 + Math.sin(state.pitch) * 4,
      rocket.position.z + Math.cos(state.yaw) * 14,
    );
    const k = 1 - Math.exp(-5.2 * dt);
    this.camera.position.lerp(this.desired, k);
    this.camera.position.y = Math.max(this.camera.position.y, 2.2);
    this.camera.lookAt(this.look);
  }
}
