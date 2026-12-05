import { Box, Button, Flex, Text, VisuallyHidden } from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { appRestService } from '../../app/rest/restService';
import { canLengthen, formatMmSs } from '../../domain/session/restTimer';
import { hapticRestEnd } from '../../platform/haptics';
import { restCopy } from '../copy/rest';
import { useRestAlertStatus } from '../hooks/useRestAlertStatus';
import type { RestTimerState } from '../hooks/useRestTimer';
import { insetBottom } from '../theme/insets';
import { RestOffer } from './RestOffer';

const STEP_MS = 30_000;
// A crossing seen later than this after endsAt is a wake-up after the fact, not a live crossing.
const LIVE_CROSSING_MS = 2000;

/**
 * The rest bar pinned below the /session scroller. Running: label over a m:ss countdown with -30s,
 * +30s and Skip. After the end: "Rest over" over a counting-up time with Hide. It renders only
 * while a rest runs or within ten minutes after it ended.
 *
 * The end vibrates once, and only when this component watched the same rest cross its end while
 * the page was visible and no native alert is pending for it. A bar that mounts on an ended rest, a wake long after the end and a
 * -30s that moves the end to now (a different endsAt) all stay silent.
 */
export function RestBar({ state }: { state: RestTimerState }) {
  const { phase, row, now } = state;
  const endsAt = row?.endsAt ?? null;
  const [announcement, setAnnouncement] = useState('');
  const previous = useRef<{ kind: string; endsAt: number | null } | null>(null);
  const firedFor = useRef<number | null>(null);
  const alertStatus = useRestAlertStatus();

  useEffect(() => {
    const before = previous.current;
    previous.current = { kind: phase.kind, endsAt };
    if (phase.kind === 'running') {
      setAnnouncement('');
      return;
    }
    if (
      phase.kind === 'over' &&
      before !== null &&
      before.kind === 'running' &&
      before.endsAt === endsAt &&
      endsAt !== null &&
      firedFor.current !== endsAt &&
      now - endsAt < LIVE_CROSSING_MS &&
      document.visibilityState === 'visible'
    ) {
      firedFor.current = endsAt;
      // A pending native alert vibrates the phone itself; the app adds no vibration of its own.
      if (appRestService.alertMode() !== 'native') hapticRestEnd();
      setAnnouncement(restCopy.ended);
    }
  }, [phase.kind, endsAt, now]);

  if (phase.kind === 'hidden' || row === null) return null;
  const running = phase.kind === 'running';
  const time = running
    ? formatMmSs(phase.displaySeconds)
    : restCopy.over(formatMmSs(phase.overSeconds));

  return (
    <Box
      as="section"
      aria-label={restCopy.region}
      flexShrink="0"
      w="full"
      bg="bg.panel"
      borderTopWidth="1px"
      borderColor="border"
      px="4"
      pt="2"
      pb={`calc(${insetBottom} + 8px)`}
    >
      <RestOffer sessionId={row.sessionId} status={alertStatus} restKey={row.setId} />
      <Flex align="center" gap="2" h="56px">
        <Box flex="1" minW="0">
          <Text fontSize="13px" color="fg.muted">
            {running ? restCopy.label : restCopy.overLabel}
          </Text>
          <Text
            role="timer"
            fontFamily="heading"
            fontSize="34px"
            fontWeight="semibold"
            lineHeight="1"
            color="fg"
          >
            {time}
          </Text>
        </Box>
        {running ? (
          <>
            <Button
              type="button"
              colorPalette="gray"
              variant="subtle"
              size="xl"
              px="3"
              aria-label={restCopy.shortenLabel}
              onClick={() => void appRestService.adjust(-STEP_MS)}
            >
              {restCopy.shorten}
            </Button>
            <Button
              type="button"
              colorPalette="gray"
              variant="subtle"
              size="xl"
              px="3"
              aria-label={restCopy.lengthenLabel}
              disabled={!canLengthen(row, now)}
              onClick={() => void appRestService.adjust(STEP_MS)}
            >
              {restCopy.lengthen}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="xl"
              px="3"
              aria-label={restCopy.skipLabel}
              onClick={() => void appRestService.skip()}
            >
              {restCopy.skip}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            size="xl"
            px="3"
            aria-label={restCopy.hideLabel}
            onClick={() => void appRestService.hide()}
          >
            {restCopy.hide}
          </Button>
        )}
      </Flex>
      <VisuallyHidden aria-live="polite">{announcement}</VisuallyHidden>
    </Box>
  );
}
