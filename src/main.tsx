import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushBackupNow, reconcileBackup } from './app/backup/scheduler';
import { seedBundledExercises } from './app/commands/seedExercises';
import { db } from './db/schema';
import './ui/theme/global.css';
import { App } from './ui/App';
import { AppProvider } from './ui/AppProvider';
import { BootGate } from './ui/BootGate';
import { AppColumn } from './ui/components/AppColumn';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element missing');
}

/**
 * Runs once the database is open and the app has rendered (D-02, D-03): the start-up check of
 * the backup folder (a lost folder turns the backup off, a dirty flag left by a killed process is
 * flushed), and a flush whenever the app goes to the background. Neither blocks the UI.
 */
function onDatabaseReady() {
  // The bundled catalogue is put into the exercises table on every boot (cheap skip when present).
  void seedBundledExercises(db).then(async () => {
    // Sample data loads on the dev server and in the demo build. Both flags are build-time
    // constants that are false in the standard and Android builds, so the dynamic import and the
    // module are not emitted there (scripts/check-pages-build.mjs asserts this). seedDevData
    // skips any non-empty database, so the demo seeds once per browser.
    if ((import.meta.env.DEV || __DEMO__) && !location.search.includes('noseed')) {
      const { seedDevData } = await import('./db/devSeed');
      await seedDevData(db);
    }
  });
  void reconcileBackup();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushBackupNow();
  });
}

const root = createRoot(rootElement);

// The wheel harness exists only in builds made with E2E_HARNESS=1 (the e2e web server). With the
// flag false the define makes this branch dead code and the harness chunk is not built.
if (__E2E_HARNESS__ && location.hash.startsWith('#/__harness/wheel')) {
  void import('./ui/dev/WheelHarness').then(({ WheelHarness }) => {
    root.render(
      <StrictMode>
        <AppProvider>
          <WheelHarness />
        </AppProvider>
      </StrictMode>,
    );
  });
} else {
  root.render(
    <StrictMode>
      <AppProvider>
        <AppColumn>
          <BootGate onReady={onDatabaseReady}>
            <App />
          </BootGate>
        </AppColumn>
      </AppProvider>
    </StrictMode>,
  );
}
