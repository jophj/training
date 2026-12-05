import { Button, Flex, IconButton, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { appRestService } from '../../app/rest/restService';
import { db, type MetaKey } from '../../db/schema';
import { type RestAlertStatus, restAlerts } from '../../platform/restAlerts';
import { CloseIcon } from '../components/icons';
import { restCopy } from '../copy/rest';

interface OfferFlags {
  permission: boolean;
  exact: boolean;
}

async function readFlags(): Promise<OfferFlags> {
  const [permission, exact] = await Promise.all([
    db.meta.get('restPermissionOfferDone'),
    db.meta.get('restExactOfferDone'),
  ]);
  return { permission: permission !== undefined, exact: exact !== undefined };
}

async function setFlag(key: MetaKey): Promise<void> {
  try {
    await db.meta.put({ key, value: true });
  } catch (error) {
    // The offer may show once more after a failed write; nothing worse.
    console.warn(
      'The rest alert offer could not be saved:',
      error instanceof Error ? error.name : 'Error',
    );
  }
}

type OfferKind = 'permission' | 'exact';

/**
 * The one-time offers above the rest timer: notification permission first, then the exact-alarm
 * setting, one at a time. Nothing is asked of the user while logging: permission is only requested
 * from the tap on "Turn on alerts", the alarm screen only opens from "Open settings", and once an
 * offer was answered or dismissed its device-local flag keeps it from coming back.
 *
 * `restKey` names the rest the bar is showing. When permission was granted from the offer during a
 * rest, the exact-alarm offer waits for the next one instead of following straight away.
 */
export function RestOffer({
  sessionId,
  status,
  restKey,
}: {
  sessionId: string;
  status: RestAlertStatus | null;
  restKey?: string;
}) {
  // undefined while the flags load, so no offer flashes before they are known.
  const flags = useLiveQuery(readFlags, []);
  const busy = useRef(false);
  const [grantedDuring, setGrantedDuring] = useState<{ key: string | undefined } | null>(null);

  if (flags === undefined || status === null) return null;

  let kind: OfferKind | null = null;
  if (status.display === 'prompt' && !flags.permission) {
    kind = 'permission';
  } else if (
    status.display === 'granted' &&
    status.exact === 'denied' &&
    !flags.exact &&
    !(grantedDuring !== null && grantedDuring.key === restKey)
  ) {
    kind = 'exact';
  }
  if (kind === null) return null;

  const offer: OfferKind = kind;
  const flagKey: MetaKey =
    offer === 'permission' ? 'restPermissionOfferDone' : 'restExactOfferDone';

  // Taps are single-flight: a second tap while the first is working does nothing.
  async function once(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  }

  const act = () =>
    once(async () => {
      if (offer === 'permission') {
        const answer = await restAlerts.requestPermission();
        await setFlag(flagKey);
        if (answer === 'granted') setGrantedDuring({ key: restKey });
        await appRestService.refreshAlertStatus();
        // The rest that is running right now gets its alert at once.
        if (answer === 'granted') await appRestService.reconcile(sessionId);
      } else {
        await restAlerts.openExactAlarmSettings();
        await setFlag(flagKey);
        await appRestService.refreshAlertStatus();
      }
    });

  const dismiss = () => once(() => setFlag(flagKey));

  return (
    <Flex align="center" gap="2" pb="2" mb="2" borderBottomWidth="1px" borderColor="border">
      <Text flex="1" minW="0" fontSize="13px" color="fg.muted" lineClamp="2">
        {offer === 'permission' ? restCopy.offer.permission : restCopy.offer.exact}
      </Text>
      <Button
        type="button"
        colorPalette="gray"
        variant="subtle"
        size="xl"
        px="3"
        aria-label={offer === 'exact' ? restCopy.offer.openSettingsLabel : undefined}
        onClick={() => void act()}
      >
        {offer === 'permission' ? restCopy.offer.turnOn : restCopy.offer.openSettings}
      </Button>
      <IconButton
        type="button"
        variant="ghost"
        size="xl"
        color="fg.muted"
        aria-label={restCopy.offer.dismiss}
        onClick={() => void dismiss()}
      >
        <CloseIcon />
      </IconButton>
    </Flex>
  );
}
