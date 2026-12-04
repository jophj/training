import { Capacitor, registerPlugin } from '@capacitor/core';

export interface BackupFolderFile {
  name: string;
  size: number;
  lastModified: number;
}

/**
 * The Android folder the user picked for the rolling backup (D-01). Every method other than
 * isSupported is Android only; the UI never calls them on the web.
 */
export interface BackupFolderPort {
  isSupported(): boolean;
  /** Null when the user dismissed the system folder picker. */
  pick(): Promise<{ uri: string; name: string } | null>;
  /** 'ok' while the persisted permission is held and the folder still exists. */
  status(uri: string): Promise<'ok' | 'unavailable'>;
  write(uri: string, fileName: string, text: string): Promise<{ bytes: number }>;
  list(uri: string): Promise<BackupFolderFile[]>;
  remove(uri: string, fileName: string): Promise<void>;
  /** Releases the persisted grant of a folder the user replaced. */
  release(uri: string): Promise<void>;
}

// The native method names and result wrappers of BackupFolderPlugin.java.
interface BackupFolderNative {
  pick(): Promise<{ uri?: string; name?: string; cancelled?: boolean }>;
  status(options: { uri: string }): Promise<{ status: 'ok' | 'unavailable' }>;
  write(options: { uri: string; fileName: string; text: string }): Promise<{ bytes: number }>;
  list(options: { uri: string }): Promise<{ files: BackupFolderFile[] }>;
  remove(options: { uri: string; fileName: string }): Promise<void>;
  release(options: { uri: string }): Promise<void>;
}

const native = registerPlugin<BackupFolderNative>('BackupFolder');

function unsupported(): Promise<never> {
  return Promise.reject(new Error('The backup folder is only available on Android.'));
}

export const backupFolder: BackupFolderPort = {
  isSupported: () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android',

  async pick() {
    if (!backupFolder.isSupported()) return unsupported();
    const result = await native.pick();
    if (result.cancelled || !result.uri) return null;
    return { uri: result.uri, name: result.name ?? '' };
  },

  async status(uri) {
    if (!backupFolder.isSupported()) return unsupported();
    return (await native.status({ uri })).status;
  },

  async write(uri, fileName, text) {
    if (!backupFolder.isSupported()) return unsupported();
    const { bytes } = await native.write({ uri, fileName, text });
    return { bytes };
  },

  async list(uri) {
    if (!backupFolder.isSupported()) return unsupported();
    return (await native.list({ uri })).files;
  },

  async remove(uri, fileName) {
    if (!backupFolder.isSupported()) return unsupported();
    await native.remove({ uri, fileName });
  },

  async release(uri) {
    if (!backupFolder.isSupported()) return unsupported();
    await native.release({ uri });
  },
};
