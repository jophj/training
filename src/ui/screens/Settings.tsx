import { Box, Button, DataList, Flex, Heading, Link, Stack } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'wouter';
import { loadCustomExercises } from '../../db/exerciseRepo';
import { db } from '../../db/schema';
import { formatDateTime } from '../../domain/time';
import { type AppInfo, getAppInfo } from '../../platform/appInfo';
import { getStorageStatus, type StorageStatus } from '../../platform/storage';
import { ChevronRightIcon } from '../components/icons';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';
import { BackupSection } from '../settings/BackupSection';
import { BodyweightSection } from '../settings/BodyweightSection';
import { DataSection } from '../settings/DataSection';
import { SessionSettingsSection } from '../settings/SessionSettingsSection';
import { StatsSettingsSection } from '../settings/StatsSettingsSection';
import { insetTop } from '../theme/insets';

function persistedLabel(persisted: boolean | null): string {
  if (persisted === null) {
    return settingsCopy.storage.unknown;
  }
  return persisted ? settingsCopy.storage.yes : settingsCopy.storage.no;
}

export function Settings() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [storage, setStorage] = useState<StorageStatus | null>(null);

  useEffect(() => {
    let active = true;
    getAppInfo().then((info) => {
      if (active) setAppInfo(info);
    });
    getStorageStatus().then((status) => {
      if (active) setStorage(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const sessions = useLiveQuery(() => db.sessions.count(), []) ?? 0;
  const sets = useLiveQuery(() => db.sets.count(), []) ?? 0;
  // The same read as the list behind the link, so the count and the rows cannot disagree.
  const exercises = useLiveQuery(async () => (await loadCustomExercises(db)).length, []) ?? 0;
  const firstLaunch = useLiveQuery(() => db.meta.get('firstLaunchAt'), []);
  const firstLaunchAt = typeof firstLaunch?.value === 'number' ? firstLaunch.value : null;

  return (
    <Stack as="main" gap="6" px="5" pt={insetTop} pb="5" minH="100dvh">
      <Flex as="header" align="center" justify="space-between">
        <Link
          href="#/"
          aria-label={settingsCopy.backLabel}
          display="inline-flex"
          alignItems="center"
          justifyContent="center"
          boxSize="12"
          color="fg"
          borderRadius="full"
        >
          <svg
            role="img"
            aria-label={settingsCopy.backLabel}
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <Heading
          as="h1"
          fontFamily="heading"
          fontSize="34px"
          fontWeight="bold"
          letterSpacing="-0.02em"
          lineHeight="1.1"
        >
          {settingsCopy.title}
        </Heading>
        <Box boxSize="12" aria-hidden="true" />
      </Flex>

      <SessionSettingsSection />

      <BodyweightSection />

      <StatsSettingsSection />

      <SectionCard heading={settingsCopy.exercises.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.exercises.customRow}>
            <Button
              asChild
              colorPalette="gray"
              variant="subtle"
              minH="12"
              px="4"
              fontSize="16px"
              fontWeight="semibold"
            >
              <RouterLink
                href="/settings/exercises"
                aria-label={settingsCopy.exercises.customName(exercises)}
              >
                {exercises}
                <ChevronRightIcon />
              </RouterLink>
            </Button>
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.about.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.about.version}>{appInfo?.version ?? ''}</SettingsRow>
          <SettingsRow label={settingsCopy.about.build}>{appInfo?.build ?? ''}</SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.storage.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.storage.persistent}>
            {persistedLabel(storage?.persisted ?? null)}
          </SettingsRow>
          <SettingsRow label={settingsCopy.storage.usage}>
            {storage?.usageBytes == null ? '' : settingsCopy.storage.usageMb(storage.usageBytes)}
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.data.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.data.sessions}>{sessions}</SettingsRow>
          <SettingsRow label={settingsCopy.data.sets}>{sets}</SettingsRow>
          <SettingsRow label={settingsCopy.data.firstOpened}>
            {firstLaunchAt === null ? '' : formatDateTime(firstLaunchAt)}
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <DataSection />

      <BackupSection />
    </Stack>
  );
}
