// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bootDatabase } from '../db/boot';
import { db } from '../db/schema';
import { App } from './App';
import { settingsCopy } from './copy/settings';
import { shellCopy } from './copy/shell';
import { render } from './test/render';

function rowValue(label: string): string {
  const term = screen.getByText(label).closest('dt');
  if (!term) {
    throw new Error(`No term for ${label}`);
  }
  const definition = term.nextElementSibling;
  if (definition?.tagName !== 'DD') {
    throw new Error(`No definition for ${label}`);
  }
  return definition.textContent ?? '';
}

describe('Train gear to Settings, end to end', () => {
  beforeEach(async () => {
    window.location.hash = '#/';
    await bootDatabase(db, () => new Date(2026, 11, 4, 18, 42).getTime());
  });

  afterEach(() => {
    cleanup();
  });

  it('opens Settings from the gear and shows live values from IndexedDB', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: shellCopy.train.title })).toBeTruthy();

    const gear = screen.getAllByLabelText(shellCopy.train.settingsLabel)[0];
    if (!gear) throw new Error('Gear link missing');
    fireEvent.click(gear);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: settingsCopy.title })).toBeTruthy(),
    );
    expect(window.location.hash).toBe('#/settings');

    await waitFor(() =>
      expect(rowValue(settingsCopy.data.firstOpened)).toMatch(/^\d{1,2} \w{3} \d{4}, \d{2}:\d{2}$/),
    );
    expect(rowValue(settingsCopy.data.sessions)).toBe('0');
    expect(rowValue(settingsCopy.data.sets)).toBe('0');
    expect(rowValue(settingsCopy.exercises.customRow)).toBe('0');
    await waitFor(() => expect(rowValue(settingsCopy.about.version)).not.toBe(''));
  });
});
