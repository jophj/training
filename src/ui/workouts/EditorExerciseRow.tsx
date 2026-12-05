import { Flex, IconButton, Stack, Text } from '@chakra-ui/react';
import type { Ref } from 'react';
import { ArrowDownIcon, ArrowUpIcon, CloseIcon } from '../components/icons';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';

export type RowButton = 'up' | 'down' | 'remove';

export interface EditorExerciseRowProps {
  name: string;
  /** '{Equipment} · {Muscle}'; null for an exercise that no longer exists (no meta line). */
  meta: string | null;
  index: number;
  total: number;
  /** A pick of an exercise already listed outlines its row until the next edit. */
  highlighted: boolean;
  onMove: (direction: 'up' | 'down') => void;
  onRemove: () => void;
  /** One ref callback per button so the editor can place focus after a move or remove. */
  buttonRefs: Record<RowButton, Ref<HTMLButtonElement>>;
  /** The row itself, for scrolling a duplicate pick into view. */
  rowRef?: Ref<HTMLDivElement>;
}

/**
 * One exercise of the workout being edited: name over meta, then Move up, Move down and Remove as
 * 48px ghost buttons. Move up is disabled on the first row and Move down on the last. Nothing here
 * writes; the editor only changes its draft.
 */
export function EditorExerciseRow({
  name,
  meta,
  index,
  total,
  highlighted,
  onMove,
  onRemove,
  buttonRefs,
  rowRef,
}: EditorExerciseRowProps) {
  return (
    <Flex
      ref={rowRef}
      data-editor-row=""
      data-highlighted={highlighted ? '' : undefined}
      bg="bg.panel"
      borderRadius="2xl"
      pl="4"
      pr="1"
      py="2"
      minH="16"
      align="center"
      gap="2"
      outlineWidth={highlighted ? '1px' : '0'}
      outlineStyle="solid"
      outlineColor="border.emphasized"
    >
      <Stack gap="1" flex="1" minW="0">
        <Text fontSize="16px" fontWeight="semibold" overflowWrap="anywhere" lineClamp="2">
          {name}
        </Text>
        {meta === null ? null : (
          <Text fontSize="13px" color="fg.muted" truncate>
            {meta}
          </Text>
        )}
      </Stack>
      <IconButton
        ref={buttonRefs.up}
        type="button"
        variant="ghost"
        color="fg.muted"
        boxSize="12"
        borderRadius="full"
        flexShrink="0"
        aria-label={sessionCopy.reorder.moveUp(name)}
        disabled={index === 0}
        onClick={() => onMove('up')}
      >
        <ArrowUpIcon />
      </IconButton>
      <IconButton
        ref={buttonRefs.down}
        type="button"
        variant="ghost"
        color="fg.muted"
        boxSize="12"
        borderRadius="full"
        flexShrink="0"
        aria-label={sessionCopy.reorder.moveDown(name)}
        disabled={index === total - 1}
        onClick={() => onMove('down')}
      >
        <ArrowDownIcon />
      </IconButton>
      <IconButton
        ref={buttonRefs.remove}
        type="button"
        variant="ghost"
        color="fg.muted"
        boxSize="12"
        borderRadius="full"
        flexShrink="0"
        aria-label={workoutsCopy.editor.remove(name)}
        onClick={onRemove}
      >
        <CloseIcon />
      </IconButton>
    </Flex>
  );
}
