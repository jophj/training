import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type Download, expect, type Page, test } from '@playwright/test';
import { dataCopy } from '../src/ui/copy/data';
import { settingsCopy } from '../src/ui/copy/settings';

const fixture = (name: string) => resolve(process.cwd(), 'fixtures', name);
const SAMPLE = fixture('export-v1-sample.json');
const TOO_NEW = fixture('export-v99-too-new.json');

const SNAPSHOT_NAME = /^training-pre-import-\d{4}-\d{2}-\d{2}-\d{6}\.json$/;
const EXPORT_NAME = /^training-export-\d{4}-\d{2}-\d{2}-\d{4}\.json$/;

/** The value cell (dd) next to a Settings row label (dt). */
function rowValue(page: Page, label: string) {
  return page
    .locator('dt', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');
}

async function openSettings(page: Page) {
  await page.goto('./#/settings');
  await expect(page.getByRole('heading', { level: 1, name: settingsCopy.title })).toBeVisible();
}

async function expectCounts(page: Page, sessions: number, sets: number, exercises: number) {
  await expect(rowValue(page, settingsCopy.data.sessions)).toHaveText(String(sessions));
  await expect(rowValue(page, settingsCopy.data.sets)).toHaveText(String(sets));
  await expect(rowValue(page, settingsCopy.exercises.customRow)).toHaveText(String(exercises));
}

/** Picks a file through the Import data button and the browser file chooser. */
async function chooseImportFile(page: Page, path: string) {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: dataCopy.import.button }).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(path);
}

/** Confirms the import; on the web the pre-import snapshot is a download made first (D-16). */
async function confirmImport(page: Page): Promise<Download> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: dataCopy.import.confirm }).click();
  return downloadPromise;
}

async function exportFile(page: Page, savePath: string): Promise<Download> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: dataCopy.export.button }).click();
  const download = await downloadPromise;
  await download.saveAs(savePath);
  return download;
}

function withoutExportedAt(path: string): unknown {
  const { exportedAt: _ignored, ...rest } = JSON.parse(readFileSync(path, 'utf8')) as Record<
    string,
    unknown
  >;
  return rest;
}

test('export from one browser imports identically into another; a too-new file is refused (DATA-02, DATA-03)', async ({
  browser,
  page,
}, testInfo) => {
  // Context A: import the sample fixture over empty data.
  await openSettings(page);
  await expectCounts(page, 0, 0, 0);
  await chooseImportFile(page, SAMPLE);
  await expect(page.getByText(/^This file: 2 sessions/)).toBeVisible();
  await expect(page.getByRole('button', { name: dataCopy.import.keep })).toBeVisible();

  const snapshot = await confirmImport(page);
  expect(snapshot.suggestedFilename()).toMatch(SNAPSHOT_NAME);
  await expect(page.getByText(dataCopy.import.done(2))).toBeVisible();
  await expectCounts(page, 2, 6, 1);

  const exportA = testInfo.outputPath('export-a.json');
  const downloadA = await exportFile(page, exportA);
  expect(downloadA.suggestedFilename()).toMatch(EXPORT_NAME);
  await expect(page.getByText(dataCopy.export.done(downloadA.suggestedFilename()))).toBeVisible();

  // Context B: fresh storage imports the file exported from A.
  const contextB = await browser.newContext();
  try {
    const pageB = await contextB.newPage();
    await openSettings(pageB);
    await expectCounts(pageB, 0, 0, 0);
    await chooseImportFile(pageB, exportA);
    await expect(pageB.getByText(/^This file: 2 sessions/)).toBeVisible();
    const snapshotB = await confirmImport(pageB);
    expect(snapshotB.suggestedFilename()).toMatch(SNAPSHOT_NAME);
    await expect(pageB.getByText(dataCopy.import.done(2))).toBeVisible();
    await expectCounts(pageB, 2, 6, 1);

    const exportB = testInfo.outputPath('export-b.json');
    await exportFile(pageB, exportB);
    expect(withoutExportedAt(exportB)).toEqual(withoutExportedAt(exportA));

    // A file from a newer app version is refused and nothing changes.
    await chooseImportFile(pageB, TOO_NEW);
    await expect(pageB.getByText(dataCopy.import.rejected.too_new)).toBeVisible();
    await expect(pageB.getByRole('button', { name: dataCopy.import.confirm })).toHaveCount(0);
    await expectCounts(pageB, 2, 6, 1);
  } finally {
    await contextB.close();
  }
});
