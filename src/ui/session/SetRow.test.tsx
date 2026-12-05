// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { SetEntry } from '../../db/schema';
import type { GridRow } from '../../domain/session/gridRows';
import { render } from '../test/render';
import { SET_ROW_COLUMNS, SetGridHeader, SetRow } from './SetRow';

afterEach(cleanup);

function entry(patch: Partial<SetEntry> = {}): SetEntry {
  return {
    id: 's',
    sessionId: 'x',
    sessionExerciseId: 'x-se0',
    exerciseId: 'e',
    index: 0,
    weightCentikg: 8000,
    reps: 8,
    rirHalves: 4,
    kind: 'normal',
    loggedAt: 1,
    ...patch,
  };
}

function row(patch: Partial<GridRow> = {}): GridRow {
  return { n: 1, current: entry(), last: null, state: 'logged', ...patch };
}

function list(ui: React.ReactElement) {
  return render(<ul>{ui}</ul>);
}

describe('SetGridHeader', () => {
  it('shows the LAST column between SET and KG', () => {
    const { container } = render(<SetGridHeader />);
    expect(container.textContent).toBe('SETLASTKGREPSRIR');
  });

  it('uses the six-column template', () => {
    expect(SET_ROW_COLUMNS).toBe('28px 80px minmax(0,1fr) 36px 32px 24px');
  });
});

describe('SetRow, logged', () => {
  it("shows last time's set with the same number on two lines and its accessible text", () => {
    const last = entry({ id: 'l', weightCentikg: 8000, reps: 8, rirHalves: 4 });
    list(<SetRow row={row({ last })} loadType="external" />);
    expect(screen.getByText('80×8')).toBeTruthy();
    expect(screen.getByText('RIR 2')).toBeTruthy();
    expect(screen.getByText('Last time: 80 kg × 8, RIR 2')).toBeTruthy();
  });

  it('leaves the LAST cell empty beyond last time', () => {
    list(<SetRow row={row({ last: null })} loadType="external" />);
    expect(screen.queryByText(/Last time/)).toBeNull();
    expect(screen.queryByText(/RIR \d/)).toBeNull();
  });
});
