import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { BoldText } from './BoldText';
import { boldPayload, copyRange, copyWithBold, selectedPieces } from './boldCopy';

const P = '<p style="margin:0">';

afterEach(() => {
  document.getSelection()?.removeAllRanges();
});

function showText(text: string, onCopied: () => void = () => {}): HTMLElement {
  render(
    <>
      <p>Outside the view</p>
      <BoldText
        className=""
        label="Transcript text"
        placeholder=""
        text={text}
        onCopied={onCopied}
      />
    </>,
  );
  return screen.getByRole('textbox', { name: 'Transcript text' });
}

// Selects from one place to another, each given as the text node it is in
// and an offset into it.
function select(start: [Node, number], end: [Node, number]): Range {
  const range = document.createRange();
  range.setStart(...start);
  range.setEnd(...end);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return range;
}

// The text nodes of the view, in order.
function textNodes(view: Element): Text[] {
  const walker = document.createTreeWalker(view, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    nodes.push(node as Text);
  }
  return nodes;
}

// A copy event as the browser sends it, with a clipboard to look into.
function copyEvent(): { event: ClipboardEvent; data: Map<string, string>; stopped: () => boolean } {
  const data = new Map<string, string>();
  let stopped = false;
  const event = {
    clipboardData: {
      setData: (kind: string, value: string) => {
        data.set(kind, value);
      },
    },
    preventDefault: () => {
      stopped = true;
    },
  } as unknown as ClipboardEvent;
  return { event, data, stopped: () => stopped };
}

describe('the pieces of a selection', () => {
  test('a whole text, plain and bold', () => {
    const view = showText('The well-known reader');
    const nodes = textNodes(view);
    const last = nodes[nodes.length - 1]!;
    const range = select([nodes[0]!, 0], [last, last.length]);
    expect(selectedPieces(range, view)).toEqual([
      { text: 'Th', bold: true },
      { text: 'e ', bold: false },
      { text: 'we', bold: true },
      { text: 'll-', bold: false },
      { text: 'kno', bold: true },
      { text: 'wn ', bold: false },
      { text: 'rea', bold: true },
      { text: 'der', bold: false },
    ]);
  });

  test('a selection that starts in the middle of a bold piece keeps it bold', () => {
    const view = showText('reading slowly');
    const [readStart, , slowStart] = textNodes(view);
    // From the "e" of "read" to the "l" of "slow".
    const range = select([readStart!, 1], [slowStart!, 2]);
    expect(selectedPieces(range, view)).toEqual([
      { text: 'ead', bold: true },
      { text: 'ing ', bold: false },
      { text: 'sl', bold: true },
    ]);
  });

  test('a selection inside one bold piece is bold', () => {
    const view = showText('reading');
    const [readStart] = textNodes(view);
    const range = select([readStart!, 1], [readStart!, 3]);
    expect(selectedPieces(range, view)).toEqual([{ text: 'ea', bold: true }]);
  });
});

