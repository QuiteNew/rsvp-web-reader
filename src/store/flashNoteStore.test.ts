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
    removeItem: (key: string) => {
      items.delete(key);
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
  removeItem: (): void => {
    throw new Error('no storage');
  },
};

describe('the note about flashing', () => {
  test('is on in a new browser, and nothing is written by asking', () => {
    const kept = storage();
    const note = new FlashNoteStore(kept);
    expect(note.seen()).toBe(false);
    expect(note.isOff()).toBe(false);
    expect(kept.items.size).toBe(0);
  });

  test('Start reading keeps it away for this visit only, and writes nothing', () => {
    const kept = storage();
    const here = new FlashNoteStore(kept);
    here.markSeen();
    expect(here.seen()).toBe(true);
    expect(here.isOff()).toBe(false);
    expect(kept.items.size).toBe(0);
    // The next visit has a new store over the same storage.
    expect(new FlashNoteStore(kept).seen()).toBe(false);
  });

  test('turned off, it is remembered under its own key, for the next visit too', () => {
    const kept = storage();
    new FlashNoteStore(kept).turnOff();
    expect([...kept.items.keys()]).toEqual([FLASH_NOTE_KEY]);
    const next = new FlashNoteStore(kept);
    expect(next.isOff()).toBe(true);
    expect(next.seen()).toBe(true);
  });

  test('an old answer, from when Start reading was remembered for good, keeps it off', () => {
    const next = new FlashNoteStore(storage({ [FLASH_NOTE_KEY]: 'yes' }));
    expect(next.isOff()).toBe(true);
    expect(next.seen()).toBe(true);
  });

  test('turned on again, the key is gone and the note comes before the next start', () => {
    const kept = storage();
    const here = new FlashNoteStore(kept);
    here.turnOff();
    here.turnOn();
    expect(kept.items.size).toBe(0);
    expect(here.isOff()).toBe(false);
    expect(here.seen()).toBe(false);
    expect(new FlashNoteStore(kept).seen()).toBe(false);
  });

  test('turned on, it comes back also after Start reading on this visit', () => {
    const here = new FlashNoteStore(storage());
    here.markSeen();
    here.turnOn();
    expect(here.seen()).toBe(false);
  });

  test('a change made in another tab counts at once', () => {
    const kept = storage();
    const here = new FlashNoteStore(kept);
    expect(here.seen()).toBe(false);
    new FlashNoteStore(kept).turnOff();
    expect(here.seen()).toBe(true);
    new FlashNoteStore(kept).turnOn();
    expect(here.seen()).toBe(false);
  });

  test('with its key gone, as when the browser data is cleared, it shows again', () => {
    const kept = storage({ [FLASH_NOTE_KEY]: 'yes' });
    const here = new FlashNoteStore(kept);
    expect(here.seen()).toBe(true);
    kept.items.clear();
    expect(here.seen()).toBe(false);
  });

  test('with no storage at all, turning it off lasts for this visit', () => {
    const here = new FlashNoteStore(null);
    expect(here.seen()).toBe(false);
    here.turnOff();
    expect(here.isOff()).toBe(true);
    expect(new FlashNoteStore(null).isOff()).toBe(false);
    here.turnOn();
    expect(here.isOff()).toBe(false);
  });

  test('with storage that refuses, nothing throws and the answers last for this visit', () => {
    const here = new FlashNoteStore(refusing);
    expect(here.seen()).toBe(false);
    here.markSeen();
    expect(here.seen()).toBe(true);
    here.turnOff();
    expect(here.isOff()).toBe(true);
    here.turnOn();
    expect(here.isOff()).toBe(false);
  });
});
