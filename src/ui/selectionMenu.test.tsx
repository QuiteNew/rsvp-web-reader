import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi, type Mock } from 'vitest';

import { BoldText } from './BoldText';
import {
  takeFakeClipboardAway,
  useFakeClipboard,
  writtenParts,
  type FakeClipboard,
} from '../testing/fakeClipboard';

// The right-click menu of the bold view: what opens it, where it goes, what it
// does and every way it closes.

const P = '<p style="margin:0">';

afterEach(() => {
  document.getSelection()?.removeAllRanges();
  takeFakeClipboardAway();
  vi.unstubAllGlobals();
});

let copied: Mock<(outcome: 'bold' | 'plain' | 'failed') => void>;
let clipboard: FakeClipboard;

beforeEach(() => {
  copied = vi.fn<(outcome: 'bold' | 'plain' | 'failed') => void>();
  clipboard = useFakeClipboard();
});

// The page around the view: something before it and something after it, to
// start and end a selection in.
function pageWith(text: string) {
  return (
    <>
      <p>Outside the view</p>
      <BoldText className="" label="Transcript text" placeholder="" text={text} onCopied={copied} />
      <p>After the view</p>
    </>
  );
}

function showText(text: string): HTMLElement {
  const { rerender } = render(pageWith(text));
  again = (newText: string) => {
    rerender(pageWith(newText));
  };
  return screen.getByRole('textbox', { name: 'Transcript text' });
}

// Draws the same page again with other text.
let again: (text: string) => void = () => {};

function textNodes(view: Element): Text[] {
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  return nodes;
}

function select(start: [Node, number], end: [Node, number]): Range {
  const range = document.createRange();
  range.setStart(...start);
  range.setEnd(...end);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return range;
}

// Selects the whole text of the view.
function selectAll(view: HTMLElement): Range {
  const nodes = textNodes(view);
  const last = nodes[nodes.length - 1]!;
  return select([nodes[0]!, 0], [last, last.length]);
}

// A right click. True when the browser's own menu is left to open.
function rightClick(target: Element, x = 120, y = 60): boolean {
  return fireEvent.contextMenu(target, { clientX: x, clientY: y });
}

const menu = () => screen.queryByRole('menu', { name: 'Selection' });
const item = () => screen.getByRole('menuitem', { name: 'Copy with bold' });

describe('what opens it', () => {
  test('a right click on a selection opens a menu with Copy with bold', () => {
    const view = showText('hello world');
    selectAll(view);
    expect(rightClick(view)).toBe(false);
    expect(menu()).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
    expect(item()).toBeInTheDocument();
  });

  test('it opens at the pointer', () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view, 140, 75);
    expect(menu()).toHaveStyle({ left: '140px', top: '75px' });
  });

  test('with nothing selected the browser keeps its own menu', () => {
    const view = showText('hello world');
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('a cursor with nothing selected is nothing', () => {
    const view = showText('hello world');
    const [first] = textNodes(view);
    select([first!, 2], [first!, 2]);
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('a selection of white space only is nothing, as on the desktop', () => {
    const view = showText('hello   world');
    const nodes = textNodes(view);
    // The spaces between "hello" and "world".
    const spaces = nodes.find((node) => node.data.startsWith('lo'))!;
    select([spaces, 2], [spaces, 5]);
    expect(document.getSelection()?.toString()).toBe('   ');
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('a selection that reaches outside the view is left to the browser', () => {
    const view = showText('hello world');
    const outside = screen.getByText('Outside the view').firstChild!;
    select([outside, 0], [textNodes(view)[0]!, 2]);
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('a selection that runs out of the view at the end is left to the browser too', () => {
    const view = showText('hello world');
    const after = screen.getByText('After the view').firstChild!;
    select([textNodes(view)[0]!, 1], [after, 3]);
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('on a touch screen the browser keeps its own menu and Copy bar', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query !== '(pointer: fine)' }));
    const view = showText('hello world');
    selectAll(view);
    expect(rightClick(view)).toBe(true);
    expect(menu()).toBeNull();
  });

  test('with a mouse as the pointer it opens', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: fine)' }));
    const view = showText('hello world');
    selectAll(view);
    expect(rightClick(view)).toBe(false);
    expect(menu()).toBeInTheDocument();
  });

  test('a second right click moves the one menu', () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view, 100, 50);
    rightClick(view, 300, 200);
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    expect(menu()).toHaveStyle({ left: '300px', top: '200px' });
  });

  test('a right click on the menu itself leaves it where it is, with no browser menu', () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view, 100, 50);
    expect(rightClick(item(), 400, 400)).toBe(false);
    expect(menu()).toHaveStyle({ left: '100px', top: '50px' });
  });
});

describe('where it goes', () => {
  test('pushed back from the right and bottom edges of the page', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 200,
      height: 40,
    } as DOMRect);
    const view = showText('hello world');
    selectAll(view);
    rightClick(view, window.innerWidth - 10, window.innerHeight - 5);
    expect(menu()).toHaveStyle({
      left: `${window.innerWidth - 200}px`,
      top: `${window.innerHeight - 40}px`,
    });
    vi.restoreAllMocks();
  });
});

