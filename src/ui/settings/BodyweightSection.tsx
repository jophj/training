import { Box, Button, DataList, Flex, IconButton, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { deleteBodyweight } from '../../app/commands/bodyweight';
import { type Bodyweight, db } from '../../db/schema';
import { formatKg } from '../../domain/units';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TrashIcon } from '../components/icons';
import { SectionCard } from '../components/SectionCard';
import { SettingsRow } from '../components/SettingsRow';
import { bodyweightCopy, formatEntryDate } from '../copy/bodyweight';
import { BodyweightSheet } from '../session/BodyweightSheet';

/**
 * The Settings "Bodyweight" card: the latest entry with an Update or Enter button that opens the
 * Bodyweight sheet, and the 5 newest entries each with a delete button that asks first. Entries
 * come from a live read, so every change, and every volume figure built on them, shows at once.
 */
export function BodyweightSection() {
  const [sheetOpen, setSheetOpen] = useState(false);
  // The entry being deleted stays set while the dialog closes, so its text does not blank out.
  const [target, setTarget] = useState<Bodyweight | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const entries = useLiveQuery(
    () => db.bodyweights.orderBy('measuredAt').reverse().limit(5).toArray(),
    [],
  );
  const latest = entries?.[0] ?? null;

  function askDelete(entry: Bodyweight) {
    setTarget(entry);
    setDeleteFailed(false);
    setConfirmOpen(true);
  }

  async function confirmDelete() {
    if (target === null) return;
    const outcome = await deleteBodyweight(db, target.id);
    if (outcome === 'deleted') {
      void requestBackup('settings-change');
      setConfirmOpen(false);
    } else {
      setDeleteFailed(true);
    }
  }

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

      <Stack gap="0">
        <Text
          fontSize="13px"
          color="fg.muted"
          textTransform="uppercase"
          letterSpacing="0.04em"
          pb="1"
        >
          {bodyweightCopy.recent}
        </Text>
        {entries === undefined || entries.length > 0 ? (
          <Box as="ul" listStyleType="none" m="0" p="0">
            {(entries ?? []).map((entry, index) => {
              const kg = formatKg(entry.weightCentikg);
              const date = formatEntryDate(entry.measuredAt);
              return (
                <Flex
                  as="li"
                  key={entry.id}
                  align="center"
                  gap="2"
                  minH="12"
                  borderTopWidth={index === 0 ? '0' : '1px'}
                  borderColor="border"
                >
                  <Text flex="1" minW="0" fontSize="16px" fontWeight="semibold">
                    {bodyweightCopy.entryKg(kg)}
                  </Text>
                  <Text fontSize="13px" color="fg.muted">
                    {date}
                  </Text>
                  <IconButton
                    type="button"
                    variant="ghost"
                    boxSize="12"
                    borderRadius="full"
                    flexShrink="0"
                    color="fg.muted"
                    aria-label={bodyweightCopy.deleteLabel(kg, date)}
                    onClick={() => askDelete(entry)}
                  >
                    <TrashIcon />
                  </IconButton>
                </Flex>
              );
            })}
          </Box>
        ) : (
          <Text fontSize="16px" color="fg.muted">
            {bodyweightCopy.empty}
          </Text>
        )}
      </Stack>

      <ConfirmDialog
        open={confirmOpen}
        title={bodyweightCopy.deleteDialog.title}
        body={
          target === null
            ? ''
            : bodyweightCopy.deleteDialog.body(
                formatKg(target.weightCentikg),
                formatEntryDate(target.measuredAt),
              )
        }
        cancelLabel={bodyweightCopy.deleteDialog.keep}
        confirmLabel={bodyweightCopy.deleteDialog.confirm}
        tone="danger"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
        error={deleteFailed ? bodyweightCopy.deleteDialog.failed : null}
      />
      <BodyweightSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        latestCentikg={latest?.weightCentikg ?? null}
      />
    </SectionCard>
  );
}
