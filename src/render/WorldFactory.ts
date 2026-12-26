import * as THREE from "three";
import { buildCourseHazards, type DebrisDef, type RingDef } from "../core/hazards";
import type { CourseDef, CourseId } from "../core/types";

export interface WorldVisual {
  root: THREE.Group;
  rings: { def: RingDef; mesh: THREE.Mesh; taken: boolean }[];
  debris: { def: DebrisDef; mesh: THREE.Group }[];
  gate: THREE.Group;
  leftBand: THREE.Mesh;
  rightBand: THREE.Mesh;
  rocketAnchor: THREE.Object3D;
  setPull(pull: number): void;
}

const SKY: Record<CourseId, { top: number; fog: number; ground: number; hemi: number; sun: number }> = {
  1: { top: 0x79c4ff, fog: 0xb9e0ff, ground: 0x6fbf63, hemi: 0xfff1c9, sun: 0xfff3c4 },
  2: { top: 0x2d5f9a, fog: 0x7ea4cc, ground: 0x8aa0b5, hemi: 0xd7e7ff, sun: 0xffe6b0 },
  3: { top: 0x050814, fog: 0x0b1224, ground: 0x1a2233, hemi: 0x6f86b8, sun: 0xb9d4ff },
};

export function applyCourseAtmosphere(scene: THREE.Scene, course: CourseDef): void {
  const sky = SKY[course.id];
  scene.background = new THREE.Color(sky.top);
  scene.fog = new THREE.Fog(sky.fog, course.fogNear, course.fogFar);
}

export function createWorld(course: CourseDef): WorldVisual {
  const root = new THREE.Group();
  const sky = SKY[course.id];

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(course.gateDistance + 180, 48),
    new THREE.MeshStandardMaterial({ color: sky.ground, roughness: 0.95, metalness: 0.02 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  if (course.id === 1) {
    addGrassPatches(root);
  }
  if (course.id >= 2) {
    addCloudSea(root, course.id);
  }
  if (course.id === 3) {
    addStars(root);
    addEarthLimb(root);
  } else {
    addClouds(root, course.id);
  }

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.8, 0.35, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b4654, roughness: 0.7, metalness: 0.2 }),
  );
  pad.position.y = 0.16;
  pad.receiveShadow = true;
  root.add(pad);

  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.12, 7.5),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.45, roughness: 0.35 }),
  );
  rail.position.set(0, 0.42, 1.6);
  rail.rotation.x = -0.42;
  root.add(rail);

  const leftPost = makePost(-1.7);
  const rightPost = makePost(1.7);
  root.add(leftPost, rightPost);

  const bandMat = new THREE.MeshStandardMaterial({ color: 0xff5d4a, roughness: 0.45 });
  const leftBand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8), bandMat);
  const rightBand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8), bandMat.clone());
  root.add(leftBand, rightBand);

  const rocketAnchor = new THREE.Object3D();
  rocketAnchor.position.set(0, 1.35, 0);
  root.add(rocketAnchor);

  const hazards = buildCourseHazards(course);
  const rings = hazards.rings.map((def) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(def.radius, 0.16, 10, 28),
      new THREE.MeshStandardMaterial({
        color: def.kind === "energy" ? 0x4de2ff : 0xffd166,
        emissive: def.kind === "energy" ? 0x1490b0 : 0xb8860b,
        emissiveIntensity: 0.7,
        metalness: 0.3,
        roughness: 0.25,
      }),
    );
    mesh.position.set(def.x, def.y, def.z);
    root.add(mesh);
    return { def, mesh, taken: false };
  });

  const debris = hazards.debris.map((def) => {
    const mesh = makeDebris(def);
    mesh.position.set(def.x, def.y, def.z);
    root.add(mesh);
    return { def, mesh };
  });

  const gate = makeGate();
  gate.position.set(0, 16, course.gateDistance);
  root.add(gate);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(course.id === 3 ? 3.2 : 5.5, 16, 12),
    new THREE.MeshBasicMaterial({ color: sky.sun }),
  );
  sun.position.set(40, 48, 30);
  root.add(sun);

  const setPull = (pull: number) => {
    const z = -pull * 2.4;
    const y = 1.35 - pull * 0.35;
    rocketAnchor.position.set(0, y, z);
    stretchBand(leftBand, new THREE.Vector3(-1.7, 3.15, -0.35), new THREE.Vector3(-0.42, y, z));
    stretchBand(rightBand, new THREE.Vector3(1.7, 3.15, -0.35), new THREE.Vector3(0.42, y, z));
  };
  setPull(0);

  return { root, rings, debris, gate, leftBand, rightBand, rocketAnchor, setPull };
}

