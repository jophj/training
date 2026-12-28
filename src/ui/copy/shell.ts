export const shellCopy = {
  nav: {
    label: 'Main',
    train: 'Train',
    workouts: 'Workouts',
    stats: 'Stats',
  },
  train: {
    title: 'Train',
    settingsLabel: 'Settings',
  },
  workouts: {
    title: 'Workouts',
  },
  stats: {
    title: 'Stats',
    empty: 'No stats yet.',
  },
  demo: {
    label: 'Demo',
    prLabel: (prNumber: string, commit: string) => `PR ${prNumber} · ${commit}`,
  },
  blocked: 'Another tab is open. Close it to continue.',
  storageError: 'Storage could not be opened. Your data was not changed.',
  retry: 'Retry',
  update: {
    line: 'Update available.',
    reload: 'Reload',
    later: 'Later',
  },
} as const;
