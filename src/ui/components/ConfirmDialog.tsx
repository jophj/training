import { Button, Dialog, Flex, Portal, Stack, Text } from '@chakra-ui/react';
import { useEffect, useRef, useState } from 'react';
import { useBackClose } from '../hooks/useBackClose';
import { actionRow, dialogAction } from '../theme/actions';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  cancelLabel: string;
  confirmLabel: string;
  /** accent for the neutral Finish confirmation, danger for anything that deletes. */
  tone: 'accent' | 'danger';
  onConfirm: () => Promise<void> | void;
  /** Back, the backdrop and the secondary button all call this and change nothing. */
  onCancel: () => void;
  /** An optional third choice above the two main buttons (the stale-session dialog). */
  extraAction?: { label: string; tone: 'neutral' | 'danger'; onClick: () => void };
  /** Inline failure text shown above the buttons. */
  error?: string | null;
}

/**
 * A confirmation dialog: a secondary button, a primary button and an optional extra action. The
 * primary button is single-flight (a second tap while the first is running does nothing), and
 * Android Back closes the dialog like the secondary button (PLAT-03).
 */
export function ConfirmDialog({
  open,
  title,
  body,
  cancelLabel,
  confirmLabel,
  tone,
  onConfirm,
  onCancel,
  extraAction,
  error,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  // The ref closes the gap between a tap and the next render.
  const running = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useBackClose(open, onCancel);

  async function confirm() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onCancel();
      }}
      role={tone === 'danger' ? 'alertdialog' : 'dialog'}
      placement="center"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner px="4">
          <Dialog.Content bg="bg.panel" borderRadius="2xl" p="4" gap="4" w="full" maxW="sm">
            <Dialog.Header p="0">
              <Dialog.Title asChild>
                <Text
                  as="h2"
                  fontFamily="heading"
                  fontSize="20px"
                  fontWeight="semibold"
                  overflowWrap="anywhere"
                >
                  {title}
                </Text>
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body p="0">
              <Dialog.Description asChild>
                <Text fontSize="16px" color="fg.muted" overflowWrap="anywhere">
                  {body}
                </Text>
              </Dialog.Description>
              {error ? (
                <Text role="alert" fontSize="14px" color="danger.fg" mt="3">
                  {error}
                </Text>
              ) : null}
            </Dialog.Body>
            <Dialog.Footer p="0" display="block">
              <Stack gap="2">
                {extraAction ? (
                  <Button
                    type="button"
                    variant="outline"
                    colorPalette={extraAction.tone === 'danger' ? 'danger' : 'gray'}
                    {...dialogAction}
                    w="full"
                    onClick={extraAction.onClick}
                  >
                    {extraAction.label}
                  </Button>
                ) : null}
                <Flex {...actionRow}>
                  <Button
                    type="button"
                    variant="outline"
                    colorPalette="gray"
                    {...dialogAction}
                    onClick={onCancel}
                  >
                    {cancelLabel}
                  </Button>
                  <Button
                    type="button"
                    colorPalette={tone}
                    {...dialogAction}
                    disabled={busy}
                    onClick={() => void confirm()}
                  >
                    {confirmLabel}
                  </Button>
                </Flex>
              </Stack>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
