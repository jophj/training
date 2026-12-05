import { Box, Drawer, Flex, Heading, IconButton, Portal, Text } from '@chakra-ui/react';
import { ExerciseSearch } from '../components/ExerciseSearch';
import { CloseIcon } from '../components/icons';
import { exercisesCopy } from '../copy/exercises';
import { historyCopy } from '../copy/history';
import { sessionCopy } from '../copy/session';
import { workoutsCopy } from '../copy/workouts';
import { useBackClose } from '../hooks/useBackClose';
import { insetBottom, insetTop } from '../theme/insets';

export interface ExerciseSearchSheetProps {
  open: boolean;
  /**
   * 'workout' is the saved-workout editor: titled Add exercise, listed ones tagged In workout.
   * 'change' is a past session's card: titled Change exercise, with its own banner.
   */
  mode: 'add' | 'swap' | 'workout' | 'change';
  /** The exercise being replaced (swap banner) or changed (change banner). */
  replacingName?: string;
  /** Sets on the card being changed; 'change' mode only. */
  setCount?: number;
  /** Exercises already listed (in the session, or in the workout in 'workout' mode). */
  sessionExerciseIds: readonly string[];
  /** Failure text shown under the search field. */
  error: string | null;
  onSelect: (exerciseId: string) => void;
  onClose: () => void;
}

/**
 * The full-height Add or Swap exercise sheet around the shared exercise search. Android Back closes
 * it first, without changing the session.
 */
export function ExerciseSearchSheet({
  open,
  mode,
  replacingName,
  setCount = 0,
  sessionExerciseIds,
  error,
  onSelect,
  onClose,
}: ExerciseSearchSheetProps) {
  useBackClose(open, onClose);
  const title =
    mode === 'change'
      ? historyCopy.change.title
      : mode === 'swap'
        ? exercisesCopy.search.titles.swap
        : exercisesCopy.search.titles.add;
  const tagLabel = mode === 'workout' ? workoutsCopy.editor.inWorkout : undefined;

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
                  {title}
                </Heading>
              </Drawer.Title>
            </Drawer.Header>
            <Drawer.Body
              display="flex"
              flexDirection="column"
              gap="3"
              px="4"
              pt="2"
              pb={`calc(${insetBottom} + 16px)`}
              minH="0"
            >
              {mode === 'swap' && replacingName !== undefined ? (
                <Text fontSize="14px" color="fg.muted" overflowWrap="anywhere">
                  {exercisesCopy.search.swapReplacing}{' '}
                  <Box as="b" fontWeight="semibold" color="fg">
                    {replacingName}
                  </Box>{' '}
                  {exercisesCopy.search.swapScope}
                </Text>
              ) : null}
              {mode === 'change' && replacingName !== undefined ? (
                <Text fontSize="14px" color="fg.muted" overflowWrap="anywhere">
                  {historyCopy.change.bannerLead}{' '}
                  <Box as="b" fontWeight="semibold" color="fg">
                    {replacingName}
                  </Box>{' '}
                  {historyCopy.change.bannerTail(setCount)}
                </Text>
              ) : null}
              <Flex direction="column" flex="1" minH="0">
                <ExerciseSearch
                  onSelect={onSelect}
                  sessionExerciseIds={sessionExerciseIds}
                  tagLabel={tagLabel}
                  error={error}
                />
              </Flex>
            </Drawer.Body>
          </Drawer.Content>
        </Drawer.Positioner>
      </Portal>
    </Drawer.Root>
  );
}
