import { Box, DataList, Flex, Heading, Link, Stack } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ReactNode, useEffect, useState } from 'react';
import { db } from '../../db/schema';
import { formatDateTime } from '../../domain/time';
import { type AppInfo, getAppInfo } from '../../platform/appInfo';
import { getStorageStatus, type StorageStatus } from '../../platform/storage';
import { SectionCard } from '../components/SectionCard';
import { settingsCopy } from '../copy/settings';
import { DataSection } from '../settings/DataSection';

function persistedLabel(persisted: boolean | null): string {
  if (persisted === null) {
    return settingsCopy.storage.unknown;
  }
  return persisted ? settingsCopy.storage.yes : settingsCopy.storage.no;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DataList.Item justifyContent="space-between" alignItems="center" minH="12">
      <DataList.ItemLabel color="fg">{label}</DataList.ItemLabel>
      <DataList.ItemValue justifyContent="flex-end" textAlign="end">
        {children}
      </DataList.ItemValue>
    </DataList.Item>
  );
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
  const exercises = useLiveQuery(() => db.exercises.count(), []) ?? 0;
  const firstLaunch = useLiveQuery(() => db.meta.get('firstLaunchAt'), []);
  const firstLaunchAt = typeof firstLaunch?.value === 'number' ? firstLaunch.value : null;

  return (
    <Stack as="main" gap="6" px="5" pt="14" pb="5" minH="100dvh">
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

      <SectionCard heading={settingsCopy.about.heading}>
        <DataList.Root orientation="horizontal">
          <Row label={settingsCopy.about.version}>{appInfo?.version ?? ''}</Row>
          <Row label={settingsCopy.about.build}>{appInfo?.build ?? ''}</Row>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.storage.heading}>
        <DataList.Root orientation="horizontal">
          <Row label={settingsCopy.storage.persistent}>
            {persistedLabel(storage?.persisted ?? null)}
          </Row>
          <Row label={settingsCopy.storage.usage}>
            {storage?.usageBytes == null ? '' : settingsCopy.storage.usageMb(storage.usageBytes)}
          </Row>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.data.heading}>
        <DataList.Root orientation="horizontal">
          <Row label={settingsCopy.data.sessions}>{sessions}</Row>
          <Row label={settingsCopy.data.sets}>{sets}</Row>
          <Row label={settingsCopy.data.exercises}>{exercises}</Row>
          <Row label={settingsCopy.data.firstOpened}>
            {firstLaunchAt === null ? '' : formatDateTime(firstLaunchAt)}
          </Row>
        </DataList.Root>
      </SectionCard>

      <DataSection />
    </Stack>
  );
}
