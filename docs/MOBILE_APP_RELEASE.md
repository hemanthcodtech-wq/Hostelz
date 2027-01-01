# Hostelzzz Mobile App Release Guide (Android & iOS — Capacitor)

The Hostelzzz mobile app wraps the exact same React/Vite frontend (`client/`) into native **Android** (`client/android`) and **iOS** (`client/ios`) projects using **Capacitor**.

- **App ID / Bundle ID:** `in.hostelzzz.app`
- **App Name:** `Hostelzzz`
- **Live API:** `https://hostelzzz.in/api/v1` (configured in `client/.env.mobile`)
- **Owner Plan Billing:** Companion web billing at `https://hostelzzz.in/owner/subscription` (0% Google Play / Apple App Store fee; in-app Razorpay checkout is automatically hidden when running inside the native app).

---

## 1. Everyday Workflow (After Changing Frontend Code)

```powershell
cd c:\Hostelz\client
npm run cap:sync
```

This builds `client/dist` using `.env.mobile` and copies assets + plugins into `client/android`. On macOS / Codemagic, run `npm run cap:sync:all` (or `npx cap sync ios`) to also create iOS SwiftPM symlinks (Windows skips macOS-only symlinks without Developer Mode).

---

## 2. Building Android APK / Play Store AAB (on Windows)

### One-Time Prerequisites
1. Install **Android Studio** (includes **JDK 21**, Android SDK, and Gradle): https://developer.android.com/studio
2. Open Android Studio → **SDK Manager** → confirm **Android SDK Platform 35** (or latest required by Gradle) and **Android SDK Build-Tools** are installed.
3. Add environment variables if building from terminal:
   - `JAVA_HOME` = `C:\Program Files\Android\Android Studio\jbr`
   - `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk`

### Test Build (USB Phone or Emulator)
```powershell
cd c:\Hostelz\client
npm run cap:android
```
In Android Studio: wait for Gradle sync → select your phone or emulator → click **Run (▶)**.

### Signed Play Store Release Bundle (`.aab`)
1. Generate a private release keystore (ONE TIME — **back this up safely, never commit it to Git!**):
   ```powershell
   keytool -genkey -v -keystore hostelzzz-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias hostelzzz
   ```
2. In Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle (`.aab`)** → choose `hostelzzz-release.jks` → select **release**.
3. Upload the generated `app-release.aab` in **Google Play Console** (`$25` one-time developer account).

---

## 3. Building iOS App Store IPA (Requires macOS + Xcode)

Apple does not allow compiling iOS `.ipa` files on Windows. You have two options:
- **Mac:** Clone this repo → `cd client && npm install && npm run cap:ios` → open `App.xcworkspace` in Xcode → sign with your **Apple Developer Account** (`$99/yr`) → **Product → Archive → Distribute App** to App Store Connect.
- **Cloud Mac (no Mac needed):** Connect this GitHub repo to **Codemagic** or **GitHub Actions `macos-latest`** runner to build and upload the signed `.ipa` to TestFlight automatically.

---

## 4. App Store / Play Store Reviewer Demo Login

Both Google Play and Apple reviewers need working credentials without needing access to an email inbox or SMS:

1. On EC2 (`/var/www/hostelzzz/Server/.env`), add:
   ```env
   APP_STORE_REVIEW_EMAIL=reviewer@hostelzzz.in
   APP_STORE_REVIEW_OTP=<choose-a-strong-6-digit-code>
   ```
2. Restart the API:
   ```bash
   pm2 restart hostelzzz-api --update-env
   ```
3. Give reviewers that email + 6-digit OTP in **Play Console → App access** and **App Store Connect → App Review Information**. (Never share this code publicly, and change/remove it when not under review if preferred.)

---

## 5. Native Push Notifications (FCM & APNs)

The app already requests OS notification permission and registers device tokens via `POST /api/v1/push/device-token` (`DevicePushToken` collection in MongoDB).

- **Android (Firebase Cloud Messaging):**
  1. Create a Firebase project → add Android app with package name `in.hostelzzz.app`.
  2. Download `google-services.json` and place it in `client/android/app/google-services.json` (gitignored).
  3. Set `VITE_NATIVE_PUSH_ENABLED=true` in `client/.env.mobile` (kept `false` before Firebase is added so `PushNotifications.register()` never crashes Android).
  4. Run `npm run cap:sync`.
- **iOS (APNs via Firebase):**
  1. Enable **Push Notifications** capability in Xcode.
  2. Upload your APNs `.p8` key to Firebase Cloud Messaging.
  3. Place `GoogleService-Info.plist` in `client/ios/App/App/GoogleService-Info.plist` (gitignored).

---

## 6. Store Submission Checklist

- **App Icon & Splash:** Already generated from the official Hostelzzz logo (`1024×1024` opaque PNG, zero alpha transparency).
- **Privacy Policy URL:** `https://hostelzzz.in/privacy`
- **Account Deletion (Required by both Google Play & Apple):** Available in-app at **Profile → Manage or delete account** (and describe it in Play Console Data Safety form).
- **Terms & Support URL:** `https://hostelzzz.in/terms` and `https://hostelzzz.in/support`
- **Location Permission Explanation:** Already configured (`AndroidManifest.xml` and iOS `Info.plist`) for nearby hostels & rough Connect distance.
- **Screenshots:** Take 4–6 clean phone screenshots (Home, Explore Map, Property Details, Bed Hold Timer, My Stay, Profile).
