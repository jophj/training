// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { formatKg, KG_ITEMS, KG_STEP_CENTI, kgIndex } from '../../domain/units';
import { loggingCopy } from '../copy/logging';
import { render } from '../test/render';
import { WHEEL_PITCH, Wheel } from './Wheel';

const format = (index: number) => formatKg(index * KG_STEP_CENTI);
const valueText = (index: number) => loggingCopy.valueText.kg(format(index));
const numeric = (index: number) => (index * KG_STEP_CENTI) / 100;

function renderKgWheel() {
  render(
    <Wheel
      label="kg"
      ariaName={loggingCopy.wheelNames.kg}
      count={KG_ITEMS}
      initialIndex={kgIndex(8000)}
      format={format}
      valueText={valueText}
      numeric={numeric}
    />,
  );
  return screen.getByRole('spinbutton', { name: loggingCopy.wheelNames.kg });
}

describe('kg Wheel (LOG-01)', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders 2001 plain kg items from 0 to 500 kg', () => {
    const wheel = renderKgWheel();
    const items = wheel.querySelectorAll('[data-item]');

    expect(items).toHaveLength(2001);
    expect(items[329]?.textContent).toBe('82.25');
    expect(items[330]?.textContent).toBe('82.5');
    expect(items[2000]?.textContent).toBe('500');
    // Items carry no class: per-item Chakra styling would cost 2001 style resolutions per open.
    for (const item of items) {
      expect(item.hasAttribute('class')).toBe(false);
    }
  });

  it('exposes the kg value on the spinbutton', () => {
    const wheel = renderKgWheel();

    expect(wheel.getAttribute('aria-valuemin')).toBe('0');
    expect(wheel.getAttribute('aria-valuemax')).toBe('500');
    expect(wheel.getAttribute('aria-valuenow')).toBe('80');
    expect(wheel.getAttribute('aria-valuetext')).toBe('80 kg');
  });

  it('steps 0.25 kg per arrow key and 2.5 kg per page key', async () => {
    const wheel = renderKgWheel();

    fireEvent.keyDown(wheel, { key: 'ArrowUp' });
    await waitFor(() => expect(wheel.scrollTop).toBe(321 * WHEEL_PITCH));
    fireEvent.keyDown(wheel, { key: 'PageUp' });
    await waitFor(() => expect(wheel.scrollTop).toBe(331 * WHEEL_PITCH));
  });
});
