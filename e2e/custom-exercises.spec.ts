import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { exercisesCopy } from '../src/ui/copy/exercises';
import { settingsCopy } from '../src/ui/copy/settings';
import { importBackupFile } from './phase3-data';
import { documentScrollWidth } from './phase5-data';

// The real hash-history Back path, which happy-dom does not replay.

const SAMPLE = resolve(process.cwd(), 'fixtures', 'export-v1-sample.json');
const LONG_NAME = 'SeatedCableRow'.repeat(5).slice(0, 60);
const WIDTH = 360;

test.use({ viewport: { width: WIDTH, height: 780 } });

test('lists a custom exercise from Settings, edits it and goes Back to Settings', async ({
  page,
}) => {
  await importBackupFile(page, readFileSync(SAMPLE, 'utf8'));
  const link = page.getByRole('link', { name: settingsCopy.exercises.customName(1) });
  await link.click();

  await expect(page).toHaveURL(/#\/settings\/exercises$/);
  await expect(
    page.getByRole('heading', { level: 1, name: exercisesCopy.list.title }),
  ).toBeVisible();

  const oldRow = page.getByRole('button', {
    name: exercisesCopy.edit.label('Cable Row'),
    exact: true,
  });
  await oldRow.click();
  const dialog = page.getByRole('dialog', { name: exercisesCopy.edit.title });
  await dialog.getByLabel(exercisesCopy.create.name).fill(LONG_NAME);
  await dialog.getByRole('button', { name: exercisesCopy.edit.submit }).click();
  await expect(dialog).toBeHidden();

  await expect(
    page.getByRole('button', { name: exercisesCopy.edit.label(LONG_NAME), exact: true }),
  ).toBeVisible();
  await expect(oldRow).toHaveCount(0);
  // Neither the page nor the scrolling list moves sideways.
  expect(await documentScrollWidth(page)).toBeLessThanOrEqual(WIDTH);
  const listOverflow = await page
    .getByRole('main')
    .evaluate((main) => main.scrollWidth - main.clientWidth);
  expect(listOverflow).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: exercisesCopy.list.back, exact: true }).click();
  await expect(page).toHaveURL(/#\/settings$/);
  await expect(link).toBeVisible();
});
