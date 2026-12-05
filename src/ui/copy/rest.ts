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
