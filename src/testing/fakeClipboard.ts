// A clipboard that a test can look into, for the code that copies with the
// Clipboard API. jsdom has none, and a real one needs the person's say-so.

import { vi } from 'vitest';

// What a ClipboardItem was given is kept on the item, so a test can read it
// back.
export class FakeClipboardItem {
  readonly parts: Record<string, Blob>;

  constructor(parts: Record<string, Blob>) {
    this.parts = parts;
  }
}

export function readBlob(blob: Blob): Promise<string> {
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

export interface FakeClipboard {
  readonly write: ReturnType<typeof vi.fn>;
  readonly writeText: ReturnType<typeof vi.fn>;
}

export interface FakeClipboardOptions {
  readonly write?: () => Promise<void>;
  readonly writeText?: () => Promise<void>;
  // False for a browser without ClipboardItem.
  readonly items?: boolean;
}

/**
 * Puts the fake clipboard in place. Call takeFakeClipboardAway() after each
 * test.
 */
export function useFakeClipboard(options: FakeClipboardOptions = {}): FakeClipboard {
  const write = vi.fn(options.write ?? (() => Promise.resolve()));
  const writeText = vi.fn(options.writeText ?? (() => Promise.resolve()));
  Object.defineProperty(navigator, 'clipboard', {
    value: { write, writeText },
    configurable: true,
  });
  if (options.items !== false) vi.stubGlobal('ClipboardItem', FakeClipboardItem);
  return { write, writeText };
}

export function takeFakeClipboardAway(): void {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'clipboard');
}

/** The first item of the first write, with each of its parts read as text. */
export async function writtenParts(clipboard: FakeClipboard): Promise<Record<string, string>> {
  const [items] = clipboard.write.mock.calls[0] as [FakeClipboardItem[]];
  const found: Record<string, string> = {};
  for (const [type, blob] of Object.entries(items[0]!.parts)) found[type] = await readBlob(blob);
  return found;
}
