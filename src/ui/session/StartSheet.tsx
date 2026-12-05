import {
  chakra,
  Drawer,
  Field,
  Flex,
  Heading,
  IconButton,
  Input,
  Portal,
  Stack,
  Text,
} from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { startSession } from '../../app/commands/startSession';
import { db } from '../../db/schema';
import { recentLabels } from '../../db/sessionRepo';
import { cleanLabel, LABEL_MAX, normalizeKey } from '../../domain/keys';
import { ExerciseSearch } from '../components/ExerciseSearch';
import { CloseIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom, insetTop } from '../theme/insets';

const NO_LABELS: string[] = [];

export interface StartSheetProps {
  open: boolean;
  onClose: () => void;
}

/**
 * The Start sheet: a session label and an exercise search. Nothing is written until a label is
 * confirmed and an exercise is picked; closing the sheet writes nothing.
 */
export function StartSheet({ open, onClose }: StartSheetProps) {
  const [, navigate] = useLocation();
  const [label, setLabel] = useState('');
  const [labelError, setLabelError] = useState(false);
  const [failed, setFailed] = useState(false);
  const labelInput = useRef<HTMLInputElement>(null);
  // The ref closes the gap between a tap and the next render (single-flight).
  const starting = useRef(false);

  useBackClose(open, onClose);
  const recent = useLiveQuery(() => recentLabels(db), [], NO_LABELS);
  const currentKey = normalizeKey(label);

  useEffect(() => {
    if (open) return;
    setLabel('');
    setLabelError(false);
    setFailed(false);
  }, [open]);

  async function onSelect(exerciseId: string) {
    if (starting.current) return;
    if (cleanLabel(label) === '') {
      setLabelError(true);
      setFailed(false);
      labelInput.current?.focus();
      return;
    }
    starting.current = true;
    setLabelError(false);
    setFailed(false);
    try {
      const outcome = await startSession(db, { label, exerciseId });
      if (outcome.kind === 'started' || outcome.kind === 'already_active') {
        navigate('/session');
        onClose();
      } else if (outcome.kind === 'invalid_label') {
        setLabelError(true);
        labelInput.current?.focus();
      } else {
        setFailed(true);
      }
    } finally {
      starting.current = false;
    }
  }

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      placement="bottom"
      size="full"
      lazyMount
      unmountOnExit
    >
      <Portal>
        <Drawer.Backdrop />
        <Drawer.Positioner>
          <Drawer.Content bg="bg" h="100dvh">
            <Drawer.Header display="flex" alignItems="center" gap="2" px="4" pt={insetTop} pb="2">
              <Drawer.CloseTrigger asChild position="static">
                <IconButton
                  variant="ghost"
                  boxSize="12"
                  borderRadius="full"
                  aria-label={sessionCopy.start.close}
                >
                  <CloseIcon />
                </IconButton>
              </Drawer.CloseTrigger>
              <Drawer.Title asChild>
                <Heading as="h2" fontFamily="heading" fontSize="20px" fontWeight="semibold">
                  {sessionCopy.start.title}
                </Heading>
              </Drawer.Title>
            </Drawer.Header>
            <Drawer.Body
              display="flex"
              flexDirection="column"
              px="4"
              pt="2"
              pb={`calc(${insetBottom} + 16px)`}
              minH="0"
            >
              <Stack gap="4" flex="1" minH="0">
                <Field.Root invalid={labelError}>
                  <Field.Label fontSize="13px" color="fg.muted">
                    {sessionCopy.start.labelField}
                  </Field.Label>
                  <Input
                    ref={labelInput}
                    value={label}
                    maxLength={LABEL_MAX}
                    onChange={(event) => setLabel(event.currentTarget.value)}
                    onBlur={() => setLabel((current) => current.trim().replace(/\s+/g, ' '))}
                    placeholder={sessionCopy.start.labelPlaceholder}
                    h="14"
                    px="4"
                    fontSize="16px"
                    borderRadius="2xl"
                    bg="bg.panel"
                    autoComplete="off"
                  />
                  <Field.ErrorText>{sessionCopy.start.labelRequired}</Field.ErrorText>
                </Field.Root>
                {recent.length === 0 ? null : (
                  <Stack gap="2">
                    <Text fontSize="13px" color="fg.muted">
                      {sessionCopy.start.recentLabels}
                    </Text>
                    <Flex gap="2" overflowX="auto" touchAction="pan-x" pb="1">
                      {recent.map((recentLabel) => {
                        const selected = normalizeKey(recentLabel) === currentKey;
                        return (
                          <chakra.button
                            key={recentLabel}
                            type="button"
                            onClick={() => {
                              setLabel(recentLabel);
                              setLabelError(false);
                            }}
                            aria-pressed={selected}
                            flexShrink="0"
                            h="12"
                            px="4"
                            borderRadius="full"
                            borderWidth="1px"
                            borderColor={selected ? 'border.emphasized' : 'border'}
                            bg={selected ? 'bg.muted' : 'bg.panel'}
                            fontSize="16px"
                            fontWeight={selected ? 'semibold' : 'normal'}
                            cursor="pointer"
                            touchAction="manipulation"
                            whiteSpace="nowrap"
                          >
                            {recentLabel}
                          </chakra.button>
                        );
                      })}
                    </Flex>
                  </Stack>
                )}
                <Flex direction="column" flex="1" minH="0">
                  <ExerciseSearch
                    onSelect={(exerciseId) => void onSelect(exerciseId)}
                    error={failed ? sessionCopy.start.failed : null}
                  />
                </Flex>
              </Stack>
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
