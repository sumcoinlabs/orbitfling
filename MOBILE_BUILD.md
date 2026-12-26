# OrbitFling mobile load (iOS + Android)

This project is a Vite web game wrapped with Capacitor. Use these steps to open the native shells and load the game. Do **not** expect prebuilt `.apk`, `.aab`, or `.ipa` files in this repo.

## Prerequisites

- Node.js 22+
- For iOS: a Mac with Xcode 16+ and CocoaPods or Swift Package Manager support
- For Android: Android Studio and a device or emulator

## One-time setup

```bash
npm install
npm run build
npx cap add ios
npx cap add android
```

`capacitor.config.ts` already sets:

- `appName`: `OrbitFling`
- `appId`: `com.orbitfling.game`
- `webDir`: `dist`

If the `ios/` or `android/` folders are already present, skip `cap add` and go straight to sync.

## Sync the web build into the native projects

```bash
npm run cap:sync
```

That runs `npm run build` and `cap sync`, copying `dist/` into the iOS and Android WebViews.

## Load on iOS (Xcode)

1. On a Mac, run `npx cap open ios` (or `npm run cap:ios`).
2. In Xcode, select the **App** target and your signing team.
3. Choose a simulator or a plugged-in iPhone.
4. Press Run. The OrbitFling WebView loads the synced `dist` build.
5. After later web changes, run `npm run cap:sync` and Run again.

## Load on Android (Android Studio)

1. Run `npx cap open android` (or `npm run cap:android`).
2. Let Gradle sync finish.
3. Choose a device or emulator and press Run.
4. After later web changes, run `npm run cap:sync` and Run again.

## Notes

- The game is playable in mobile browsers as well: touch slingshot, safe-area insets, and `viewport-fit=cover` are already enabled.
- Shop prices and rewarded ads are labeled **TEST** and do not charge real money.
- Building a store binary is a local Xcode / Android Studio step and is intentionally not part of this repository.
