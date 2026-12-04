export const dataCopy = {
  heading: 'Backup',
  export: {
    button: 'Export data',
    running: 'Exporting',
    shareTitle: 'Training export',
    done: (fileName: string) => `Exported ${fileName}.`,
    cancelled: 'Export cancelled.',
    failed: 'Export failed. Your data is unchanged.',
  },
  preImport: {
    label: (time: string) => `Pre-import copy: ${time}`,
    share: 'Share',
    notFound: 'Pre-import copy not found.',
    failed: 'Pre-import copy could not be shared.',
  },
  import: {
    button: 'Import data',
    running: 'Importing',
    fileSummary: (sessions: number, lastDate: string | null, current: number) =>
      lastDate === null
        ? `This file: ${sessions} sessions. Current data: ${current} sessions.`
        : `This file: ${sessions} sessions, last ${lastDate}. Current data: ${current} sessions.`,
    snapshotNote: 'A copy of the current data is saved first.',
    confirm: 'Replace current data',
    keep: 'Keep current data',
    done: (sessions: number) => `Import complete. ${sessions} sessions.`,
    activeSession: 'Finish or discard the active session before importing.',
    stopped: 'Import stopped. Current data was not changed.',
    rejected: {
      too_large: 'This file is larger than 50 MB and was not imported.',
      not_json: 'This file is not a Training backup.',
      wrong_app: 'This file is not a Training backup.',
      too_new:
        'This file was made by a newer version of Training. Update the app, then import it again. Current data was not changed.',
      invalid: 'This file could not be read as a Training backup. Current data was not changed.',
    },
  },
} as const;
