// Load environment variables with proper priority (system > .env)
import "./scripts/load-env.js";
import type { ExpoConfig } from "expo/config";

// Bundle ID format: space.manus.<project_name_dots>.<timestamp>
// e.g., "my-app" created at 2024-01-15 10:30:45 -> "space.manus.my.app.t20240115103045"
// Bundle ID can only contain letters, numbers, and dots
// Android requires each dot-separated segment to start with a letter
const rawBundleId = "com.fytnova.app";
const bundleId =
  rawBundleId
    .replace(/[-_]/g, ".") // Replace hyphens/underscores with dots
    .replace(/[^a-zA-Z0-9.]/g, "") // Remove invalid chars
    .replace(/\.+/g, ".") // Collapse consecutive dots
    .replace(/^\.+|\.+$/g, "") // Trim leading/trailing dots
    .toLowerCase()
    .split(".")
    .map((segment) => {
      // Android requires each segment to start with a letter
      // Prefix with 'x' if segment starts with a digit
      return /^[a-zA-Z]/.test(segment) ? segment : "x" + segment;
    })
    .join(".") || "space.manus.app";
// Manus OAuth only accepts http, https or manus* callback schemes. Register
// the project's original Manus scheme alongside the branded app links.
const appScheme = "fytnova";
const oauthScheme = "manus20260312102054";

// APP_VARIANT=development builds the dev client as a separate app
// ("FytNova Dev", com.fytnova.app.dev) so it installs alongside FytNova.
const isDevVariant = process.env.APP_VARIANT === "development";

const env = {
  // App branding - update these values directly (do not use env vars)
  appName: isDevVariant ? "FytNova Dev" : "FytNova",
  appSlug: "peakpulse-mobile",
  // S3 URL of the app logo - set this to the URL returned by generate_image when creating custom logo
  logoUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663430072618/TCxddYfhYS3he4wae2YPUE/fytnova-logo-3-KVA7CDeCPkvHBPhUSFyQzi.png",
  scheme: [appScheme, oauthScheme],
  iosBundleId: isDevVariant ? `${bundleId}.dev` : bundleId,
  androidPackage: isDevVariant ? `${bundleId}.dev` : bundleId,
};

const config: ExpoConfig = {
  name: env.appName,
  slug: env.appSlug,
  owner: "hassanimtiaz09",
  extra: {
    eas: {
      projectId: "0c09c8fb-93ec-40f4-91d5-a34d4c8e8d0b",
    },
  },
  version: "1.0.0",
  // Over-the-air JS updates (EAS Update). The fingerprint runtime version
  // changes whenever native code changes, so an update is only ever delivered
  // to builds that can run it; native changes still need a new APK.
  runtimeVersion: { policy: "fingerprint" },
  updates: {
    url: "https://u.expo.dev/0c09c8fb-93ec-40f4-91d5-a34d4c8e8d0b",
    checkAutomatically: "ON_LOAD",
    fallbackToCacheTimeout: 0,
  },
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: env.scheme,
  userInterfaceStyle: "automatic",
  newArchEnabled: true,
  ios: {
    supportsTablet: true,
    bundleIdentifier: env.iosBundleId,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      UIBackgroundModes: ["audio"],
      NSCameraUsageDescription:
        "FytNova needs camera access for exercise form checking and body scan analysis.",
      NSHealthShareUsageDescription:
        "FytNova reads your health data (steps, heart rate, calories, sleep, HRV, SpO2) to personalize your fitness plans and track progress.",
      NSHealthUpdateUsageDescription:
        "FytNova writes workout data to Apple Health so your activity is tracked across all your health apps.",
    },
  },
  android: {
    adaptiveIcon: {
      backgroundColor: "#080B0F",
      foregroundImage: "./assets/images/android-icon-foreground.png",
      backgroundImage: "./assets/images/android-icon-background.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
    edgeToEdgeEnabled: true,
    predictiveBackGestureEnabled: false,
    package: env.androidPackage,
    permissions: [
      "POST_NOTIFICATIONS",
      "android.permission.health.READ_STEPS",
      "android.permission.health.READ_HEART_RATE",
      "android.permission.health.READ_SLEEP",
      "android.permission.health.READ_ACTIVE_CALORIES_BURNED",
      "android.permission.health.READ_BASAL_METABOLIC_RATE",
      "android.permission.health.READ_DISTANCE",
      "android.permission.health.READ_EXERCISE",
      "android.permission.health.READ_OXYGEN_SATURATION",
      "android.permission.health.READ_RESTING_HEART_RATE",
      "android.permission.health.READ_HEART_RATE_VARIABILITY",
      "android.permission.health.WRITE_EXERCISE",
      "android.permission.health.WRITE_ACTIVE_CALORIES_BURNED",
      "android.permission.health.WRITE_DISTANCE",
      "android.permission.CAMERA",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
      "android.permission.WAKE_LOCK",
    ],
    intentFilters: [
      {
        action: "VIEW",
        data: env.scheme.map((scheme) => ({ scheme })),
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  web: {
    bundler: "metro",
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-asset",
    [
      "react-native-android-widget",
      {
        widgets: [
          {
            // Companion home-screen widget. Its content is rendered from JS
            // (widgets/), so later changes ship over the air.
            name: "Companion",
            label: "FytNova Companion",
            description: "Your companion and your next session",
            minWidth: "180dp",
            minHeight: "110dp",
            targetCellWidth: 3,
            targetCellHeight: 2,
            previewImage: "./assets/images/icon.png",
            updatePeriodMillis: 1800000,
            resizeMode: "horizontal|vertical",
          },
        ],
      },
    ],
    "expo-background-task",
    "react-native-health",
    "expo-health-connect",
    // VisionCamera 5 and TrackPlayer 4 use native autolinking and do not
    // export Expo config plugins. Camera permissions are declared above;
    // playback capabilities are configured in services/track-player-service.ts.
    "expo-dev-client",
    [
      "expo-camera",
      {
        "cameraPermission": "Allow FytNova to access your camera for barcode scanning and food photos."
      }
    ],
    [
      "expo-media-library",
      {
        "photosPermission": "Allow FytNova to save your progress collage to your photo library.",
        "savePhotosPermission": "Allow FytNova to save your progress collage to your photo library.",
        "isAccessMediaLocationEnabled": true
      }
    ],
    [
      "expo-audio",
      {
        microphonePermission: "Allow $(PRODUCT_NAME) to access your microphone.",
      },
    ],
    [
      "expo-video",
      {
        supportsBackgroundPlayback: true,
        supportsPictureInPicture: true,
      },
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 200,
        resizeMode: "contain",
        backgroundColor: "#060F0A",
        dark: {
          backgroundColor: "#060F0A",
        },
      },
    ],
    [
      "expo-build-properties",
      {
        android: {
          buildArchs: ["armeabi-v7a", "arm64-v8a"],
          minSdkVersion: 26,
          // Use the compile/target SDK defaults supplied by Expo SDK 54.
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
