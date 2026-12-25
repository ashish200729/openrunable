import { expect, it } from 'vitest';
import { restorableState } from './window-state';

const laptop = { x: 0, y: 25, width: 1440, height: 875 };
const external = { x: 1440, y: 0, width: 2560, height: 1415 };
const onExternal = { bounds: { x: 1800, y: 100, width: 1200, height: 800 }, maximized: false };

it('restores a window that is still on a connected display', () => {
  expect(restorableState(onExternal, [laptop, external])).toEqual(onExternal);
});

it('falls back to the default window when its display was disconnected', () => {
  expect(restorableState(onExternal, [laptop])).toBeNull();
});

it.each([
  null,
  'broken',
  { bounds: { x: 0, y: 30, width: 'wide', height: 800 }, maximized: false },
  { bounds: { x: 0, y: 30, width: 100, height: 100 }, maximized: false },
  { bounds: { x: 0, y: -400, width: 1200, height: 800 }, maximized: false },
])('ignores unusable saved state %#', (saved) => {
  expect(restorableState(saved, [laptop])).toBeNull();
});
