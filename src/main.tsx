import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushBackupNow, reconcileBackup } from './app/backup/scheduler';
import { seedBundledExercises } from './app/commands/seedExercises';
import { db } from './db/schema';
import './ui/theme/global.css';
import { App } from './ui/App';
import { AppProvider } from './ui/AppProvider';
import { BootGate } from './ui/BootGate';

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
    // Dev server only: import.meta.env.DEV is false in production and Android builds, so the
    // dynamic import and the sample data are tree-shaken out of them.
    if (import.meta.env.DEV && !location.search.includes('noseed')) {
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
        <BootGate onReady={onDatabaseReady}>
          <App />
        </BootGate>
      </AppProvider>
    </StrictMode>,
  );
}
