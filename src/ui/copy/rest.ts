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
} as const;