describe('what it does', () => {
  test('the item has the keyboard when the menu opens', () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    expect(item()).toHaveFocus();
  });

  test('a click copies the selection with its bold and closes the menu', async () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    await act(async () => {
      fireEvent.click(item());
    });
    expect(await writtenParts(clipboard)).toEqual({
      'text/plain': 'hello world',
      'text/html': `${P}<b>hel</b>lo <b>wor</b>ld</p>`,
    });
    expect(copied).toHaveBeenCalledTimes(1);
    expect(copied).toHaveBeenCalledWith('bold');
    expect(menu()).toBeNull();
  });

  test('the write is asked for inside the click', () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    fireEvent.click(item());
    expect(clipboard.write).toHaveBeenCalledTimes(1);
  });

  test('it copies what was selected at the right click, even if that has changed since', async () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    document.getSelection()?.removeAllRanges();
    await act(async () => {
      fireEvent.click(item());
    });
    expect((await writtenParts(clipboard))['text/plain']).toBe('hello world');
  });

  test('a clipboard that refuses the HTML says plain', async () => {
    takeFakeClipboardAway();
    const refusing = useFakeClipboard({ write: () => Promise.reject(new Error('no')) });
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    await act(async () => {
      fireEvent.click(item());
    });
    expect(refusing.writeText).toHaveBeenCalledWith('hello world');
    expect(copied).toHaveBeenCalledWith('plain');
  });

  test('a clipboard that refuses everything says so', async () => {
    takeFakeClipboardAway();
    useFakeClipboard({
      write: () => Promise.reject(new Error('no')),
      writeText: () => Promise.reject(new Error('no')),
    });
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    await act(async () => {
      fireEvent.click(item());
    });
    expect(copied).toHaveBeenCalledWith('failed');
  });

  test('if the text was changed while the menu was open, nothing is copied', async () => {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    again('something else entirely');
    await act(async () => {
      fireEvent.click(item());
    });
    expect(clipboard.write).not.toHaveBeenCalled();
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(copied).not.toHaveBeenCalled();
    expect(menu()).toBeNull();
  });
});

describe('every way it closes', () => {
  function openMenu(): HTMLElement {
    const view = showText('hello world');
    selectAll(view);
    rightClick(view);
    return view;
  }

  test('Escape closes it, copies nothing and gives the keyboard back to the text', () => {
    const view = openMenu();
    fireEvent.keyDown(item(), { key: 'Escape' });
    expect(menu()).toBeNull();
    expect(view).toHaveFocus();
    expect(clipboard.write).not.toHaveBeenCalled();
    expect(copied).not.toHaveBeenCalled();
  });

  test('Tab closes it and the keyboard is back in the text, so Tab goes on from there', () => {
    const view = openMenu();
    fireEvent.keyDown(item(), { key: 'Tab' });
    expect(menu()).toBeNull();
    expect(view).toHaveFocus();
  });

  test('a press beside the menu closes it', () => {
    openMenu();
    fireEvent.pointerDown(screen.getByText('Outside the view'));
    expect(menu()).toBeNull();
    expect(clipboard.write).not.toHaveBeenCalled();
  });

  test('a press on the menu does not close it', () => {
    openMenu();
    fireEvent.pointerDown(item());
    expect(menu()).toBeInTheDocument();
  });

  test('a new window size closes it', () => {
    openMenu();
    fireEvent(window, new Event('resize'));
    expect(menu()).toBeNull();
  });

  test('scrolling anything closes it', () => {
    const view = openMenu();
    fireEvent.scroll(view);
    expect(menu()).toBeNull();
  });

  test('Enter on the item copies, and the keyboard goes back to the text', async () => {
    const view = openMenu();
    // A real browser turns Enter on a button into a click. jsdom does not.
    fireEvent.keyDown(item(), { key: 'Enter' });
    await act(async () => {
      fireEvent.click(item());
    });
    expect(copied).toHaveBeenCalledWith('bold');
    expect(menu()).toBeNull();
    expect(view).toHaveFocus();
  });

  test('a click with the mouse does not pull the keyboard into the text', async () => {
    const view = openMenu();
    await act(async () => {
      fireEvent.click(item());
    });
    expect(view).not.toHaveFocus();
  });
});

// Safari drops the page selection when the focus moves to another element,
// and jsdom does the same. The menu moves the focus twice, to its item when it
// opens and back to the text when the keyboard was used, so each time the
// selection is put back. The browser tests check it in the real thing.
describe('the selection stays through the menu', () => {
  const SELECTED = 'hello world';
  const selected = () => document.getSelection()?.toString();

  test('it is still the selection with the menu open', () => {
    const view = showText(SELECTED);
    selectAll(view);
    rightClick(view);
    expect(item()).toHaveFocus();
    expect(selected()).toBe(SELECTED);
  });

  test('after Escape it is the selection in the text, which has the keyboard', () => {
    const view = showText(SELECTED);
    selectAll(view);
    rightClick(view);
    fireEvent.keyDown(item(), { key: 'Escape' });
    expect(view).toHaveFocus();
    expect(selected()).toBe(SELECTED);
  });

  test('after Tab too', () => {
    const view = showText(SELECTED);
    selectAll(view);
    rightClick(view);
    fireEvent.keyDown(item(), { key: 'Tab' });
    expect(view).toHaveFocus();
    expect(selected()).toBe(SELECTED);
  });

  test('a range the text has since emptied is not put back', () => {
    const view = showText(SELECTED);
    selectAll(view);
    rightClick(view);
    // The text is changed under the menu, which empties the kept range.
    again('something else');
    const addRange = vi.spyOn(Selection.prototype, 'addRange');
    fireEvent.keyDown(item(), { key: 'Escape' });
    expect(addRange).not.toHaveBeenCalled();
    addRange.mockRestore();
  });

  test('a selection that is already there is left alone', () => {
    const view = showText(SELECTED);
    const range = selectAll(view);
    const removeAll = vi.spyOn(Selection.prototype, 'removeAllRanges');
    // A browser that keeps the selection through a focus change: here the
    // focus does not touch it.
    const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(() => {});
    rightClick(view);
    expect(removeAll).not.toHaveBeenCalled();
    expect(document.getSelection()?.getRangeAt(0)).toBe(range);
    focus.mockRestore();
    removeAll.mockRestore();
  });
});
