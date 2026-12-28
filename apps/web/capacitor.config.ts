import type { CapacitorConfig } from '@capacitor/cli';

/** Android app: the static export in out/ (BHEED_TARGET=mobile) inside a Capacitor WebView. */
const config: CapacitorConfig = {
  appId: 'com.bheed.app',
  appName: 'Bheed',
  webDir: 'out',
  server: { androidScheme: 'https' },
  // Debug builds allow WebView inspection (chrome://inspect), including over wireless adb.
  android: { backgroundColor: '#ffffff' },
  plugins: {
    // Native padding keeps content clear of the status and navigation bars. The app does not use
    // the --safe-area-inset-* CSS variables, so skip injecting them (it logs errors on startup).
    // The app is always light, so the bars' icons are always dark, even in the phone's dark mode.
    SystemBars: { insetsHandling: 'native', style: 'LIGHT' },
  },
};

export default config;
