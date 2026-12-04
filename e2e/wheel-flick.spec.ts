import { expect, type Page, test } from '@playwright/test';
import { loggingCopy } from '../src/ui/copy/logging';

// Wheel spike (LOG-01): flick a wheel in a touch-emulated mobile browser and tap Log at once. The
// logged index must be the index the wheel comes to rest on, never a value that is still settling.
// The page under test is the build-flagged wheel harness (E2E_HARNESS=1, set by the web server).

const PITCH = 56;

type WheelKey = 'kg' | 'reps' | 'rir';
const NAMES: Record<WheelKey, string> = {
  kg: loggingCopy.wheelNames.kg,
  reps: loggingCopy.wheelNames.reps,
  rir: loggingCopy.wheelNames.rir,
};

type Recorder = {
  endIndex: number | null;
  endAt: number;
  lastScrollAt: number;
  scrollEvents: number;
  touchStarts: number;
  touchEnds: number;
};

declare global {
  interface Window {
    __rec: Record<WheelKey, Recorder> & { tapAt: number };
  }
}

function wheel(page: Page, key: WheelKey) {
  return page.getByRole('spinbutton', { name: NAMES[key], exact: true });
}

function logButton(page: Page) {
  return page.getByRole('button', { name: /^Log / });
}

function rowsOf(page: Page) {
  return page.getByTestId('wheel-harness-row');
}

async function openHarness(page: Page) {
  await page.goto('./#/__harness/wheel');
  for (const key of ['kg', 'reps', 'rir'] as const) {
    await expect(wheel(page, key)).toBeVisible();
  }
  // In-page recorders: the index at each scrollend, the last scroll time, touch starts, and the
  // time of the touch that taps Log.
  await page.evaluate(
    ({ names, pitch }) => {
      const rec = { tapAt: 0 } as unknown as Window['__rec'];
      for (const [key, name] of Object.entries(names)) {
        const el = document.querySelector<HTMLElement>(`[role="spinbutton"][aria-label="${name}"]`);
        if (!el) {
          throw new Error(`wheel ${name} missing`);
        }
        const r: Recorder = {
          endIndex: null,
          endAt: 0,
          lastScrollAt: 0,
          scrollEvents: 0,
          touchStarts: 0,
          touchEnds: 0,
        };
        el.addEventListener(
          'scroll',
          () => {
            r.lastScrollAt = performance.now();
            r.scrollEvents += 1;
          },
          { passive: true },
        );
        el.addEventListener('scrollend', () => {
          r.endIndex = Math.round(el.scrollTop / pitch);
          r.endAt = performance.now();
        });
        el.addEventListener('touchstart', () => (r.touchStarts += 1), { passive: true });
        el.addEventListener('touchend', () => (r.touchEnds += 1), { passive: true });
        el.addEventListener('touchcancel', () => (r.touchEnds += 1), { passive: true });
        rec[key as WheelKey] = r;
      }
      const button = [...document.querySelectorAll('button')].find((b) =>
        (b.textContent ?? '').startsWith('Log '),
      );
      button?.addEventListener(
        'touchstart',
        () => {
          rec.tapAt = performance.now();
        },
        { passive: true },
      );
      window.__rec = rec;
    },
    { names: NAMES, pitch: PITCH },
  );
}

/** The index each wheel rests on, once no wheel has scrolled for a moment. */
async function restingIndexes(page: Page) {
  await page.waitForFunction(() => {
    const now = performance.now();
    return (['kg', 'reps', 'rir'] as const).every((key) => {
      const r = window.__rec[key];
      return now - r.lastScrollAt > 300 && r.endAt >= r.lastScrollAt;
    });
  });
  return page.evaluate(
    ({ names, pitch }) => {
      const read = (name: string) => {
        const el = document.querySelector<HTMLElement>(`[role="spinbutton"][aria-label="${name}"]`);
        const top = el?.scrollTop ?? Number.NaN;
        return { index: Math.round(top / pitch), snapped: top % pitch === 0 };
      };
      return {
        kg: read(names.kg),
        reps: read(names.reps),
        rir: read(names.rir),
      };
    },
    { names: NAMES, pitch: PITCH },
  );
}