function makePost(x: number): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 3.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.7 }),
  );
  post.position.set(x, 1.6, -0.35);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.4 }),
  );
  cap.position.set(x, 3.2, -0.35);
  g.add(post, cap);
  return g;
}

function stretchBand(band: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3): void {
  const mid = from.clone().add(to).multiplyScalar(0.5);
  const dir = to.clone().sub(from);
  const len = Math.max(0.2, dir.length());
  band.position.copy(mid);
  band.scale.set(1, len, 1);
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function makeGate(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(16, 1.35, 14, 56),
    new THREE.MeshStandardMaterial({
      color: 0x7af0ff,
      emissive: 0x3ad7ff,
      emissiveIntensity: 1.35,
      metalness: 0.35,
      roughness: 0.2,
    }),
  );
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(13.8, 0.28, 8, 48),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 36, 10),
    new THREE.MeshBasicMaterial({ color: 0xb8fbff, transparent: true, opacity: 0.72 }),
  );
  beacon.position.y = 18;
  g.add(ring, inner, beacon);
  return g;
}

function makeDebris(def: DebrisDef): THREE.Group {
  const g = new THREE.Group();
  if (def.kind === "satellite") {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.5, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xcfd8e3, metalness: 0.6, roughness: 0.3 }),
    );
    const panelL = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.06, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x2457a6, metalness: 0.4 }),
    );
    const panelR = panelL.clone();
    panelL.position.x = -1;
    panelR.position.x = 1;
    g.add(body, panelL, panelR);
  } else if (def.kind === "crate") {
    g.add(
      new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xc9843a, roughness: 0.8 }),
      ),
    );
  } else {
    g.add(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({ color: 0x8d99a6, metalness: 0.5, roughness: 0.4 }),
      ),
    );
  }
  return g;
}

function addGrassPatches(root: THREE.Group): void {
  const mat = new THREE.MeshStandardMaterial({ color: 0x4ea34a, roughness: 1 });
  for (let i = 0; i < 18; i += 1) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(3 + (i % 4), 10), mat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(((i * 17) % 50) - 25, 0.02, 12 + i * 9);
    root.add(patch);
  }
}

function addClouds(root: THREE.Group, courseId: CourseId): void {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    transparent: true,
    opacity: courseId === 1 ? 0.9 : 0.55,
  });
  for (let i = 0; i < 16; i += 1) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 3; j += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + j * 0.4, 10, 8), mat);
      puff.position.set(j * 2.1, (j % 2) * 0.4, 0);
      cloud.add(puff);
    }
    cloud.position.set(((i * 23) % 70) - 35, 16 + (i % 5) * 2, 30 + i * 18);
    root.add(cloud);
  }
}

function addCloudSea(root: THREE.Group, courseId: CourseId): void {
  const mat = new THREE.MeshStandardMaterial({
    color: courseId === 3 ? 0x8ea0c4 : 0xe8f1fa,
    transparent: true,
    opacity: 0.55,
    roughness: 1,
  });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(220, 32), mat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = courseId === 3 ? -18 : -6;
  root.add(sea);
}

function addStars(root: THREE.Group): void {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 500;
    positions[i * 3 + 1] = 20 + Math.random() * 180;
    positions[i * 3 + 2] = Math.random() * 900;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  root.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.7 })));
}

function addEarthLimb(root: THREE.Group): void {
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(80, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x2f6db3, roughness: 0.8 }),
  );
  earth.position.set(0, -92, 180);
  root.add(earth);
}

export function createLights(scene: THREE.Scene, courseId: CourseId): void {
  const sky = SKY[courseId];
  scene.add(new THREE.HemisphereLight(sky.hemi, sky.ground, courseId === 3 ? 0.55 : 0.95));
  const sun = new THREE.DirectionalLight(sky.sun, courseId === 3 ? 0.85 : 1.25);
  sun.position.set(18, 28, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 80;
  sun.shadow.camera.left = -20;
  sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20;
  sun.shadow.camera.bottom = -20;
  scene.add(sun);
}
