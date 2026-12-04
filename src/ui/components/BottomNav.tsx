import { Link, useLocation } from 'wouter';
import { shellCopy } from '../copy/shell';
import styles from './Shell.module.css';

interface Tab {
  path: string;
  label: string;
  icon: string;
}

const TABS: readonly Tab[] = [
  {
    path: '/',
    label: shellCopy.nav.train,
    icon: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12',
  },
  { path: '/workouts', label: shellCopy.nav.workouts, icon: 'M5 6h14M5 12h14M5 18h9' },
  { path: '/stats', label: shellCopy.nav.stats, icon: 'M5 20V11M12 20V5M19 20v-7' },
];

const OTHER_TAB_PATHS = TABS.filter((tab) => tab.path !== '/').map((tab) => tab.path);

function isActive(tab: Tab, location: string): boolean {
  if (tab.path === '/') {
    // Unknown routes fall back to Train, so Train is active for them too.
    return !OTHER_TAB_PATHS.includes(location);
  }
  return location === tab.path;
}

export function BottomNav() {
  const [location] = useLocation();

  return (
    <nav className={styles.nav} aria-label={shellCopy.nav.label}>
      {TABS.map((tab) => {
        const active = isActive(tab, location);
        return (
          <Link
            key={tab.path}
            href={tab.path}
            className={active ? `${styles.tab} ${styles.tabActive}` : styles.tab}
            aria-current={active ? 'page' : undefined}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d={tab.icon} />
            </svg>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
