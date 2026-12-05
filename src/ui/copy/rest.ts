// Rest bar copy (03-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise, no
// exclamation marks. The minus sign in the shorten label is U+2212.

export const restCopy = {
  region: 'Rest timer',
  label: 'Rest',
  overLabel: 'Rest over',
  over: (mmss: string) => `+${mmss}`,
  shorten: '−30s',
  lengthen: '+30s',
  skip: 'Skip',
  hide: 'Hide',
  shortenLabel: 'Shorten rest by 30 seconds',
  lengthenLabel: 'Lengthen rest by 30 seconds',
  skipLabel: 'Skip rest',
  hideLabel: 'Hide rest timer',
  ended: 'Rest over.',
  // One-time offers inside the rest bar (03-UI-SPEC). Shown at most once each, never at start.
  offer: {
    permission: 'Rest alerts need notification permission.',
    turnOn: 'Turn on alerts',
    dismiss: 'Dismiss',
    exact: 'Rest alerts may arrive late on this phone.',
    openSettings: 'Open settings',
    openSettingsLabel: 'Open alarm settings',
  },
  // The native alert that fires when a rest ends (03-UI-SPEC). The fallback body is used when the
  // set the rest belongs to is gone, so no exercise name can be resolved.
  notification: {
    title: 'Rest over',
    body: (exercise: string, mmss: string) => `${exercise} · ${mmss} rest`,
    fallbackBody: (mmss: string) => `${mmss} rest`,
  },
  // The Android notification channel shown in the system settings of the app.
  channel: {
    name: 'Rest timer',
    description: 'Alert when a rest ends.',
  },
} as const;
