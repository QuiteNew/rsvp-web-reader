import { describe, expect, test } from 'vitest';
import { FlashNoteStore } from './flashNoteStore';
import { FLASH_NOTE_KEY } from './schema';

function storage(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
}

const refusing = {
  getItem: (): string | null => {
    throw new Error('no storage');
  },
  setItem: (): void => {
    throw new Error('no storage');
  },
};

describe('the note about flashing', () => {
  test('is not answered in a new browser, and nothing is written by asking', () => {
    const kept = storage();
    expect(new FlashNoteStore(kept).seen()).toBe(false);
    expect(kept.items.size).toBe(0);
  });

  test('once answered, is remembered under its own key, for the next visit too', () => {
    const kept = storage();
    new FlashNoteStore(kept).markSeen();
    expect([...kept.items.keys()]).toEqual([FLASH_NOTE_KEY]);
    expect(new FlashNoteStore(kept).seen()).toBe(true);
  });

  test('an answer given in another tab counts at once', () => {
    const kept = storage();
    const here = new FlashNoteStore(kept);
    expect(here.seen()).toBe(false);
    new FlashNoteStore(kept).markSeen();
    expect(here.seen()).toBe(true);
  });

  test('with its key gone, as when the browser data is cleared, it shows again', () => {
    const kept = storage({ [FLASH_NOTE_KEY]: 'yes' });
    const here = new FlashNoteStore(kept);
    expect(here.seen()).toBe(true);
    kept.items.clear();
    expect(here.seen()).toBe(false);
  });

  test('with no storage at all, the answer lasts for this visit', () => {
    const here = new FlashNoteStore(null);
    expect(here.seen()).toBe(false);
    here.markSeen();
    expect(here.seen()).toBe(true);
    expect(new FlashNoteStore(null).seen()).toBe(false);
  });

  test('with storage that refuses, nothing throws and the answer lasts for this visit', () => {
    const here = new FlashNoteStore(refusing);
    expect(here.seen()).toBe(false);
    here.markSeen();
    expect(here.seen()).toBe(true);
  });
});
