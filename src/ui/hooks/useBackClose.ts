import { useEffect, useRef } from 'react';
import { pushBackHandler } from '../../platform/backButton';

/**
 * While `open` is true, Android Back calls `onClose` instead of leaving the screen. The handler is
 * removed when the sheet or dialog closes or unmounts. The latest `onClose` is always the one
 * called, so callers do not need to memoise it.
 */
export function useBackClose(open: boolean, onClose: () => void): void {
  const latest = useRef(onClose);
  latest.current = onClose;

  useEffect(() => {
    if (!open) return;
    return pushBackHandler(() => latest.current());
  }, [open]);
}
