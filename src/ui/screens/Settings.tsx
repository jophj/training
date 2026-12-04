import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../../db/schema';
import { formatDateTime } from '../../domain/time';
import { type AppInfo, getAppInfo } from '../../platform/appInfo';
import { getStorageStatus, type StorageStatus } from '../../platform/storage';
import { settingsCopy } from '../copy/settings';
import { DataSection } from '../settings/DataSection';

function persistedLabel(persisted: boolean | null): string {
  if (persisted === null) {
    return settingsCopy.storage.unknown;
  }
  return persisted ? settingsCopy.storage.yes : settingsCopy.storage.no;
}

export function Settings() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [storage, setStorage] = useState<StorageStatus | null>(null);

  useEffect(() => {
    let active = true;
    getAppInfo().then((info) => {
      if (active) setAppInfo(info);
    });
    getStorageStatus().then((status) => {
      if (active) setStorage(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const sessions = useLiveQuery(() => db.sessions.count(), []) ?? 0;
  const sets = useLiveQuery(() => db.sets.count(), []) ?? 0;
  const exercises = useLiveQuery(() => db.exercises.count(), []) ?? 0;
  const firstLaunch = useLiveQuery(() => db.meta.get('firstLaunchAt'), []);
  const firstLaunchAt = typeof firstLaunch?.value === 'number' ? firstLaunch.value : null;

  return (
    <main className="screen">
      <header className="screen-header">
        <a className="icon-button" href="#/" aria-label={settingsCopy.backLabel}>
          <svg
            role="img"
            aria-label={settingsCopy.backLabel}
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </a>
        <h1>{settingsCopy.title}</h1>
        <span className="icon-button" aria-hidden="true" />
      </header>

      <section className="card">
        <h2 className="muted">{settingsCopy.about.heading}</h2>
        <div className="row">
          <span>{settingsCopy.about.version}</span>
          <span>{appInfo?.version ?? ''}</span>
        </div>
        <div className="row">
          <span>{settingsCopy.about.build}</span>
          <span>{appInfo?.build ?? ''}</span>
        </div>
      </section>

      <section className="card">
        <h2 className="muted">{settingsCopy.storage.heading}</h2>
        <div className="row">
          <span>{settingsCopy.storage.persistent}</span>
          <span>{persistedLabel(storage?.persisted ?? null)}</span>
        </div>
        <div className="row">
          <span>{settingsCopy.storage.usage}</span>
          <span>
            {storage?.usageBytes == null ? '' : settingsCopy.storage.usageMb(storage.usageBytes)}
          </span>
        </div>
      </section>

      <section className="card">
        <h2 className="muted">{settingsCopy.data.heading}</h2>
        <div className="row">
          <span>{settingsCopy.data.sessions}</span>
          <span>{sessions}</span>
        </div>
        <div className="row">
          <span>{settingsCopy.data.sets}</span>
          <span>{sets}</span>
        </div>
        <div className="row">
          <span>{settingsCopy.data.exercises}</span>
          <span>{exercises}</span>
        </div>
        <div className="row">
          <span>{settingsCopy.data.firstOpened}</span>
          <span>{firstLaunchAt === null ? '' : formatDateTime(firstLaunchAt)}</span>
        </div>
      </section>

      <DataSection />
    </main>
  );
}
