export const settingsCopy = {
  title: 'Settings',
  backLabel: 'Back to Train',
  about: {
    heading: 'About',
    version: 'Version',
    build: 'Build',
  },
  storage: {
    heading: 'Storage',
    persistent: 'Persistent storage',
    yes: 'Yes',
    no: 'No',
    unknown: 'Unknown',
    usage: 'Usage',
    usageMb: (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`,
  },
  data: {
    heading: 'Data',
    sessions: 'Sessions',
    sets: 'Sets',
    exercises: 'Custom exercises',
    firstOpened: 'First opened',
  },
} as const;
