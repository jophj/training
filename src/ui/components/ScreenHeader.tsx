import type { ReactNode } from 'react';
import { formatEyebrowDate } from '../../domain/time';
import styles from './Shell.module.css';

export interface ScreenHeaderProps {
  title: string;
  right?: ReactNode;
}

export function ScreenHeader({ title, right }: ScreenHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.headerText}>
        <div className={styles.eyebrow}>{formatEyebrowDate(Date.now())}</div>
        <h1>{title}</h1>
      </div>
      {right}
    </header>
  );
}
