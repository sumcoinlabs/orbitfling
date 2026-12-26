import * as THREE from "three";
import { evolutionFromRocketLevel } from "../core/evolution";
import type { CourseId } from "../core/types";

export interface RocketVisual {
  group: THREE.Group;
  engineGlow: THREE.Mesh | null;
  flame: THREE.Mesh | null;
}

interface Palette {
  body: number;
  belly: number;
  fin: number;
  nose: number;
  engine: number;
  glow: number;
  metal: number;
}

const PALETTES: Record<CourseId, Palette> = {
  1: {
    body: 0x7ec8a3,
    belly: 0xd9f3e6,
    fin: 0xff7a45,
    nose: 0xf4efe4,
    engine: 0x5b6770,
    glow: 0xffc857,
    metal: 0x9aa7b2,
  },
  2: {
    body: 0xc5ced6,
    belly: 0xeef3f7,
    fin: 0xd7263d,
    nose: 0xf2f5f8,
    engine: 0x4d5963,
    glow: 0xff9f1c,
    metal: 0xb8c2cc,
  },
  3: {
    body: 0x243044,
    belly: 0x3d5270,
    fin: 0x3ee0ff,
    nose: 0x9af0ff,
    engine: 0x1b2433,
    glow: 0xff4fd8,
    metal: 0x6d7c93,
  },
};

function mat(color: number, extras: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.28,
    ...extras,
  });
}

export function createRocketVisual(courseId: CourseId, rocketLevel: number): RocketVisual {
  const palette = PALETTES[courseId];
  const evo = evolutionFromRocketLevel(rocketLevel);
  const group = new THREE.Group();
  group.name = "rocket";

  const tin = !evo.fullyAssembled && rocketLevel === 0;
  const bodyColor = tin ? 0xb7c0c7 : palette.body;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.48, 2.15, 18),
    mat(bodyColor, { metalness: tin ? 0.72 : 0.35, roughness: tin ? 0.28 : 0.4 }),
  );
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const belly = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.34, 1.5, 16),
    mat(tin ? 0xd5dde3 : palette.belly, { metalness: 0.2 }),
  );
  belly.rotation.x = Math.PI / 2;
  belly.position.y = -0.08;
  group.add(belly);

  const rearCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(tin ? 0x8e99a3 : palette.metal, { metalness: 0.6 }),
  );
  rearCap.rotation.x = Math.PI / 2;
  rearCap.position.z = -1.05;
  group.add(rearCap);

  if (!evo.noseCone) {
    const blunt = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 16, 12),
      mat(tin ? 0xaeb8c0 : palette.metal, { metalness: 0.55 }),
    );
    blunt.scale.set(1, 1, 0.72);
    blunt.position.z = 1.05;
    group.add(blunt);
  } else {
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.43, 1.05, 18), mat(palette.nose, { metalness: 0.4 }));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 1.55;
    group.add(nose);
  }

  if (courseId === 1 && rocketLevel > 0) {
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.435, 0.435, 0.38, 18),
      mat(0xf7f1e3, { roughness: 0.7, metalness: 0.05 }),
    );
    label.rotation.x = Math.PI / 2;
    label.position.z = 0.15;
    group.add(label);
  }

  if (courseId === 3) {
    for (const z of [-0.35, 0.25, 0.8]) {
      const window = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 10, 8),
        mat(0x7df9ff, { emissive: 0x1ec8ff, emissiveIntensity: 0.8, metalness: 0.1 }),
      );
      window.position.set(0.4, 0.08, z);
      group.add(window);
    }
  }

  if (evo.leftFin) group.add(makeFin(-1, palette.fin));
  if (evo.rightFin) group.add(makeFin(1, palette.fin));

  let engineGlow: THREE.Mesh | null = null;
  let flame: THREE.Mesh | null = null;
  if (evo.engine) {
    const bell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.38, 0.48, 16),
      mat(palette.engine, { metalness: 0.7, roughness: 0.3 }),
    );
    bell.rotation.x = Math.PI / 2;
    bell.position.z = -1.32;
    group.add(bell);

    engineGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 16),
      new THREE.MeshBasicMaterial({ color: palette.glow }),
    );
    engineGlow.position.z = -1.56;
    group.add(engineGlow);

    flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.9, 12),
      new THREE.MeshBasicMaterial({
        color: palette.glow,
        transparent: true,
        opacity: 0.85,
      }),
    );
    flame.rotation.x = -Math.PI / 2;
    flame.position.z = -1.95;
    group.add(flame);
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return { group, engineGlow, flame };
}

function makeFin(side: number, color: number): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.08, 0.72);
  shape.lineTo(0.62, 0.18);
  shape.lineTo(0.5, -0.08);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
  const fin = new THREE.Mesh(geo, mat(color, { metalness: 0.25 }));
  fin.position.set(side * 0.4, -0.05, -0.72);
  fin.rotation.y = side > 0 ? 0 : Math.PI;
  fin.rotation.z = side * 0.15;
  return fin;
}
