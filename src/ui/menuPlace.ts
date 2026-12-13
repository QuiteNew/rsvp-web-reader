// Where a pop-up menu goes when it opens at the pointer. It sits with its top
// left corner on the pointer, pushed back onto the page when it would spill
// over the right or the bottom edge. Like the desktop's right-click menu,
// which does the same with the screen size.

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Place {
  readonly left: number;
  readonly top: number;
}

export function placeMenu(pointer: Point, menu: Size, page: Size): Place {
  return {
    left: Math.max(0, Math.min(pointer.x, page.width - menu.width)),
    top: Math.max(0, Math.min(pointer.y, page.height - menu.height)),
  };
}
