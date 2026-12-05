// Log-sheet and wheel copy (02-UI-SPEC Copywriting Contract). Neutral and descriptive: no praise,
// no exclamation marks. kg only; the effort scale is RIR (reps in reserve) and nothing else.
// Weights and RIR arrive already formatted (formatKg / formatRir) so the text matches the wheels.
export const loggingCopy = {
  sheet: {
    title: (name: string, n: number) => `${name} · Set ${n}`,
    prefillLastTime: (n: number, kg: string, reps: number, rir: string) =>
      `Last time set ${n}: ${kg} kg × ${reps} · RIR ${rir}`,
    prefillPrevious: (kg: string, reps: number, rir: string) =>
      `Previous set: ${kg} kg × ${reps} · RIR ${rir}`,
    // Bodyweight exercises: `load` is 'BW' or 'BW+10' (formatLoad), already carrying its unit.
    prefillLastTimeLoad: (n: number, load: string, reps: number, rir: string) =>
      `Last time set ${n}: ${load} × ${reps} · RIR ${rir}`,
    prefillPreviousLoad: (load: string, reps: number, rir: string) =>
      `Previous set: ${load} × ${reps} · RIR ${rir}`,
    prefillDefault: 'No history. Default values.',
  },
  // Column labels above the wheels (rendered uppercase by the wheel).
  columns: {
    kg: 'kg',
    addedKg: 'added kg',
    reps: 'reps',
    rir: 'RIR',
  },
  // Accessible names of the three spinbuttons.
  wheelNames: {
    kg: 'Weight, kg',
    addedKg: 'Added weight, kg',
    reps: 'Reps',
    rir: 'Reps in reserve',
  },
  // aria-valuetext of the wheels ('82.5 kg', '7 reps', 'RIR 0.5').
  valueText: {
    kg: (kg: string) => `${kg} kg`,
    addedKg: (kg: string) => `${kg} kg added`,
    reps: (reps: number) => `${reps} ${reps === 1 ? 'rep' : 'reps'}`,
    rir: (rir: string) => `RIR ${rir}`,
  },
  // Set kinds: the segment labels of the Log sheet.
  kinds: {
    normal: 'Normal',
    warmup: 'Warm-up',
    drop: 'Drop',
  },
  // Accessible name of the segmented control that holds the kinds.
  setType: 'Set type',
  hintSwipe: 'Swipe a wheel or tap a value',
  hintRir: 'RIR 0 = failure · 0.5 = partial',
  cancel: 'Cancel',
  // Primary button, for example 'Log 82.5 × 7 · RIR 0.5'.
  log: (kg: string, reps: number, rir: string) => `Log ${kg} × ${reps} · RIR ${rir}`,
  // Visually hidden live announcement after a write.
  logged: (n: number, kg: string, reps: number, rir: string) =>
    `Set ${n} logged: ${kg} kg × ${reps}, RIR ${rir}.`,
  // Same announcement for a bodyweight exercise: `load` is 'BW' or 'BW+10'.
  loggedLoad: (n: number, load: string, reps: number, rir: string) =>
    `Set ${n} logged: ${load} × ${reps}, RIR ${rir}.`,
  failed: 'Set not saved. Try again.',
} as const;
