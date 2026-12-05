import { Button, DataList, Flex, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/schema';
import { formatKg } from '../../domain/units';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { bodyweightCopy, formatEntryDate } from '../copy/bodyweight';
import { BodyweightSheet } from '../session/BodyweightSheet';

/**
 * The Settings "Bodyweight" card: the latest entry with an Update or Enter button that opens the
 * Bodyweight sheet. Entries come from a live read, so every change shows at once.
 */
export function BodyweightSection() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const entries = useLiveQuery(
    () => db.bodyweights.orderBy('measuredAt').reverse().limit(5).toArray(),
    [],
  );
  const latest = entries?.[0] ?? null;

  return (
    <SectionCard heading={bodyweightCopy.section}>
      <DataList.Root orientation="horizontal">
        <SettingsRow label={bodyweightCopy.latest}>
          <Flex align="center" justify="flex-end" gap="2" wrap="wrap">
            <Text>
              {latest === null
                ? bodyweightCopy.notSet
                : bodyweightCopy.latestValue(
                    formatKg(latest.weightCentikg),
                    formatEntryDate(latest.measuredAt),
                  )}
            </Text>
            <Button
              type="button"
              variant="subtle"
              colorPalette="gray"
              minH="12"
              px="3"
              aria-label={latest === null ? bodyweightCopy.enterLabel : bodyweightCopy.updateLabel}
              onClick={() => setSheetOpen(true)}
            >
              {latest === null ? bodyweightCopy.enter : bodyweightCopy.update}
            </Button>
          </Flex>
        </SettingsRow>
      </DataList.Root>
      <BodyweightSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        latestCentikg={latest?.weightCentikg ?? null}
      />
    </SectionCard>
  );
}
