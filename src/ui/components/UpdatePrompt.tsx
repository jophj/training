import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button, Card, HStack, Text } from '@chakra-ui/react';
import { useState } from 'react';
import { shellCopy } from '../copy/shell';

interface UpdatePromptViewProps {
  needRefresh: boolean;
  onReload: () => void;
  onDismiss: () => void;
}

export function UpdatePromptView({ needRefresh, onReload, onDismiss }: UpdatePromptViewProps) {
  if (!needRefresh) {
    return null;
  }
  return (
    <Card.Root
      variant="outline"
      size="sm"
      role="status"
      bg="bg.panel"
      borderRadius="2xl"
      position="fixed"
      left="5"
      right="5"
      bottom="104px"
      zIndex="docked"
    >
      <Card.Body gap="3">
        <Text>{shellCopy.update.line}</Text>
        <HStack gap="3">
          <Button colorPalette="accent" flex="1" onClick={onReload}>
            {shellCopy.update.reload}
          </Button>
          <Button variant="subtle" colorPalette="gray" flex="1" onClick={onDismiss}>
            {shellCopy.update.later}
          </Button>
        </HStack>
      </Card.Body>
    </Card.Root>
  );
}

// Calling useRegisterSW registers the worker (injectRegister is off in vite.config.ts).
// A waiting worker only takes over, and the page only reloads, when the user taps Reload.
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  // Later hides the prompt for this page load; a manual reload shows it again while the
  // worker is still waiting.
  const [dismissed, setDismissed] = useState(false);

  return (
    <UpdatePromptView
      needRefresh={needRefresh && !dismissed}
      onReload={() => {
        void updateServiceWorker(true);
      }}
      onDismiss={() => setDismissed(true)}
    />
  );
}
