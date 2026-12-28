import { chakra, Grid } from '@chakra-ui/react';
import { Link as RouterLink, useLocation } from 'wouter';
import { shellCopy } from '../copy/shell';
import { insetBottom } from '../theme/insets';

// The wouter link keeps hash routing; chakra() lets it take style props.
const TabLink = chakra(RouterLink);

interface Tab {
  /** Where the tab link goes: the first of `paths`. */
  path: string;
  /** Every route the tab is current on. */
  paths: readonly string[];
  label: string;
  icon: string;
}

const TABS: readonly Tab[] = [
  {
    path: '/',
    paths: ['/'],
    label: shellCopy.nav.train,
    icon: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12',
  },
  {
    path: '/workouts',
    // History is a segment of the Workouts tab.
    paths: ['/workouts', '/history'],
    label: shellCopy.nav.workouts,
    icon: 'M5 6h14M5 12h14M5 18h9',
  },
  {
    path: '/stats',
    paths: ['/stats'],
    label: shellCopy.nav.stats,
    icon: 'M5 20V11M12 20V5M19 20v-7',
  },
];

const OTHER_TAB_PATHS = TABS.filter((tab) => tab.path !== '/').flatMap((tab) => tab.paths);

function isActive(tab: Tab, location: string): boolean {
  if (tab.path === '/') {
    // Unknown routes fall back to Train, so Train is active for them too.
    return !OTHER_TAB_PATHS.includes(location);
  }
  return tab.paths.includes(location);
}

/** The path of the tab the location belongs to. */
export function activeTabPath(location: string): string {
  return TABS.find((tab) => isActive(tab, location))?.path ?? '/';
}

export function BottomNav() {
  const [location] = useLocation();

  return (
    <Grid
      as="nav"
      aria-label={shellCopy.nav.label}
      templateColumns="repeat(3, minmax(0, 1fr))"
      h={`calc(64px + ${insetBottom})`}
      pb={insetBottom}
      borderTopWidth="1px"
      borderColor="border"
      bg="bg"
    >
      {TABS.map((tab) => {
        const active = isActive(tab, location);
        return (
          <TabLink
            key={tab.path}
            href={tab.path}
            aria-current={active ? 'page' : undefined}
            display="flex"
            flexDirection="column"
            alignItems="center"
            justifyContent="center"
            gap="1"
            // px, like the bar: a rem minimum outgrows the 64px bar with enlarged text.
            minH="48px"
            fontSize="12px"
            fontWeight="semibold"
            color="fg.muted"
            textDecoration="none"
            _hover={{ textDecoration: 'none' }}
            _currentPage={{ color: 'accent.fg' }}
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
          </TabLink>
        );
      })}
    </Grid>
  );
}
