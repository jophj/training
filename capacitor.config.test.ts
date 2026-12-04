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
});
