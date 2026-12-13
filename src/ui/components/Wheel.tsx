import { Box } from '@chakra-ui/react';
import {
  forwardRef,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { hapticGestureEnd, hapticGestureStart, hapticTick } from '../../platform/haptics';

/** Height of one wheel item in integer CSS pixels. Scroll positions are multiples of this. */
export const WHEEL_PITCH = 56;

// Without scrollend, a wheel counts as settled after this long without a scroll event.
const SCROLL_DEBOUNCE_MS = 100;
// Safety net: a wheel with no scroll event for this long is settled, whatever else is missing.
const SAFETY_MS = 400;
const PAGE_STEP = 10;

export type WheelHandle = {
  /**
   * Resolves with the index the wheel rests on. A wheel that is moving (or has a finger on it)
   * resolves only after it has settled, so a value that is still settling is never returned.
   */
  readSettled(): Promise<number>;
  isMoving(): boolean;
};

export type WheelProps = {
  /** Column label above the wheel (shown uppercase). */
  label: string;
  /** Accessible name of the spinbutton. */
  ariaName: string;
  count: number;
  initialIndex: number;
  /** Let native scrolling pass intermediate snap points during a fling. */
  allowMomentum?: boolean;
  /** Text of the item at an index. */
  format: (index: number) => string;
  /** aria-valuetext at an index ('82.5 kg'). */
  valueText: (index: number) => string;
  /** aria-valuenow/min/max number at an index; defaults to the index itself. */
  numeric?: (index: number) => number;
  onIndexChange?: (index: number) => void;
  onMovingChange?: (moving: boolean) => void;
};

function readIndex(el: HTMLElement, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.round(el.scrollTop / WHEEL_PITCH)));
}

function visibleRows(): number {
  return typeof window !== 'undefined' && window.innerHeight < 700 ? 3 : 5;
}