describe('copying', () => {
  test('puts the plain text and the HTML with bold on the clipboard', () => {
    const view = showText('hello world\n\nnext line');
    const nodes = textNodes(view);
    const last = nodes[nodes.length - 1]!;
    select([nodes[0]!, 0], [last, last.length]);
    const { event, data, stopped } = copyEvent();
    expect(copyWithBold(event, view)).toBe('bold');
    expect(data.get('text/plain')).toBe('hello world\n\nnext line');
    expect(data.get('text/html')).toBe(
      `${P}<b>hel</b>lo <b>wor</b>ld</p>${P}&nbsp;</p>${P}<b>ne</b>xt <b>li</b>ne</p>`,
    );
    // The browser's own copy would put the text there a second time.
    expect(stopped()).toBe(true);
  });

  test('an emoji does not move the bold', () => {
    const view = showText('hi \u{1F600} world');
    const nodes = textNodes(view);
    const last = nodes[nodes.length - 1]!;
    select([nodes[0]!, 0], [last, last.length]);
    const { event, data } = copyEvent();
    copyWithBold(event, view);
    expect(data.get('text/html')).toBe(`${P}<b>h</b>i \u{1F600} <b>wor</b>ld</p>`);
  });

  test('a selection that reaches outside the view is left to the browser, plain', () => {
    const view = showText('hello world');
    const outside = screen.getByText('Outside the view').firstChild!;
    const [first] = textNodes(view);
    select([outside, 0], [first!, 2]);
    const { event, data, stopped } = copyEvent();
    expect(copyWithBold(event, view)).toBe('plain');
    expect(data.size).toBe(0);
    expect(stopped()).toBe(false);
  });

  test('a selection outside the view is none of its business', () => {
    const view = showText('hello world');
    const outside = screen.getByText('Outside the view').firstChild!;
    select([outside, 0], [outside, 7]);
    const { event, data, stopped } = copyEvent();
    expect(copyWithBold(event, view)).toBe('nothing');
    expect(data.size).toBe(0);
    expect(stopped()).toBe(false);
  });

  test('nothing selected is left to the browser', () => {
    const view = showText('hello world');
    const { event, data, stopped } = copyEvent();
    expect(copyWithBold(event, view)).toBe('nothing');
    expect(data.size).toBe(0);
    expect(stopped()).toBe(false);
  });

  test('a cursor with nothing selected in the view is nothing too', () => {
    const view = showText('hello world');
    const [first] = textNodes(view);
    select([first!, 2], [first!, 2]);
    const { event, data } = copyEvent();
    expect(copyWithBold(event, view)).toBe('nothing');
    expect(data.size).toBe(0);
  });

  test('without a clipboard the browser copies the plain text', () => {
    const view = showText('hello world');
    const [first] = textNodes(view);
    select([first!, 0], [first!, 2]);
    const event = { clipboardData: null, preventDefault: () => {} } as unknown as ClipboardEvent;
    expect(copyWithBold(event, view)).toBe('plain');
  });
});

describe('telling the page about a copy', () => {
  // The event goes to the view, as a real Ctrl+C does, and the listener on
  // the document picks it up.
  function copyInView(view: HTMLElement): { stopped: boolean } {
    const clipboard = { setData: () => {} };
    const sent = fireEvent.copy(view, { clipboardData: clipboard });
    return { stopped: !sent };
  }

  test('a copy with the bold says bold', () => {
    const copied = vi.fn();
    const view = showText('hello world', copied);
    const [first] = textNodes(view);
    select([first!, 0], [first!, 3]);
    expect(copyInView(view).stopped).toBe(true);
    expect(copied).toHaveBeenCalledTimes(1);
    expect(copied).toHaveBeenCalledWith('bold');
  });

  test('a copy the browser makes plain says plain', () => {
    const copied = vi.fn();
    const view = showText('hello world', copied);
    const outside = screen.getByText('Outside the view').firstChild!;
    const [first] = textNodes(view);
    select([outside, 0], [first!, 2]);
    copyInView(view);
    expect(copied).toHaveBeenCalledTimes(1);
    expect(copied).toHaveBeenCalledWith('plain');
  });

  test('a copy that has nothing to do with the view says nothing', () => {
    const copied = vi.fn();
    const view = showText('hello world', copied);
    copyInView(view);
    const outside = screen.getByText('Outside the view').firstChild!;
    select([outside, 0], [outside, 7]);
    copyInView(view);
    expect(copied).not.toHaveBeenCalled();
  });
});

// A clipboard to look into. What a ClipboardItem was given is kept on the
// item, so the test can read it back.
interface FakeItem {
  readonly parts: Record<string, Blob>;
}

class FakeClipboardItem implements FakeItem {
  readonly parts: Record<string, Blob>;

  constructor(parts: Record<string, Blob>) {
    this.parts = parts;
  }
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(String(reader.result));
    };
    reader.onerror = () => {
      reject(new Error('could not read the blob'));
    };
    reader.readAsText(blob);
  });
}

interface FakeClipboard {
  readonly write: ReturnType<typeof vi.fn>;
  readonly writeText: ReturnType<typeof vi.fn>;
}

function useClipboard(
  options: { write?: () => Promise<void>; writeText?: () => Promise<void>; items?: boolean } = {},
): FakeClipboard {
  const write = vi.fn(options.write ?? (() => Promise.resolve()));
  const writeText = vi.fn(options.writeText ?? (() => Promise.resolve()));
  Object.defineProperty(navigator, 'clipboard', {
    value: { write, writeText },
    configurable: true,
  });
  if (options.items !== false) vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  return { write, writeText };
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'clipboard');
});

function selectAllOf(view: HTMLElement): Range {
  const nodes = textNodes(view);
  const last = nodes[nodes.length - 1]!;
  return select([nodes[0]!, 0], [last, last.length]);
}

