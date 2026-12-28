// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SetEntry } from '../../db/schema';
import type { GridRow } from '../../domain/session/gridRows';
import { render } from '../test/render';
import { SET_ROW_COLUMNS, SetGridHeader, SetRow } from './SetRow';

afterEach(cleanup);

const DASH = '—';
const noop = () => {};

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
    expect(SET_ROW_COLUMNS).toBe(
      'minmax(20px,28px) minmax(56px,80px) minmax(52px,1.3fr) minmax(40px,1fr) minmax(28px,1fr) 24px',
    );
  });
});

describe('SetRow, logged', () => {
  it("shows last time's set with the same number on two lines and its accessible text", () => {
    const last = entry({ id: 'l', weightCentikg: 8000, reps: 8, rirHalves: 4 });
    list(<SetRow row={row({ last })} loadType="external" onEdit={noop} />);
    expect(screen.getByText('80×8')).toBeTruthy();
    expect(screen.getByText('RIR 2')).toBeTruthy();
    expect(screen.getByText('Last time: 80 kg × 8, RIR 2')).toBeTruthy();
  });

  it('leaves the LAST cell empty beyond last time', () => {
    list(<SetRow row={row({ last: null })} loadType="external" onEdit={noop} />);
    expect(screen.queryByText(/Last time/)).toBeNull();
    expect(screen.queryByText(/RIR \d/)).toBeNull();
  });
});

