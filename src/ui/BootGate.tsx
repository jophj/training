import { Box, Button, Stack, Text } from '@chakra-ui/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { bootDatabase } from '../db/boot';
import { db, type TrainingDb } from '../db/schema';
import { shellCopy } from './copy/shell';
import { insetTop } from './theme/insets';

type BootState = 'booting' | 'blocked' | 'error' | 'ready';

export interface BootGateProps {
  children: ReactNode;
  database?: TrainingDb;
  /** Defaults to bootDatabase on the given (or the app) database. */
  boot?: (onBlocked: () => void) => Promise<'ready'>;
  /** Called once when the database is ready (backup reconcile hooks in here). */
  onReady?: () => void;
}

/**
 * Owns the database boot. First paint is an empty dark frame; a blocked or failed open shows one
 * neutral line with Retry. Recovery is only ever a new open attempt: nothing here deletes, clears
 * or resets the database.
 */
export function BootGate({ children, database, boot, onReady }: BootGateProps) {
  const [state, setState] = useState<BootState>('booting');
  const [attempt, setAttempt] = useState(0);
  const readyCalled = useRef(false);
  const bootRef = useRef(boot);
  bootRef.current = boot;
  const databaseRef = useRef(database);
  databaseRef.current = database;

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the boot on Retry
  useEffect(() => {
    let active = true;
    const run =
      bootRef.current ??
      ((onBlocked: () => void) => bootDatabase(databaseRef.current ?? db, Date.now, onBlocked));
    run(() => {
      if (active) setState('blocked');
    }).then(
      () => {
        if (active) setState('ready');
      },
      (error: unknown) => {
        if (!active) return;
        // Log the error name only, never data.
        console.error(error instanceof Error ? error.name : 'UnknownError');
        setState('error');
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (state === 'ready' && !readyCalled.current) {
      readyCalled.current = true;
      onReady?.();
    }
  }, [state, onReady]);

  const retry = () => {
    // While blocked the pending open is still waiting, so a new boot call hands back that same
    // open; stay on the blocked line until it resolves instead of flashing an empty frame.
    setState((current) => (current === 'blocked' ? 'blocked' : 'booting'));
    setAttempt((current) => current + 1);
  };

  if (state === 'ready') {
    return <>{children}</>;
  }
  if (state === 'booting') {
    return <Box as="main" px="5" pt={insetTop} pb="5" minH="100dvh" bg="bg" />;
  }
  return (
    <Stack as="main" gap="6" px="5" pt={insetTop} pb="5" minH="100dvh" bg="bg">
      <Text>{state === 'blocked' ? shellCopy.blocked : shellCopy.storageError}</Text>
      <Button colorPalette="accent" alignSelf="flex-start" onClick={retry}>
        {shellCopy.retry}
      </Button>
    </Stack>
  );
}
