import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button, Card, Flex, HStack, Text } from '@chakra-ui/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { shellCopy } from '../copy/shell';
import { promptTop } from '../theme/insets';
import { appColumnMaxW } from '../theme/layout';

interface UpdatePromptViewProps {
  needRefresh: boolean;
  onReload: () => void;
  onDismiss: () => void;
  /** The height the prompt takes at the top of the screen; 0 when it goes away. */
  onHeightChange?: (height: number) => void;
}

/**
 * The prompt sits at the top edge and the screens start below it (`--app-inset-top`). At the bottom
 * it would cover Log set or the last rows of a screen, and it can stay up for a whole workout.
 */
export function UpdatePromptView({
  needRefresh,
  onReload,
  onDismiss,
  onHeightChange,
}: UpdatePromptViewProps) {
  const card = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = card.current;
    if (!needRefresh || element === null || onHeightChange === undefined) return;
    const report = () => onHeightChange(element.offsetHeight);
    report();
    const observer = new ResizeObserver(report);
    observer.observe(element);
    return () => {
      observer.disconnect();
      onHeightChange(0);
    };
  }, [needRefresh, onHeightChange]);

  if (!needRefresh) {
    return null;
  }
  return (
    <Card.Root
      ref={card}
      variant="outline"
      size="sm"
      role="status"
      bg="bg.panel"
      borderRadius="2xl"
      position="fixed"
      left="5"
      right="5"
      // With an auto width the max width only binds above 480px viewports, and then the auto
      // margins center the card on the column's 20px gutters, so phones are unchanged.
      mx="auto"
      maxW={`calc(${appColumnMaxW} - 40px)`}
      top={promptTop}
      zIndex="docked"
    >
      <Card.Body>
        {/* One line where it fits (landscape), else the text above the buttons. */}
        <Flex gap="3" align="center" wrap="wrap">
          <Text flex="1 1 auto">{shellCopy.update.line}</Text>
          <HStack gap="3" flex="1 1 240px">
            <Button colorPalette="accent" flex="1" onClick={onReload}>
              {shellCopy.update.reload}
            </Button>
            <Button variant="subtle" colorPalette="gray" flex="1" onClick={onDismiss}>
              {shellCopy.update.later}
            </Button>
          </HStack>
        </Flex>
      </Card.Body>
    </Card.Root>
  );
}

// Calling useRegisterSW registers the worker (injectRegister is off in vite.config.ts).
// A waiting worker only takes over, and the page only reloads, when the user taps Reload.
export default function UpdatePrompt({
  onHeightChange,
}: Pick<UpdatePromptViewProps, 'onHeightChange'>) {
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
      onHeightChange={onHeightChange}
    />
  );
}
