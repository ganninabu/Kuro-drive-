# KuroDrive Cockpit — Android APK Build Guide

This folder contains a complete native **Android Kotlin WebView Headunit** wrapper (`com.kurodrive.cockpit`) targeting **Android 8.0+ (API 26–34)** for aftermarket car players (TS10, FYT, UIS7862, MTK, Snapdragon).

## Native Headunit Features Included
- **Offline bundled UI:** Serves the compiled React dashboard directly from `assets/www/` via `WebViewAssetLoader`.
- **Fullscreen landscape mode:** Locks `sensorLandscape`, keeps screen awake, and hides status/navigation bars.
- **Live Android GPS:** Streams real headunit GPS speed and heading into `window.KuroDriveBridge.pushGps(...)`.
- **Waze, Google Maps & Spotify Sync:** `KuroDriveNotificationService` reads active navigation and media notifications and updates the dashboard automatically.
- **Real Media & ZLink Controls:** `window.KuroDriveNative` launches `com.zjinnova.zlink` / `com.zjinnova.zlink5`, Waze, Google Maps, Spotify, and sends Bluetooth/Android media keys (`play`, `pause`, `next`, `prev`).

## Option 1: Build APK Automatically on GitHub (No Android Studio Needed)
1. Push this project to your GitHub repository.
2. Open the **Actions** tab → select **Build KuroDrive Android APK** → click **Run workflow**.
3. When it finishes (~2 minutes), download **KuroDrive-Cockpit-APK** and install `app-debug.apk` on your Android car player.

## Option 2: Build Locally in Android Studio
1. From the project root, build and copy the web bundle:
   ```bash
   npm install
   npm run build
   rm -rf android/app/src/main/assets/www
   mkdir -p android/app/src/main/assets/www
   cp -r dist/* android/app/src/main/assets/www/
   ```
2. Open the `android/` folder in **Android Studio**.
3. Wait for Gradle sync, then choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## First-Time Setup on Your Car Player
1. Grant **Location** and **Bluetooth** permissions when prompted.
2. Open **Android Settings → Apps → Special App Access → Notification Access** and enable **KuroDrive Nav & Media Sync** so Waze, Google Maps, and Spotify updates appear on the dashboard.
3. Optional: Set **KuroDrive Cockpit** as your default Android **Home / Launcher** app.
