# OrbitFling

OrbitFling is an all-ages 3D slingshot rocket evolution game. Drag the launch rail back, release to fly a behind-the-rocket chase camera, collect rings, dodge debris, and evolve a bare tin capsule piece by piece.

## Play

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

Unit tests:

```bash
npm test
```

## Loop

- Start each course as a bare tin capsule that only hops a few meters.
- **Rocket** upgrades attach Left Fin, Right Fin, Nose Cone, then Main Thruster.
- **Slingshot** launch power carries across courses.
- **Income** raises coins earned per meter.
- Clear the orbital finish gate to unlock the next rocket family.
- Hyper-Booster, 2x Coins, and the Shop use clearly labeled **test** ads and simulated purchases.

## Mobile wrappers

Capacitor is configured for iOS and Android. See [MOBILE_BUILD.md](./MOBILE_BUILD.md). This repository does not compile or ship `.apk`, `.aab`, or `.ipa` binaries.
