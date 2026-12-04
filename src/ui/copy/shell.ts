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
    empty: 'No sessions yet.',
  },
  workouts: {
    title: 'Workouts',
    empty: 'No saved workouts yet.',
  },
  stats: {
    title: 'Stats',
    empty: 'No data yet.',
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
