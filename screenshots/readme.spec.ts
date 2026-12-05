import { expect, test } from '@playwright/test';

// Regenerates the README screenshots from the dev seed. Order matters only for readability.
const SHOTS: ReadonlyArray<{ file: string; hash: string; ready: RegExp | string }> = [
  { file: 'train', hash: '#/', ready: /Push|Pull|Legs/ },
  { file: 'workouts', hash: '#/workouts', ready: /Push/ },
  { file: 'stats', hash: '#/stats', ready: /Volume|1RM|Hard sets/i },
];

test('capture README screenshots', async ({ page }) => {
  await page.goto('./');
  // Wait for the bundled catalogue and the dev seed: the Workouts list shows the seeded workouts.
  await page.goto('./#/workouts');
  await expect(page.getByText('Push').first()).toBeVisible({ timeout: 30_000 });

  for (const shot of SHOTS) {
    await page.goto(`./${shot.hash}`);
    await expect(page.getByText(shot.ready).first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/screenshots/${shot.file}.png` });
  }
});
