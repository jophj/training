import { Button, Flex, IconButton, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRef } from 'react';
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

/**
 * The one-time offers above the rest timer: notification permission first, nothing else is asked
 * of the user while logging. Permission is only ever requested from the tap on "Turn on alerts";
 * once the offer was answered or dismissed its device-local flag keeps it from coming back.
 */
export function RestOffer({
  sessionId,
  status,
}: {
  sessionId: string;
  status: RestAlertStatus | null;
}) {
  // undefined while the flags load, so no offer flashes before they are known.
  const flags = useLiveQuery(readFlags, []);
  const busy = useRef(false);

  if (flags === undefined || status === null) return null;

  const showPermission = status.display === 'prompt' && !flags.permission;
  if (!showPermission) return null;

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

  const turnOn = () =>
    once(async () => {
      const answer = await restAlerts.requestPermission();
      await setFlag('restPermissionOfferDone');
      await appRestService.refreshAlertStatus();
      // The rest that is running right now gets its alert at once.
      if (answer === 'granted') await appRestService.reconcile(sessionId);
    });

  const dismiss = () => once(() => setFlag('restPermissionOfferDone'));

  return (
    <Flex align="center" gap="2" pb="2" mb="2" borderBottomWidth="1px" borderColor="border">
      <Text flex="1" minW="0" fontSize="13px" color="fg.muted" lineClamp="2">
        {restCopy.offer.permission}
      </Text>
      <Button
        type="button"
        colorPalette="gray"
        variant="subtle"
        size="xl"
        px="3"
        onClick={() => void turnOn()}
      >
        {restCopy.offer.turnOn}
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
