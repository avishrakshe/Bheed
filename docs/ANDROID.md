# Android app

The Android app is the `/app` planner from `apps/web`, exported as static files and bundled into a
[Capacitor 8](https://capacitorjs.com) WebView. It calls the production API on Vercel
(`https://bheed-seven.vercel.app/api`), so the app and the website share the same live crowd data.

|                   |                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------- |
| Package (release) | `com.bheed.app`                                                                    |
| Package (debug)   | `com.bheed.app.debug`, labelled "Bheed (debug)"; installs next to the release app  |
| Min / target SDK  | 24 (Android 7.0) / 36                                                              |
| Permissions       | Internet, location (for "from current location"), vibrate (haptic tick on reports) |

## Toolchain

- JDK 21 (Capacitor 8 needs it): `D:\android-tools\jdk21`
- Android SDK (platform 36, build-tools, platform-tools/adb): `D:\android-tools\sdk`
- Gradle cache: `D:\gradle-home`

`scripts/mobile.mjs` points `JAVA_HOME`, `ANDROID_HOME` and `GRADLE_USER_HOME` at those folders
when they are not already set, so nothing large lands on C:.

## Build

```powershell
cd apps/web
pnpm mobile:build   # static export (BHEED_TARGET=mobile) + cap sync android
pnpm mobile:apk     # + debug and signed release APKs in <repo>/release/
pnpm mobile:run     # + install and launch the debug APK on every connected adb device
```

Set `BHEED_API_URL` to point a build at another API (for example a preview deployment).

The export cannot contain the API route handler, so the script moves `src/app/api` to
`.api-aside` for the duration of `next build` and always moves it back. If a build is killed
half-way, move `.api-aside` back to `src/app/api` by hand.

To regenerate the launcher icons and splash screens from `public/icons/icon-maskable-512.png`:
`node scripts/android-assets.mjs`.

## Release signing

`android/keystore.properties` (git-ignored) points at `D:\android-tools\keys\bheed-release.jks`.
A copy of the properties file sits next to the keystore. **Back both files up somewhere safe.**
Every future update must be signed with the same key, or Android refuses to install it over the
old version. Without `keystore.properties` the script builds only the debug APK.

To ship an update, bump `versionCode` (integer, +1 each release) and `versionName` in
`android/app/build.gradle`, then `pnpm mobile:apk`. Release it on GitHub as the latest release,
tagged `v<versionName>` with the APK attached as `bheed.apk`: installed apps (1.5.1 and later) compare
that tag with their own version and offer the update.

## Funny nudges

The app plans its own notifications a week ahead each time it opens (`src/lib/useNudges.ts`), with no
server. The jokes are in `src/lib/nudgeLines.ts`, the hours in `src/lib/nudges.ts`. People choose
every 30 minutes (the default), every hour, 3 a day or off under More.

## Wireless debugging (Android 11+)

1. Phone and PC on the same Wi-Fi.
2. Phone: Settings → About phone → tap **Build number** 7 times to enable Developer options.
3. Developer options → **Wireless debugging** → on → **Pair device with pairing code**. Note the
   pairing `IP:port` and the 6-digit code.
4. PC:
   ```powershell
   $adb = 'D:\android-tools\sdk\platform-tools\adb.exe'
   & $adb pair 192.168.x.x:PAIR_PORT      # enter the 6-digit code
   & $adb connect 192.168.x.x:CONNECT_PORT  # the IP:port on the Wireless debugging screen
   & $adb devices                        # should list the phone as "device"
   ```
5. `pnpm mobile:run` installs and launches the debug build.
6. Debug the WebView: open `chrome://inspect/#devices` in desktop Chrome. "Bheed (debug)" appears
   under the phone; click **inspect** for the console, network tab and element picker. Release
   builds are not inspectable.

Useful while debugging:

```powershell
& $adb logcat -s Capacitor Capacitor/Console chromium   # JS console + Capacitor logs
& $adb install -r ..\..\release\bheed-1.0.1.apk            # install the signed release build
& $adb uninstall com.bheed.app.debug
```

The connect port changes each time Wireless debugging is turned on; pairing is remembered.
