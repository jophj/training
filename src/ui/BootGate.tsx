import type { ReactNode } from 'react';
import type { TrainingDb } from '../db/schema';

export interface BootGateProps {
  children: ReactNode;
  database?: TrainingDb;
  boot?: (onBlocked: () => void) => Promise<'ready'>;
  onReady?: () => void;
}

// RED-phase stub: renders the child immediately. The state machine arrives in the GREEN commit.
export function BootGate({ children }: BootGateProps) {
  return <>{children}</>;
}
