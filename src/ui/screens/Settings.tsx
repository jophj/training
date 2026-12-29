import { Box, Button, DataList, Flex, Heading, Link, Stack } from '@chakra-ui/react';
import { Link as RouterLink } from 'wouter';
import { formatDateTime } from '../../domain/time';
import { ChevronRightIcon } from '../components/icons';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { settingsCopy } from '../copy/settings';
import { FAILED, LOADING, useLiveData } from '../data/liveData';
import { useLeave } from '../hooks/useTrackedHashLocation';
import { BackupSection } from '../settings/BackupSection';
import { BodyweightSection } from '../settings/BodyweightSection';
import { DataSection } from '../settings/DataSection';
import { SessionSettingsSection } from '../settings/SessionSettingsSection';
import { StatsSettingsSection } from '../settings/StatsSettingsSection';
import { type SettingsData, settingsQuery } from '../settings/settingsData';
import { insetTop } from '../theme/insets';

function persistedLabel(persisted: boolean | null): string {
  if (persisted === null) {
    return settingsCopy.storage.unknown;
  }
  return persisted ? settingsCopy.storage.yes : settingsCopy.storage.no;
}

/**
 * Every value comes from one live read that is normally preloaded, so the first paint already shows
 * the stored state. Without an answer yet it shows the header alone, never a default that would
 * then change.
 */
export function Settings() {
  const data = useLiveData(settingsQuery);
  const leave = useLeave();
  if (data === FAILED) throw new Error('The settings could not be read.');

  return (
    <Stack as="main" gap="6" px="5" pt={insetTop} pb="5" minH="100dvh">
      <Flex as="header" align="center" justify="space-between">
        <Link
          href="#/"
          onClick={(event) => {
            event.preventDefault();
            leave();
          }}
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

      {data === LOADING ? null : <SettingsSections data={data} />}
    </Stack>
  );
}

function SettingsSections({ data }: { data: SettingsData }) {
  return (
    <>
      <SessionSettingsSection settings={data.session} />

      <BodyweightSection stored={data.bodyweightCentikg} />

      <StatsSettingsSection settings={data.stats} />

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
                aria-label={settingsCopy.exercises.customName(data.customExercises)}
              >
                {data.customExercises}
                <ChevronRightIcon />
              </RouterLink>
            </Button>
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.about.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.about.version}>
            {data.appInfo?.version ?? ''}
          </SettingsRow>
          <SettingsRow label={settingsCopy.about.build}>{data.appInfo?.build ?? ''}</SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.storage.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.storage.persistent}>
            {persistedLabel(data.storage.persisted)}
          </SettingsRow>
          <SettingsRow label={settingsCopy.storage.usage}>
            {data.storage.usageBytes === null
              ? ''
              : settingsCopy.storage.usageMb(data.storage.usageBytes)}
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <SectionCard heading={settingsCopy.data.heading}>
        <DataList.Root orientation="horizontal">
          <SettingsRow label={settingsCopy.data.sessions}>{data.sessions}</SettingsRow>
          <SettingsRow label={settingsCopy.data.sets}>{data.sets}</SettingsRow>
          <SettingsRow label={settingsCopy.data.firstOpened}>
            {data.firstLaunchAt === null ? '' : formatDateTime(data.firstLaunchAt)}
          </SettingsRow>
        </DataList.Root>
      </SectionCard>

      <DataSection />

      <BackupSection />
    </>
  );
}