const WheelImpl = forwardRef<WheelHandle, WheelProps>(function Wheel(
  {
    label,
    ariaName,
    count,
    initialIndex,
    allowMomentum = false,
    format,
    valueText,
    numeric = identity,
    onIndexChange,
    onMovingChange,
  },
  handleRef,
) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rows = useState(visibleRows)[0];
  const padding = ((rows - 1) / 2) * WHEEL_PITCH;
  const startIndex = Math.min(count - 1, Math.max(0, initialIndex));

  // Latest props for the long-lived native listeners.
  const latest = useRef({ count, valueText, numeric, onIndexChange, onMovingChange });
  latest.current = { count, valueText, numeric, onIndexChange, onMovingChange };

  // Motion state lives in refs: scrolling never causes a React render.
  const state = useRef({
    current: startIndex,
    moving: false,
    finger: false,
    endedWhileDown: false,
    gesture: false,
    waiters: [] as Array<() => void>,
    debounce: undefined as ReturnType<typeof setTimeout> | undefined,
    safety: undefined as ReturnType<typeof setTimeout> | undefined,
    idle: () => {},
  });

  // Plain elements, styled once by the scroller: the kg wheel has 2001 items.
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: the item list is fixed and never reordered
          key={index}
          data-item={index}
          aria-hidden="true"
        >
          {format(index)}
        </div>
      )),
    [count, format],
  );

  useImperativeHandle(
    handleRef,
    () => ({
      readSettled() {
        const el = scrollerRef.current;
        const s = state.current;
        if (!el) {
          return Promise.resolve(s.current);
        }
        if (!s.moving && !s.finger) {
          return Promise.resolve(readIndex(el, latest.current.count));
        }
        return new Promise<number>((resolve) => {
          s.waiters.push(() => resolve(readIndex(el, latest.current.count)));
          // A wheel that never reports an end still settles once it has been silent for a while.
          if (s.safety === undefined) {
            s.safety = setTimeout(() => {
              s.finger = false;
              s.idle();
            }, SAFETY_MS);
          }
        });
      },
      isMoving: () => state.current.moving || state.current.finger,
    }),
    [],
  );

  // Paint the centred item, the aria values and the initial position before the first paint.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    state.current.current = startIndex;
    el.scrollTop = startIndex * WHEEL_PITCH;
    paint(el, startIndex, latest.current);
  }, [startIndex]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    const s = state.current;
    const hasScrollEnd = 'onscrollend' in window;

    function clearTimers() {
      clearTimeout(s.debounce);
      clearTimeout(s.safety);
      s.debounce = undefined;
      s.safety = undefined;
    }

    function flush() {
      if (!s.moving && !s.finger) {
        for (const waiter of s.waiters.splice(0)) {
          waiter();
        }
      }
    }

    function startGesture() {
      if (!s.gesture) {
        s.gesture = true;
        hapticGestureStart();
      }
    }

    function idle() {
      clearTimers();
      s.endedWhileDown = false;
      if (s.gesture) {
        s.gesture = false;
        hapticGestureEnd();
      }
      if (s.moving) {
        s.moving = false;
        latest.current.onMovingChange?.(false);
      }
      flush();
    }
    s.idle = idle;

    function onScroll() {
      const el2 = el as HTMLElement;
      if (!s.moving && !s.finger && Math.abs(el2.scrollTop - s.current * WHEEL_PITCH) < 0.5) {
        // The scroll event of an assignment that is already at rest: not a movement.
        return;
      }
      s.endedWhileDown = false;
      if (!s.moving) {
        s.moving = true;
        startGesture();
        latest.current.onMovingChange?.(true);
      }
      const index = readIndex(el2, latest.current.count);
      if (index !== s.current) {
        s.current = index;
        paint(el2, index, latest.current);
        hapticTick();
        latest.current.onIndexChange?.(index);
      }
      clearTimeout(s.safety);
      s.safety = setTimeout(() => {
        s.finger = false;
        idle();
      }, SAFETY_MS);
      if (!hasScrollEnd) {
        clearTimeout(s.debounce);
        s.debounce = setTimeout(() => {
          if (!s.finger) {
            idle();
          }
        }, SCROLL_DEBOUNCE_MS);
      }
    }

    function onScrollEnd() {
      if (s.finger) {
        s.endedWhileDown = true;
        return;
      }
      idle();
    }

    function onTouchStart() {
      s.finger = true;
      startGesture();
    }

    function onTouchEnd() {
      s.finger = false;
      if (!s.moving || s.endedWhileDown) {
        // A tap without scrolling, or the scroll had already ended while the finger was down.
        idle();
      } else if (!hasScrollEnd) {
        clearTimeout(s.debounce);
        s.debounce = setTimeout(idle, SCROLL_DEBOUNCE_MS);
      }
    }

    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('scrollend', onScrollEnd);
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('scrollend', onScrollEnd);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      clearTimers();
      s.finger = false;
      s.moving = false;
      // Release anyone still awaiting a reading: the wheel is gone.
      for (const waiter of s.waiters.splice(0)) {
        waiter();
      }
    };
  }, []);

  function moveBy(delta: number) {
    const el = scrollerRef.current;
    if (!el) {
      return;
    }
    const target = Math.min(count - 1, Math.max(0, readIndex(el, count) + delta));
    el.scrollTo({ top: target * WHEEL_PITCH, behavior: 'instant' });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    switch (event.key) {
      case 'ArrowUp':
        moveBy(1);
        break;
      case 'ArrowDown':
        moveBy(-1);
        break;
      case 'PageUp':
        moveBy(PAGE_STEP);
        break;
      case 'PageDown':
        moveBy(-PAGE_STEP);
        break;
      case 'Home':
        moveBy(-count);
        break;
      case 'End':
        moveBy(count);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  // A tap on a visible neighbour scrolls to it; a tap on the centred value does nothing.
  function onClick(event: MouseEvent<HTMLDivElement>) {
    const el = scrollerRef.current;
    const item = (event.target as HTMLElement).closest<HTMLElement>('[data-item]');
    if (!el || !item) {
      return;
    }
    const index = Number(item.dataset.item);
    if (index === readIndex(el, count)) {
      return;
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: index * WHEEL_PITCH, behavior: reduced ? 'instant' : 'smooth' });
  }

  const fade = `linear-gradient(to bottom, transparent 0, #000 ${padding}px, #000 calc(100% - ${padding}px), transparent 100%)`;

  return (
    <Box minW="0" containerType="inline-size">
      <Box
        h="24px"
        display="flex"
        alignItems="center"
        justifyContent="center"
        fontSize="13px"
        textTransform="uppercase"
        letterSpacing="0.08em"
        color="fg.muted"
        aria-hidden="true"
      >
        {label}
      </Box>
      <Box
        ref={scrollerRef}
        role="spinbutton"
        tabIndex={0}
        aria-label={ariaName}
        aria-valuemin={numeric(0)}
        aria-valuemax={numeric(count - 1)}
        h={`${rows * WHEEL_PITCH}px`}
        overflowY="auto"
        overflowX="hidden"
        scrollSnapType="y mandatory"
        overscrollBehavior="contain"
        touchAction="pan-y"
        scrollbarWidth="none"
        userSelect="none"
        py={`${padding}px`}
        position="relative"
        fontFamily="heading"
        fontVariantNumeric="tabular-nums"
        outline="none"
        onKeyDown={onKeyDown}
        onClick={onClick}
        css={{
          WebkitTouchCallout: 'none',
          WebkitTapHighlightColor: 'transparent',
          maskImage: fade,
          WebkitMaskImage: fade,
          '&::-webkit-scrollbar': { display: 'none' },
          '&:focus-visible': {
            boxShadow: 'inset 0 0 0 2px var(--chakra-colors-accent-focus-ring)',
          },
          '& > [data-item]': {
            height: `${WHEEL_PITCH}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            scrollSnapAlign: 'center',
            scrollSnapStop: allowMomentum ? 'normal' : 'always',
            fontSize: '16px',
            fontWeight: 400,
            color: 'var(--chakra-colors-fg-subtle)',
          },
          '& > [data-item][data-near]': {
            fontSize: '20px',
            color: 'var(--chakra-colors-fg-muted)',
          },
          '& > [data-item][data-active]': {
            // min() keeps a six-character value such as 499.75 inside a 104 px column at 360 px.
            fontSize: 'min(34px, 28cqi)',
            fontWeight: 600,
            color: 'var(--chakra-colors-fg)',
          },
        }}
      >
        {items}
      </Box>
    </Box>
  );
});

function identity(index: number): number {
  return index;
}

/** Moves the active and near markers and the aria values to an index, without React state. */
function paint(
  el: HTMLElement,
  index: number,
  props: {
    count: number;
    valueText: (index: number) => string;
    numeric: (index: number) => number;
  },
) {
  for (const marked of el.querySelectorAll('[data-active],[data-near]')) {
    marked.removeAttribute('data-active');
    marked.removeAttribute('data-near');
  }
  el.children[index]?.setAttribute('data-active', '');
  el.children[index - 1]?.setAttribute('data-near', '');
  el.children[index + 1]?.setAttribute('data-near', '');
  el.setAttribute('aria-valuenow', String(props.numeric(index)));
  el.setAttribute('aria-valuetext', props.valueText(index));
}

/** One rotating wheel (kg, reps or RIR). Memoised: parents re-render on index change only. */
export const Wheel = memo(WheelImpl);
