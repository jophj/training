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

type Trial = { key: WheelKey; distance: number; direction: 1 | -1; speed?: number };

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
      speed: trial.speed ?? 1500,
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

const DISTANCES = [150, 300, 450, 600] as const;
const WHEEL_ORDER = ['kg', 'reps', 'rir'] as const;
const TRIALS: Trial[] = Array.from({ length: 12 }, (_, i) => ({
  key: WHEEL_ORDER[i % 3] ?? 'kg',
  distance: DISTANCES[i % 4] ?? 300,
  direction: i % 2 === 0 ? 1 : -1,
}));

test('twelve flick-then-Log trials across all wheels record the resting value every time (LOG-01)', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openHarness(page);

  const mismatches: string[] = [];
  let movingAtTap = 0;
  const methods = new Set<string>();
  for (const [n, trial] of TRIALS.entries()) {
    const result = await flickThenLog(page, trial);
    methods.add(result.method);
    if (result.movedAfterTap) {
      movingAtTap += 1;
    }
    for (const key of WHEEL_ORDER) {
      if (!result.rest[key].snapped || result.logged[key] !== result.rest[key].index) {
        mismatches.push(
          `trial ${n} (${trial.key} ${trial.direction > 0 ? 'up' : 'down'} ${trial.distance}px): ${key} logged ${result.logged[key]}, rests on ${result.rest[key].index}`,
        );
      }
    }
  }
  test.info().annotations.push({ type: 'flick-method', description: [...methods].join(', ') });
  test.info().annotations.push({ type: 'trials', description: String(TRIALS.length) });
  test.info().annotations.push({ type: 'trials-moving-at-tap', description: String(movingAtTap) });

  expect(await rowsOf(page).count()).toBe(TRIALS.length);
  expect(mismatches).toEqual([]);
  // At least one trial had the wheel still scrolling after the tap, so the settle wait was used.
  expect(movingAtTap).toBeGreaterThanOrEqual(1);
});

test('keys step the wheel and Log records the stepped value (LOG-01)', async ({ page }) => {
  await openHarness(page);
  const reps = wheel(page, 'reps');
  await reps.focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(reps).toHaveAttribute('aria-valuenow', '10');
  await page.keyboard.press('PageDown');

  // Reps start at index 7 (8 reps): +2 -10 clamps at index 0 (1 rep).
  await expect(reps).toHaveAttribute('aria-valuenow', '1');
  await logButton(page).click();
  await expect(rowsOf(page)).toHaveCount(1);
  const row = rowsOf(page).first();
  await expect(row).toHaveAttribute('data-reps-index', String(Math.max(0, 7 + 2 - 10)));
  await expect(row).toHaveAttribute('data-kg-index', '320');
  await expect(row).toHaveAttribute('data-rir-index', '4');
});

test('the kg wheel steps 0.25 kg per arrow and 2.5 kg per page key (LOG-01)', async ({ page }) => {
  await openHarness(page);
  const kg = wheel(page, 'kg');
  await expect(kg).toHaveAttribute('aria-valuenow', '80');
  await kg.focus();
  await page.keyboard.press('ArrowUp');
  await expect(kg).toHaveAttribute('aria-valuenow', '80.25');
  await expect(kg).toHaveAttribute('aria-valuetext', '80.25 kg');
  await page.keyboard.press('PageUp');
  await expect(kg).toHaveAttribute('aria-valuenow', '82.75');
  await expect(kg).toHaveAttribute('aria-valuetext', '82.75 kg');

  await logButton(page).click();
  await expect(rowsOf(page)).toHaveCount(1);
  await expect(rowsOf(page).first()).toHaveAttribute('data-kg-index', '331');
});

test('the widest kg value fits the centred row at 360 px (LOG-01)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openHarness(page);
  const kg = wheel(page, 'kg');
  await kg.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowDown');
  await expect(kg).toHaveAttribute('aria-valuetext', '499.75 kg');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));

  const measured = await kg.evaluate((el) => {
    const item = el.querySelector<HTMLElement>('[data-active]');
    if (!item) {
      throw new Error('no active item');
    }
    const range = document.createRange();
    range.selectNodeContents(item);
    return {
      text: range.getBoundingClientRect().width,
      column: el.getBoundingClientRect().width,
      fontSize: getComputedStyle(item).fontSize,
    };
  });
  const info = test.info();
  info.annotations.push({ type: 'text-width', description: String(measured.text) });
  info.annotations.push({ type: 'column-width', description: String(measured.column) });
  info.annotations.push({ type: 'font-size', description: measured.fontSize });
  expect(measured.text).toBeLessThanOrEqual(measured.column);
});

test('a slow weight drag steps 0.25 kg and fast swipes carry momentum', async ({ page }) => {
  await openHarness(page);
  const kg = wheel(page, 'kg');
  await kg.press('Home');
  for (let n = 0; n < 4; n += 1) {
    await kg.press('PageUp');
  }
  await expect(kg).toHaveAttribute('aria-valuenow', '10');

  const fine = await flickThenLog(page, {
    key: 'kg',
    distance: PITCH * 0.75,
    direction: 1,
    speed: 70,
  });
  expect(fine.method).toBe('cdp-touch-gesture');
  expect(fine.rest.kg).toEqual({ index: 41, snapped: true });
  expect(fine.logged.kg).toBe(41);

  let previous = fine.rest.kg.index;
  for (const direction of [1, -1] as const) {
    const { rest, logged, method } = await flickThenLog(page, {
      key: 'kg',
      distance: 180,
      direction,
      speed: 3000,
    });
    const rowsMoved = (rest.kg.index - previous) * direction;
    test.info().annotations.push({ type: 'weight-swipe-kg', description: String(rowsMoved / 4) });
    expect(method).toBe('cdp-touch-gesture');
    expect(rest.kg.snapped).toBe(true);
    expect(rowsMoved).toBeGreaterThanOrEqual(8);
    expect(logged.kg).toBe(rest.kg.index);
    previous = rest.kg.index;
  }
});
