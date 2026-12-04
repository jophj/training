import { Capacitor } from '@capacitor/core';

export interface AppInfo {
  version: string;
  build: string;
}

export async function getAppInfo(): Promise<AppInfo> {
  if (Capacitor.isNativePlatform()) {
    const { App } = await import('@capacitor/app');
    const info = await App.getInfo();
    return { version: info.version, build: info.build };
  }
  return { version: __APP_VERSION__, build: __APP_BUILD__ };
}
