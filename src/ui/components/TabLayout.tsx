import type { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import styles from './Shell.module.css';

export function TabLayout({ children }: { children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <main className={styles.content}>{children}</main>
      <BottomNav />
    </div>
  );
}
