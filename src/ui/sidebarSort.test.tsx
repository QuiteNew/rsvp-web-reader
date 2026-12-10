import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library, type Transcript } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SETTINGS_KEY } from '../store/schema';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// The sort button of the sidebar on the whole page: the order is kept in the
// settings and comes back at the next visit, and the menu does not give the
// reading shortcuts a chance to fire. The button and the menu on their own
// are tested in Sidebar.test.tsx.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function transcript(id: number, title: string, timesRead: number, seconds: number): Transcript {
  return {
    ...TRANSCRIPT_DEFAULTS,
    id,
    title,
    space: 'General',
    rawText: 'a b c d e f g h',
    timesRead,
    totalTimeSpentSeconds: seconds,
  };
}

// Added in this order: beta, Alpha, gamma. Alpha is the most read, gamma has
// the most time.
const LIBRARY: Library = {
  ...EMPTY_LIBRARY,
  nextId: 4,
  transcripts: [
    transcript(1, 'beta', 2, 300),
    transcript(2, 'Alpha', 5, 100),
    transcript(3, 'gamma', 1, 900),
  ],
};

interface Page {
  readonly clock: FakeClock;
  readonly unmount: () => void;
}

function openPage(library: Library = LIBRARY): Page {
  const clock = new FakeClock();
  const note = new FlashNoteStore(null);
  note.markSeen();
  const persistence = new MemoryPersistence<Library>();
  const { unmount } = render(
    <App
      store={SavedLibraryStore.ready(persistence, library)}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={clock}
      visibility={new FakeVisibility()}
    />,
  );
  return { clock, unmount };
}

function saveSettings(saved: object): void {
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(saved));
}

function savedSort(): unknown {
  const text = window.localStorage.getItem(SETTINGS_KEY);
  return text === null ? undefined : (JSON.parse(text) as Record<string, unknown>).transcript_sort;
}

function titles(): string[] {
  return within(screen.getByRole('list'))
    .getAllByRole('button')
    .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
    .map((button) => button.textContent);
}

function pick(label: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'Sort transcripts' }));
  fireEvent.click(screen.getByRole('menuitemradio', { name: label }));
}

// A transcript that was not stopped opens in the reader, paused. Play starts it.
function startReading(): void {
  fireEvent.click(screen.getByRole('button', { name: 'beta' }));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
}

describe('the sort order of the sidebar, on the page', () => {
  test('a new install lists the transcripts oldest first', () => {
    openPage();
    expect(titles()).toEqual(['beta', 'Alpha', 'gamma']);
    expect(savedSort()).toBeUndefined();
  });

  test('the saved order is the one the list opens in', () => {
    saveSettings({ transcript_sort: 'title_za' });
    openPage();
    expect(titles()).toEqual(['gamma', 'beta', 'Alpha']);
  });

  test('an order that is not one of the six reads as the default', () => {
    saveSettings({ transcript_sort: 'sideways' });
    openPage();
    expect(titles()).toEqual(['beta', 'Alpha', 'gamma']);
  });

  test('picking an order sorts the list and saves the choice', () => {
    openPage();
    pick('Most read');
    expect(titles()).toEqual(['Alpha', 'beta', 'gamma']);
    expect(savedSort()).toBe('most_read');
    pick('Most time spent reading');
    expect(titles()).toEqual(['gamma', 'beta', 'Alpha']);
    expect(savedSort()).toBe('most_time');
  });

  test('the order is there again after a reload, the search text is not', () => {
    const first = openPage();
    pick('Title (A–Z)');
    fireEvent.change(screen.getByLabelText('Search transcripts'), { target: { value: 'a' } });
    first.unmount();
    openPage();
    expect(titles()).toEqual(['Alpha', 'beta', 'gamma']);
    expect(screen.getByLabelText('Search transcripts')).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Sort transcripts' }));
    expect(screen.getByRole('menuitemradio', { name: 'Title (A–Z)' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('picking the order already in use writes nothing', () => {
    openPage();
    pick('Title (A–Z)');
    const write = vi.spyOn(Storage.prototype, 'setItem');
    pick('Title (A–Z)');
    expect(write).not.toHaveBeenCalled();
    pick('Title (Z–A)');
    expect(write).toHaveBeenCalledTimes(1);
  });

  test('opening a transcript does not change the order', () => {
    openPage();
    pick('Title (Z–A)');
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    expect(titles()).toEqual(['gamma', 'beta', 'Alpha']);
  });
});

describe('the sort menu while reading', () => {
  // What a mouse click does to the focus, and then the pointer letting go.
  async function clickWithPointer(element: HTMLElement): Promise<void> {
    element.focus();
    fireEvent.pointerUp(element);
    fireEvent.click(element);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  function speed(): string {
    return (screen.getByRole('slider', { name: 'Speed' }) as HTMLInputElement).value;
  }

  test('a click on the button leaves the keyboard on the order in use', async () => {
    openPage();
    await clickWithPointer(screen.getByRole('button', { name: 'Sort transcripts' }));
    expect(screen.getByRole('menuitemradio', { name: 'Date added (oldest first)' })).toHaveFocus();
  });

  test('the arrows in the menu move through it and leave the speed alone', () => {
    openPage();
    startReading();
    const before = speed();
    fireEvent.click(screen.getByRole('button', { name: 'Sort transcripts' }));
    const focused = document.activeElement as HTMLElement;
    fireEvent.keyDown(focused, { key: 'ArrowUp' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowDown' });
    expect(speed()).toBe(before);
    expect(screen.getByRole('menuitemradio', { name: 'Most read' })).toHaveFocus();
  });

  test('Escape closes the menu and the reading goes on', () => {
    openPage();
    startReading();
    fireEvent.click(screen.getByRole('button', { name: 'Sort transcripts' }));
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Transcript text')).toBeNull();
  });

  test('Space on an item does not pause the reading', () => {
    openPage();
    startReading();
    fireEvent.click(screen.getByRole('button', { name: 'Sort transcripts' }));
    const notStopped = fireEvent.keyDown(document.activeElement as HTMLElement, { key: ' ' });
    // Not cancelled, so the button still gets its own Space.
    expect(notStopped).toBe(true);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  test('with the menu closed Escape still stops the reading', () => {
    openPage();
    startReading();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByLabelText('Transcript text')).toBeInTheDocument();
  });
});