describe('what a selection puts on the clipboard', () => {
  test('the plain text and the HTML with the bold', () => {
    const view = showText('hello world\nnext line');
    expect(boldPayload(selectAllOf(view), view)).toEqual({
      plain: 'hello world\nnext line',
      html: `${P}<b>hel</b>lo <b>wor</b>ld</p>${P}<b>ne</b>xt <b>li</b>ne</p>`,
    });
  });

  test('a selection from the middle of a bold piece keeps it bold', () => {
    const view = showText('reading slowly');
    const [readStart, , slowStart] = textNodes(view);
    const range = select([readStart!, 1], [slowStart!, 2]);
    expect(boldPayload(range, view)).toEqual({
      plain: 'eading sl',
      html: `${P}<b>ead</b>ing <b>sl</b></p>`,
    });
  });
});

describe('copying a selection from a click', () => {
  test('the HTML and the plain text go to the clipboard in one item', async () => {
    const clipboard = useClipboard();
    const view = showText('hello world');
    expect(await copyRange(selectAllOf(view), view)).toBe('bold');
    expect(clipboard.write).toHaveBeenCalledTimes(1);
    const [items] = clipboard.write.mock.calls[0] as [FakeItem[]];
    expect(items).toHaveLength(1);
    const parts = items[0]!.parts;
    expect(Object.keys(parts).sort()).toEqual(['text/html', 'text/plain']);
    expect(parts['text/plain']!.type).toBe('text/plain');
    expect(parts['text/html']!.type).toBe('text/html');
    expect(await readBlob(parts['text/plain']!)).toBe('hello world');
    expect(await readBlob(parts['text/html']!)).toBe(`${P}<b>hel</b>lo <b>wor</b>ld</p>`);
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  test('the write is asked for before anything is awaited, while the click still counts', () => {
    const clipboard = useClipboard();
    const view = showText('hello world');
    void copyRange(selectAllOf(view), view);
    expect(clipboard.write).toHaveBeenCalledTimes(1);
  });

  test('a clipboard that refuses the HTML gets the plain text', async () => {
    const clipboard = useClipboard({ write: () => Promise.reject(new Error('no')) });
    const view = showText('hello world');
    expect(await copyRange(selectAllOf(view), view)).toBe('plain');
    expect(clipboard.writeText).toHaveBeenCalledWith('hello world');
  });

  test('a browser without ClipboardItem gets the plain text', async () => {
    const clipboard = useClipboard({ items: false });
    const view = showText('hello world');
    expect(await copyRange(selectAllOf(view), view)).toBe('plain');
    expect(clipboard.write).not.toHaveBeenCalled();
    expect(clipboard.writeText).toHaveBeenCalledWith('hello world');
  });

  test('a clipboard that refuses everything is a failure, not a copy', async () => {
    useClipboard({
      write: () => Promise.reject(new Error('no')),
      writeText: () => Promise.reject(new Error('no')),
    });
    const view = showText('hello world');
    expect(await copyRange(selectAllOf(view), view)).toBe('failed');
  });

  test('no clipboard at all is a failure too', async () => {
    const view = showText('hello world');
    expect(await copyRange(selectAllOf(view), view)).toBe('failed');
  });

  test('the range kept from the right click is copied, whatever is selected now', async () => {
    const clipboard = useClipboard();
    const view = showText('hello world');
    const kept = selectAllOf(view);
    document.getSelection()?.removeAllRanges();
    expect(await copyRange(kept, view)).toBe('bold');
    const [items] = clipboard.write.mock.calls[0] as [FakeItem[]];
    expect(await readBlob(items[0]!.parts['text/plain']!)).toBe('hello world');
  });
});

describe('select all', () => {
  test('Ctrl+A in the view selects its text only', () => {
    const view = showText('hello world');
    fireEvent.keyDown(view, { key: 'a', ctrlKey: true });
    expect(document.getSelection()?.toString()).toBe('hello world');
  });

  test('Cmd+A on a Mac does the same', () => {
    const view = showText('hello world');
    fireEvent.keyDown(view, { key: 'a', metaKey: true });
    expect(document.getSelection()?.toString()).toBe('hello world');
  });

  test('a plain A does nothing', () => {
    const view = showText('hello world');
    fireEvent.keyDown(view, { key: 'a' });
    expect(document.getSelection()?.toString()).toBe('');
  });
});
