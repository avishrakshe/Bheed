import type { CapacitorConfig } from '@capacitor/cli';

/** Android app: the static export in out/ (BHEED_TARGET=mobile) inside a Capacitor WebView. */
const config: CapacitorConfig = {
  appId: 'com.bheed.app',
  appName: 'Bheed',
  webDir: 'out',
  server: { androidScheme: 'https' },
  // Debug builds allow WebView inspection (chrome://inspect), including over wireless adb.
  android: { backgroundColor: '#f3ebdd' },
};

export default config;
