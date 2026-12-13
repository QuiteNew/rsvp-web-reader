import { describe, expect, test } from 'vitest';

import { placeMenu } from './menuPlace';

const VIEWPORT = { width: 1000, height: 700 };
const MENU = { width: 200, height: 80 };

describe('where a menu goes', () => {
  test('at the pointer, when it fits', () => {
    expect(placeMenu({ x: 300, y: 200 }, MENU, VIEWPORT)).toEqual({ left: 300, top: 200 });
  });

  test('pushed back from the right edge', () => {
    expect(placeMenu({ x: 950, y: 200 }, MENU, VIEWPORT)).toEqual({ left: 800, top: 200 });
  });

  test('pushed up from the bottom edge', () => {
    expect(placeMenu({ x: 300, y: 690 }, MENU, VIEWPORT)).toEqual({ left: 300, top: 620 });
  });

  test('pushed back from both edges at once', () => {
    expect(placeMenu({ x: 999, y: 699 }, MENU, VIEWPORT)).toEqual({ left: 800, top: 620 });
  });

  test('a menu that fits exactly touches the edge', () => {
    expect(placeMenu({ x: 800, y: 620 }, MENU, VIEWPORT)).toEqual({ left: 800, top: 620 });
  });

  test('never off the left or the top, even for a point outside the page', () => {
    expect(placeMenu({ x: -30, y: -5 }, MENU, VIEWPORT)).toEqual({ left: 0, top: 0 });
  });

  test('a menu bigger than the page starts at the top left corner', () => {
    expect(placeMenu({ x: 50, y: 50 }, { width: 1200, height: 900 }, VIEWPORT)).toEqual({
      left: 0,
      top: 0,
    });
  });
});
