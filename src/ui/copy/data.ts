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
} as const;
