export const settingsCopy = {
  title: 'Settings',
  backLabel: 'Back to Train',
  session: {
    heading: 'Session',
    keepAwake: 'Keep screen on during a session',
    keepAwakeUnsupported: 'Not supported in this browser.',
    restTime: 'Rest time',
    /** Rest duration as m:ss, for example 120 gives '2:00'. */
    restOption: (seconds: number) =>
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
    menuKeepAwake: 'Keep screen on',
    // Rest alerts row (03-UI-SPEC): the status value, the one action that can fix it, a helper.
    restAlerts: 'Rest alerts',
    restAlertsOn: 'On',
    restAlertsLate: 'May arrive late',
    openAlarmSettings: 'Open alarm settings',
    restAlertsLateHelper: 'Allow exact alarms for Training in Android settings.',
    restAlertsOff: 'Off',
    turnOnAlerts: 'Turn on alerts',
    restAlertsDeniedHelper: 'Turn on notifications for Training in Android settings.',
    restAlertsUnavailable: 'Not available',
  },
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
