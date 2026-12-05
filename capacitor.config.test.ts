import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from './capacitor.config';

// Identity guard (D-13): these values are one-way. Changing appId installs a different
// app; changing androidScheme or hostname orphans the on-device IndexedDB.
describe('capacitor identity', () => {
  it('pins appId', () => {
    expect(config.appId).toBe('com.jophj.training');
  });

  it('pins appName', () => {
    expect(config.appName).toBe('Training');
  });

  it('pins webDir', () => {
    expect(config.webDir).toBe('dist');
  });

  it('pins the https origin scheme', () => {
    expect(config.server?.androidScheme).toBe('https');
  });

  it('keeps the default localhost hostname', () => {
    const hostname = config.server?.hostname;
    expect(hostname === undefined || hostname === 'localhost').toBe(true);
  });

  it('does not point the WebView at a remote url', () => {
    expect(config.server?.url).toBeUndefined();
  });

  it('does not enable WebView debugging', () => {
    expect(config.android?.webContentsDebuggingEnabled).not.toBe(true);
  });

  it('points the rest-over notification at the white status-bar vector', () => {
    expect(config.plugins?.LocalNotifications?.smallIcon).toBe('ic_stat_rest');
  });
});

// The generated Android project carries the same identity. These checks run once android/ exists.
const gradlePath = resolve('android/app/build.gradle');
const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
const nativeConfigPath = resolve('android/app/src/main/assets/capacitor.config.json');

describe('android project identity', () => {
  it.skipIf(!existsSync(gradlePath))('pins applicationId and keeps the signing guard', () => {
    const gradle = readFileSync(gradlePath, 'utf8');
    expect(gradle).toContain('applicationId "com.jophj.training"');
    expect(gradle).toContain('refusing to fall back to the debug key');
  });

  it.skipIf(!existsSync(manifestPath))('keeps Android system backup enabled', () => {
    // User decision (review round 1): device-owner OS backup is an allowed off-device channel.
    const manifest = readFileSync(manifestPath, 'utf8');
    expect(manifest).toContain('android:allowBackup="true"');
  });

  it.skipIf(!existsSync(manifestPath))('declares VIBRATE for the in-app rest-end vibration', () => {
    // Without it the Android WebView ignores navigator.vibrate, the rest-end fallback of the
    // haptics port. A normal install-time permission, no package needed.
    const manifest = readFileSync(manifestPath, 'utf8');
    expect(manifest).toContain('android.permission.VIBRATE');
  });

  it.skipIf(!existsSync(manifestPath))(
    'declares the exact-alarm permissions with SCHEDULE_EXACT_ALARM limited to Android 12',
    () => {
      // USE_EXACT_ALARM covers Android 13+. The local-notifications plugin manifest declares
      // SCHEDULE_EXACT_ALARM without a limit, so the app line replaces it (tools:node="replace")
      // and carries maxSdkVersion 32 (Pitfall 14).
      const manifest = readFileSync(manifestPath, 'utf8');
      expect(manifest).toContain('android.permission.USE_EXACT_ALARM');
      const schedule = manifest.match(
        /<uses-permission[^>]*android\.permission\.SCHEDULE_EXACT_ALARM[^>]*\/>/s,
      );
      expect(schedule).not.toBeNull();
      expect(schedule?.[0]).toContain('android:maxSdkVersion="32"');
      expect(schedule?.[0]).toContain('tools:node="replace"');
    },
  );

  it.skipIf(!existsSync(manifestPath))('keeps the rest-over notification icon resources', () => {
    expect(existsSync(resolve('android/app/src/main/res/drawable/ic_stat_rest.xml'))).toBe(true);
    expect(existsSync(resolve('android/app/src/main/res/raw/rest_silent.wav'))).toBe(true);
  });

  it.skipIf(!existsSync(nativeConfigPath))('matches the synced native capacitor config', () => {
    const native = JSON.parse(readFileSync(nativeConfigPath, 'utf8'));
    expect(native.appId).toBe(config.appId);
    expect(native.server?.androidScheme).toBe(config.server?.androidScheme);
  });
});