describe('SetRow, pending and next', () => {
  it("shows last time's value, dashes and 'Set 3, not logged' on a pending row", () => {
    const last = entry({ id: 'l', weightCentikg: 8000, reps: 8, rirHalves: 4 });
    const { container } = list(
      <SetRow
        row={row({ n: 3, current: null, last, state: 'pending' })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(screen.getByText('80×8')).toBeTruthy();
    expect(screen.getByText('Set 3, not logged')).toBeTruthy();
    const dashes = screen.getAllByText(DASH);
    expect(dashes).toHaveLength(3);
    for (const dash of dashes) expect(dash.getAttribute('aria-hidden')).toBe('true');
    expect(container.querySelector('svg')).toBeNull();
  });

  it("marks the next row with the 'Next set' image and a 600-weight set number", () => {
    const last = entry({ id: 'l' });
    list(
      <SetRow
        row={row({ n: 2, current: null, last, state: 'next' })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(screen.getByRole('img', { name: 'Next set' })).toBeTruthy();
    expect(getComputedStyle(screen.getByText('2')).fontWeight).toBe('600');
  });

  it('shows no next marker and a regular-weight set number on a pending row', () => {
    list(
      <SetRow
        row={row({ n: 2, current: null, last: entry({ id: 'l' }), state: 'pending' })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(screen.queryByRole('img', { name: 'Next set' })).toBeNull();
    expect(getComputedStyle(screen.getByText('2')).fontWeight).not.toBe('600');
  });
});

describe('SetRow, set kinds and checks', () => {
  it("shows 'W' under the number, the word 'Warm-up' and the check on a logged warm-up", () => {
    list(
      <SetRow
        row={row({ current: entry({ kind: 'warmup' }) })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(screen.getByText('W').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Warm-up')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Logged' })).toBeTruthy();
  });

  it("shows 'D' under the number, the word 'Drop' and the check on a logged drop set", () => {
    list(
      <SetRow row={row({ current: entry({ kind: 'drop' }) })} loadType="external" onEdit={noop} />,
    );
    expect(screen.getByText('D').getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByText('Drop')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Logged' })).toBeTruthy();
  });

  it('shows the check and no marker on a logged normal set', () => {
    list(<SetRow row={row()} loadType="external" onEdit={noop} />);
    expect(screen.getByRole('img', { name: 'Logged' })).toBeTruthy();
    expect(screen.queryByText('W')).toBeNull();
    expect(screen.queryByText('D')).toBeNull();
  });

  it("prefixes a last-time warm-up with 'W · ' and ends its accessible text with ', warm-up'", () => {
    const last = entry({ id: 'l', kind: 'warmup', rirHalves: 6 });
    list(<SetRow row={row({ last })} loadType="external" onEdit={noop} />);
    expect(screen.getByText('W · RIR 3')).toBeTruthy();
    expect(screen.getByText('Last time: 80 kg × 8, RIR 3, warm-up')).toBeTruthy();
  });

  it("prefixes a last-time drop set with 'D · ' and ends its accessible text with ', drop set'", () => {
    const last = entry({ id: 'l', kind: 'drop', rirHalves: 0 });
    list(<SetRow row={row({ last })} loadType="external" onEdit={noop} />);
    expect(screen.getByText('D · RIR 0')).toBeTruthy();
    expect(screen.getByText('Last time: 80 kg × 8, RIR 0, drop set')).toBeTruthy();
  });
});

describe('SetRow, bodyweight loads (EXER-04)', () => {
  it("shows 'BW+12.5' in KG and 'BW+12.5×10' in LAST", () => {
    const last = entry({ id: 'l', weightCentikg: 1250, reps: 10, rirHalves: 2 });
    list(
      <SetRow
        row={row({ current: entry({ weightCentikg: 1250 }), last })}
        loadType="bodyweight"
        onEdit={noop}
      />,
    );
    expect(screen.getByText('BW+12.5')).toBeTruthy();
    expect(screen.getByText('BW+12.5×10')).toBeTruthy();
    expect(screen.getByText('Last time: BW+12.5 × 10, RIR 1')).toBeTruthy();
  });

  it("shows 'BW' for 0 kg added", () => {
    list(
      <SetRow
        row={row({ current: entry({ weightCentikg: 0 }) })}
        loadType="bodyweight"
        onEdit={noop}
      />,
    );
    expect(screen.getByText('BW')).toBeTruthy();
  });

  it("breaks 'BW+112.5' after 'BW' with a wbr element and never truncates it", () => {
    list(
      <SetRow
        row={row({ current: entry({ weightCentikg: 11250 }) })}
        loadType="bodyweight"
        onEdit={noop}
      />,
    );
    const cell = screen.getByText('BW+112.5');
    expect(cell.querySelector('wbr')).not.toBeNull();
    expect(cell.textContent).toBe('BW+112.5');
    expect(getComputedStyle(cell).textOverflow).not.toBe('ellipsis');
  });

  it('shows plain kg for an external load', () => {
    list(
      <SetRow
        row={row({ current: entry({ weightCentikg: 8250 }) })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(screen.getByText('82.5')).toBeTruthy();
  });
});

describe('SetRow, edit button', () => {
  it('renders a logged row as a 48px button named after its set', () => {
    const set = entry({ id: 'set-a', rirHalves: 4 });
    const { container } = list(
      <SetRow row={row({ current: set })} loadType="external" onEdit={noop} />,
    );
    const button = screen.getByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.closest('li')).not.toBeNull();
    expect(button.getAttribute('data-set-id')).toBe('set-a');
    expect(getComputedStyle(button).minHeight).toBe('48px');
    expect(container.querySelectorAll('button')).toHaveLength(1);
  });

  it('calls onEdit once with the set on click', () => {
    const onEdit = vi.fn();
    const set = entry({ id: 'set-b' });
    list(<SetRow row={row({ current: set })} loadType="external" onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith(set);
  });

  it('names a bodyweight row with its added load and a warm-up with its type', () => {
    list(
      <SetRow
        row={row({ current: entry({ weightCentikg: 1250, rirHalves: 4 }) })}
        loadType="bodyweight"
        onEdit={noop}
      />,
    );
    expect(screen.getByRole('button', { name: 'Edit set 1: BW+12.5 × 8, RIR 2' })).toBeTruthy();
    cleanup();
    list(
      <SetRow
        row={row({ current: entry({ kind: 'warmup', rirHalves: 4 }) })}
        loadType="external"
        onEdit={noop}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Edit set 1: 80 kg × 8, RIR 2, warm-up' }),
    ).toBeTruthy();
  });

  it("describes the button by last time's set when there is one", () => {
    const last = entry({ id: 'l', rirHalves: 4 });
    list(<SetRow row={row({ last })} loadType="external" onEdit={noop} />);
    const button = screen.getByRole('button');
    const describedBy = button.getAttribute('aria-describedby');
    expect(describedBy).not.toBeNull();
    expect(document.getElementById(describedBy ?? '')?.textContent).toBe(
      'Last time: 80 kg × 8, RIR 2',
    );
  });

  it('has no description without last time', () => {
    list(<SetRow row={row({ last: null })} loadType="external" onEdit={noop} />);
    expect(screen.getByRole('button').hasAttribute('aria-describedby')).toBe(false);
  });

  it('renders pending and next rows without a button', () => {
    const last = entry({ id: 'l' });
    const { container } = list(
      <>
        <SetRow
          row={row({ n: 2, current: null, last, state: 'next' })}
          loadType="external"
          onEdit={noop}
        />
        <SetRow
          row={row({ n: 3, current: null, last, state: 'pending' })}
          loadType="external"
          onEdit={noop}
        />
      </>,
    );
    expect(container.querySelectorAll('button')).toHaveLength(0);
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });
});
