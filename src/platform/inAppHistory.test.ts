// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  inAppDepth,
  leaveRoute,
  openFinishedRecap,
  RECAP_FROM_KEY,
  recapAfterFinish,
  stateForNavigation,
} from './inAppHistory';

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '#/');
});

describe('inAppDepth', () => {
  it('is 0 for an entry the app did not create, however long the tab history is', () => {
    window.history.pushState(null, '', '#/a');
    window.history.pushState(null, '', '#/b');
    window.history.replaceState(null, '', '#/history/x');
    expect(window.history.length).toBeGreaterThan(1);
    expect(inAppDepth()).toBe(0);
  });

  it('reads the depth stamped on the current entry and ignores a malformed one', () => {
    window.history.replaceState(stateForNavigation(false), '', '#/a');
    expect(inAppDepth()).toBe(1);
    window.history.replaceState({ trainingInAppDepth: 'two' }, '', '#/a');
    expect(inAppDepth()).toBe(0);
    window.history.replaceState({ trainingInAppDepth: -3 }, '', '#/a');
    expect(inAppDepth()).toBe(0);
  });
});

describe('stateForNavigation', () => {
  it('goes one deeper on a push and keeps the depth on a replace', () => {
    expect(stateForNavigation(false)).toEqual({ trainingInAppDepth: 1 });
    window.history.replaceState(stateForNavigation(false), '', '#/a');
    expect(stateForNavigation(false)).toEqual({ trainingInAppDepth: 2 });
    expect(stateForNavigation(true)).toEqual({ trainingInAppDepth: 1 });
  });

  it('keeps extra state the caller passes', () => {
    expect(stateForNavigation(false, { from: 'x' })).toEqual({ from: 'x', trainingInAppDepth: 1 });
  });
});

describe('leaveRoute', () => {
  it('goes back one step when an in-app entry is behind the route', () => {
    window.history.replaceState(stateForNavigation(false), '', '#/workouts/abc');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const navigate = vi.fn();

    leaveRoute('/workouts/abc', navigate);

    expect(back).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('replaces the route with its parent on a deep link, even with a long tab history', () => {
    window.history.pushState(null, '', '#/earlier');
    window.history.pushState(null, '', '#/history/x');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => {});
    const navigate = vi.fn();

    leaveRoute('/history/x', navigate);

    expect(back).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/history', { replace: true });
  });

  it('uses the same parents as hardware Back, and the root when there is none', () => {
    const navigate = vi.fn();
    leaveRoute('/workouts/new', navigate);
    leaveRoute('/workouts/abc', navigate);
    leaveRoute('/somewhere/else', navigate);
    expect(navigate.mock.calls.map((call) => call[0])).toEqual(['/workouts', '/workouts', '/']);
  });
});

describe('recapAfterFinish', () => {
  it('is true only for the exact finish marker in history.state', () => {
    window.history.replaceState({ trainingRecapFrom: 'finish' }, '', '#/history/s1');
    expect(recapAfterFinish()).toBe(true);
  });

  it('is false for no state, an empty state and any other marker value', () => {
    window.history.replaceState(null, '', '#/history/s1');
    expect(recapAfterFinish()).toBe(false);
    window.history.replaceState({}, '', '#/history/s1');
    expect(recapAfterFinish()).toBe(false);
    window.history.replaceState({ trainingRecapFrom: 'Finish' }, '', '#/history/s1');
    expect(recapAfterFinish()).toBe(false);
    window.history.replaceState({ trainingRecapFrom: true }, '', '#/history/s1');
    expect(recapAfterFinish()).toBe(false);
  });

  it('keeps the marker next to the depth when a navigation passes it as extra state', () => {
    expect(stateForNavigation(true, { [RECAP_FROM_KEY]: 'finish' })).toEqual({
      trainingRecapFrom: 'finish',
      trainingInAppDepth: 0,
    });
    window.history.replaceState(stateForNavigation(false), '', '#/a');
    expect(stateForNavigation(true, { [RECAP_FROM_KEY]: 'finish' })).toEqual({
      trainingRecapFrom: 'finish',
      trainingInAppDepth: 1,
    });
  });
});

describe('openFinishedRecap', () => {
  it('replaces the route with the session recap and sets the marker, once', () => {
    const navigate = vi.fn();
    openFinishedRecap('s1', navigate);
    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/history/s1', {
      replace: true,
      state: { trainingRecapFrom: 'finish' },
    });
  });
});
