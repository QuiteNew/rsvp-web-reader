import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library, type Transcript } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// Renaming a transcript from the sidebar, on the whole page. The rules are the
// desktop's (test_sidebar_rows.py), the row on its own is tested in
// Sidebar.test.tsx. These are about what the page does with it: the header,
// the saved library, a reading that is going on, and the keys.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

// Numbered words, so the word on screen says how far the reader has got.
const NUMBERED = Array.from({ length: 200 }, (_, i) => `w${i + 1}`).join(' ');

function transcript(id: number, title: string): Transcript {
  return { ...TRANSCRIPT_DEFAULTS, id, title, space: 'General', rawText: NUMBERED };
}

const LIBRARY: Library = {
  ...EMPTY_LIBRARY,
  nextId: 3,
  transcripts: [transcript(1, 'beta'), transcript(2, 'Alpha')],
};

interface Page {
  readonly clock: FakeClock;
  readonly store: SavedLibraryStore;
  readonly persistence: MemoryPersistence<Library>;
}

function openPage(): Page {
  const clock = new FakeClock();
  const persistence = new MemoryPersistence<Library>();
  const store = SavedLibraryStore.ready(persistence, LIBRARY);
  const note = new FlashNoteStore(null);
  note.markSeen();
  render(
    <App
      store={store}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={clock}
      visibility={new FakeVisibility()}
    />,
  );
  return { clock, store, persistence };
}

const pencil = (title: string) => screen.getByRole('button', { name: `Rename ${title}` });
const box = (title: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name: `New name for ${title}` });

function rename(title: string, to: string): void {
  fireEvent.click(pencil(title));
  const input = box(title);
  fireEvent.change(input, { target: { value: to } });
  fireEvent.submit(input.form as HTMLFormElement);
}

function titles(): string[] {
  return within(screen.getByRole('list'))
    .getAllByRole('button')
    .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
    .map((button) => button.textContent);
}

const header = () => screen.getByRole('heading', { level: 1 });

// Opens a transcript and plays it. A transcript that was not stopped opens in
// the reader, paused.
function startReading(title: string): void {
  fireEvent.click(screen.getByRole('button', { name: title }));
  fireEvent.click(screen.getByRole('button', { name: 'Play' }));
}

function read(page: Page, ms: number): void {
  act(() => {
    page.clock.advance(ms);
  });
}

function wordsReadSoFar(): number {
  return Number(screen.getByTestId('word').textContent.replace('w', '')) - 1;
}

describe('renaming on the page', () => {
  test('the new title is in the list and in the saved library', async () => {
    const page = openPage();
    rename('beta', 'Chapter two');
    expect(titles()).toEqual(['Chapter two', 'Alpha']);
    await act(() => page.store.flush());
    const saved = page.persistence.writes.at(-1);
    expect(saved?.transcripts.map((t) => t.title)).toEqual(['Chapter two', 'Alpha']);
  });

  test('the header follows when the open transcript is renamed', () => {
    openPage();
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    expect(header()).toHaveTextContent('beta');
    rename('beta', 'Chapter two');
    expect(header()).toHaveTextContent('Chapter two');
  });

  test('renaming one that is not open leaves the header alone', () => {
    openPage();
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    rename('Alpha', 'Chapter two');
    expect(header()).toHaveTextContent('beta');
  });

  test('a double click on a title opens that transcript and offers the new title', () => {
    openPage();
    const title = screen.getByRole('button', { name: 'Alpha' });
    fireEvent.click(title);
    fireEvent.click(title);
    fireEvent.doubleClick(title);
    expect(header()).toHaveTextContent('Alpha');
    expect(box('Alpha')).toHaveFocus();
  });

  test('an empty or unchanged title changes nothing, the saved library included', async () => {
    const page = openPage();
    await act(() => page.store.flush());
    const writes = page.persistence.writes.length;
    rename('beta', '   ');
    rename('beta', ' beta ');
    expect(titles()).toEqual(['beta', 'Alpha']);
    await act(() => page.store.flush());
    expect(page.persistence.writes.length).toBe(writes);
  });
});

describe('renaming while reading', () => {
  test('the reading goes on where it was, and counts as one session', () => {
    const page = openPage();
    startReading('beta');
    read(page, 4000);
    const before = wordsReadSoFar();
    expect(before).toBeGreaterThan(0);

    rename('beta', 'Chapter two');

    // Not restarted, not paused, not stopped.
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(wordsReadSoFar()).toBe(before);
    read(page, 1000);
    expect(wordsReadSoFar()).toBeGreaterThan(before);

    // One session of 5 seconds, not two. A reload of the reader would have
    // closed the first part and counted it as a read of its own.
    fireEvent.click(screen.getByRole('button', { name: 'Stop reading' }));
    const t = page.store.getSnapshot().transcripts.find((x) => x.id === 1);
    expect(t?.title).toBe('Chapter two');
    expect(t?.timesRead).toBe(1);
    expect(t?.totalTimeSpentSeconds).toBe(5);
  });

  test('Escape in the box gives up the rename and does not also stop the reading', () => {
    const page = openPage();
    startReading('beta');
    read(page, 1000);
    fireEvent.click(pencil('beta'));
    fireEvent.change(box('beta'), { target: { value: 'Never saved' } });
    fireEvent.keyDown(box('beta'), { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
    expect(titles()).toEqual(['beta', 'Alpha']);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(screen.queryByLabelText('Transcript text')).toBeNull();
  });

  test('typing in the box is not a reading shortcut', () => {
    const page = openPage();
    startReading('beta');
    read(page, 2000);
    const before = wordsReadSoFar();
    const speed = () => (screen.getByRole('slider', { name: 'Speed' }) as HTMLInputElement).value;
    const wpm = speed();
    fireEvent.click(pencil('beta'));
    const input = box('beta');
    for (const key of [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'r', 'b', 'c']) {
      // Not cancelled, so the box still gets the key as a letter or a move.
      expect(fireEvent.keyDown(input, { key })).toBe(true);
    }
    expect(speed()).toBe(wpm);
    expect(wordsReadSoFar()).toBe(before);
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
  });

  test('with the box closed, Escape still stops the reading', () => {
    const page = openPage();
    startReading('beta');
    read(page, 1000);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByLabelText('Transcript text')).toBeVisible();
  });
});

describe('the pencil with a pointer', () => {
  // What a mouse click does: the button takes the focus, the pointer lets go,
  // the click opens the box, and then the page may take the focus off a button.
  async function clickWithPointer(element: HTMLElement): Promise<void> {
    element.focus();
    fireEvent.pointerUp(element);
    fireEvent.click(element);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  test('a click leaves the keyboard in the box', async () => {
    openPage();
    await clickWithPointer(pencil('beta'));
    expect(box('beta')).toHaveFocus();
  });
});
