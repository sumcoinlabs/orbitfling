import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.orbitfling.game",
  appName: "OrbitFling",
  webDir: "dist",
  backgroundColor: "#071422",
  ios: {
    contentInset: "never",
    preferredContentMode: "mobile",
    scrollEnabled: false,
    backgroundColor: "#071422",
  },
  android: {
    backgroundColor: "#071422",
    allowMixedContent: false,
  },
  plugins: {
    SystemBars: {
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
    },
  },
};

export default config;
