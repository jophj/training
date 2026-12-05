import type { CapacitorConfig } from '@capacitor/cli';

// One-way identity (D-13). Changing appId installs a different app, and changing
// androidScheme or the hostname changes the WebView origin, which orphans the
// on-device IndexedDB. Do not change these values after the first install.
// Erasable TypeScript only (no enums): Capacitor CLI 9 loads this file through
// Node's native type stripping when TypeScript 7 lacks the classic compiler API.
const config: CapacitorConfig = {
  appId: 'com.jophj.training',
  appName: 'Training',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { backgroundColor: '#0E0F11' },
  // Status-bar icon of the rest-over notification: a white vector in the Android drawable resources.
  plugins: { LocalNotifications: { smallIcon: 'ic_stat_rest' } },
};

export default config;
