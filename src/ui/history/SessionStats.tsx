import { Grid, Heading, Stack, Text } from '@chakra-ui/react';
import type { SessionFigures } from '../../domain/history/figures';
import { wholeKg } from '../../domain/stats/volume';
import { formatDuration, formatStatDuration, historyCopy } from '../copy/history';
import { formatVolumeKg } from '../copy/volume';

function Stat({ value, caption, label }: { value: string; caption: string; label: string }) {
  return (
    <Stack gap="1" role="group" aria-label={label} minW="0">
      <Heading
        as="p"
        fontFamily="heading"
        fontSize="20px"
        fontWeight="semibold"
        color="fg"
        whiteSpace="nowrap"
      >
        {value}
      </Heading>
      <Text fontSize="13px" color="fg.muted">
        {caption}
      </Text>
    </Stack>
  );
}

/** The three figures of a session: volume, working sets and duration. Shared by Train and History. */
export function SessionStats({ figures }: { figures: SessionFigures }) {
  const volume = formatVolumeKg(wholeKg(figures.volumeCentikg));
  return (
    <Grid templateColumns="repeat(3, minmax(0, 1fr))" columnGap="2">
      <Stat
        value={volume}
        caption={historyCopy.stats.volumeCaption}
        label={historyCopy.stats.volumeLabel(volume)}
      />
      <Stat
        value={`${figures.workingSets}`}
        caption={historyCopy.stats.setsCaption(figures.workingSets)}
        label={historyCopy.stats.setsLabel(figures.workingSets)}
      />
      <Stat
        value={formatStatDuration(figures.durationMinutes)}
        caption={historyCopy.stats.minCaption}
        label={historyCopy.stats.durationLabel(formatDuration(figures.durationMinutes))}
      />
    </Grid>
  );
}