async function center(locator: ReturnType<typeof wheel>) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('element has no box');
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
}

type Trial = { key: WheelKey; distance: number; direction: 1 | -1 };

/** Flicks one wheel through CDP touch input (not awaited) and taps Log while it is in motion. */
async function flickThenLog(page: Page, trial: Trial) {
  const cdp = await page.context().newCDPSession(page);
  const target = await center(wheel(page, trial.key));
  const logAt = await center(logButton(page));
  const rowsBefore = await rowsOf(page).count();
  const before = await page.evaluate((key) => ({ ...window.__rec[key] }), trial.key);

  // A finger moving up (negative yDistance) scrolls the list to larger values.
  const gesture = cdp
    .send('Input.synthesizeScrollGesture', {
      x: target.x,
      y: target.y,
      yDistance: -trial.direction * trial.distance,
      speed: 1500,
      gestureSourceType: 'touch',
      preventFling: false,
    })
    .catch(() => undefined);

  // The tap goes out as soon as the finger has left the wheel: a second touch while the synthetic
  // finger is still down would cancel the gesture, and the fling that follows is the case that
  // matters (flick, then tap Log with the same thumb).
  let method = 'cdp-touch-gesture';
  try {
    await page.waitForFunction(
      ({ key, ends }) => window.__rec[key].touchEnds > ends,
      { key: trial.key, ends: before.touchEnds },
      { timeout: 3000 },
    );
  } catch {
    // No touch reached the wheel: start the same motion from the page, then tap.
    method = 'scrollBy-fallback';
    await wheel(page, trial.key).evaluate(
      (el, delta) => el.scrollBy({ top: delta, behavior: 'smooth' }),
      trial.direction * trial.distance,
    );
  }

  await page.touchscreen.tap(logAt.x, logAt.y);
  await expect(rowsOf(page)).toHaveCount(rowsBefore + 1);
  await gesture;
  await cdp.detach().catch(() => undefined);

  const rest = await restingIndexes(page);
  const row = rowsOf(page).nth(rowsBefore);
  const logged = {
    kg: Number(await row.getAttribute('data-kg-index')),
    reps: Number(await row.getAttribute('data-reps-index')),
    rir: Number(await row.getAttribute('data-rir-index')),
  };
  const movedAfterTap = await page.evaluate(
    (key) => window.__rec[key].lastScrollAt > window.__rec.tapAt,
    trial.key,
  );
  return { rest, logged, movedAfterTap, method };
}

test('the harness wheels expose spinbutton values and a text per value (LOG-01)', async ({
  page,
}) => {
  await openHarness(page);
  const kg = wheel(page, 'kg');
  await expect(kg).toHaveAttribute('aria-valuemin', '0');
  await expect(kg).toHaveAttribute('aria-valuemax', '500');
  await expect(kg).toHaveAttribute('aria-valuenow', '80');
  await expect(kg).toHaveAttribute('aria-valuetext', '80 kg');
  const reps = wheel(page, 'reps');
  await expect(reps).toHaveAttribute('aria-valuemin', '1');
  await expect(reps).toHaveAttribute('aria-valuemax', '50');
  await expect(reps).toHaveAttribute('aria-valuetext', '8 reps');
  const rir = wheel(page, 'rir');
  await expect(rir).toHaveAttribute('aria-valuemin', '0');
  await expect(rir).toHaveAttribute('aria-valuemax', '5');
  await expect(rir).toHaveAttribute('aria-valuetext', 'RIR 2');
});

test('a flicked wheel followed at once by Log records the value it rests on (LOG-01)', async ({
  page,
}) => {
  await openHarness(page);
  const result = await flickThenLog(page, { key: 'kg', distance: 450, direction: 1 });
  test.info().annotations.push({ type: 'flick-method', description: result.method });
  test
    .info()
    .annotations.push({ type: 'moving-at-tap', description: String(result.movedAfterTap) });

  expect(result.rest.kg.snapped).toBe(true);
  expect(result.rest.kg.index).not.toBe(32);
  expect(result.logged).toEqual({
    kg: result.rest.kg.index,
    reps: result.rest.reps.index,
    rir: result.rest.rir.index,
  });
});
