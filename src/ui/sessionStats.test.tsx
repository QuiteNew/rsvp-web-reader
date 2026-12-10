import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { EMPTY_LIBRARY, type Library } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// What a reading session adds to a transcript's totals, and when. The rules
// for the numbers are the desktop's (TranscriptStore.add_session_stats, tested
// in the store fixtures). These tests are about the page: that a session is
// reported at the moments the desktop reports it, and to the right transcript.
//
// The desktop reports a session when it ends: Stop, switching to another
// transcript, deleting the open one, or closing the app. Pausing reports
// nothing, so the totals do not move while a transcript is only paused.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  // Back to the property jsdom has on the document's prototype.
  Reflect.deleteProperty(document, 'visibilityState');
});

interface Page {
  readonly clock: FakeClock;
  readonly visibility: FakeVisibility;
  readonly store: SavedLibraryStore;
  readonly persistence: MemoryPersistence<Library>;
  readonly unmount: () => void;
}

function openPage(persistence: MemoryPersistence<Library>, store: SavedLibraryStore): Page {
  const clock = new FakeClock();
  const visibility = new FakeVisibility();
  const note = new FlashNoteStore(null);
  note.markSeen();
  const { unmount } = render(
    <App
      store={store}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={clock}
      visibility={visibility}
    />,
  );
  return { clock, visibility, store, persistence, unmount };
}

function renderPage(): Page {
  const persistence = new MemoryPersistence<Library>();
  return openPage(persistence, SavedLibraryStore.ready(persistence, EMPTY_LIBRARY));
}

// A reload, as far as the page can tell: the old page goes away, and a new
// one opens on what was saved, with the same localStorage.
async function reload(page: Page): Promise<Page> {
  await act(() => page.store.flush());
  page.unmount();
  const saved = page.persistence.writes.at(-1);
  const persistence = new MemoryPersistence<Library>(
    saved === undefined ? { kind: 'missing' } : { kind: 'ok', value: saved },
  );
  const next = openPage(persistence, new SavedLibraryStore(persistence));
  await screen.findByRole('heading', { level: 2 });
  return next;
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function addTranscript(title: string): void {
  press('Add transcript');
  press('Blank transcript');
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: title } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
}

// Numbered words, so the word on screen says how many have been read.
const NUMBERED = Array.from({ length: 200 }, (_, i) => `w${i + 1}`).join(' ');

// Adds a transcript, pastes the numbered words and starts reading.
function startReading(title: string): void {
  addTranscript(title);
  fireEvent.change(screen.getByLabelText('Transcript text'), { target: { value: NUMBERED } });
  press('Start reading');
}

function read(page: Page, ms: number): void {
  act(() => {
    page.clock.advance(ms);
  });
}

// The number in the word on screen, minus one: the words the reader has gone
// through on its own since it started at the first word.
function wordsReadSoFar(): number {
  return Number(screen.getByTestId('word').textContent.replace('w', '')) - 1;
}

function totals(page: Page, title: string) {
  const transcript = page.store.getSnapshot().transcripts.find((t) => t.title === title);
  if (transcript === undefined) throw new Error(`no transcript called ${title}`);
  return {
    reads: transcript.timesRead,
    words: transcript.totalWordsRead,
    seconds: transcript.totalTimeSpentSeconds,
  };
}

const NOTHING = { reads: 0, words: 0, seconds: 0 };

describe('Stop', () => {
  test('adds the session to the transcript: one read, its words and its seconds', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 4000);
    const words = wordsReadSoFar();
    expect(words).toBeGreaterThan(10);
    press('Stop reading');
    expect(totals(page, 'Notes')).toEqual({ reads: 1, words, seconds: 4 });
  });

  test('counts a read from 3 seconds, and keeps the words and time of a shorter one', () => {
    const page = renderPage();
    startReading('Short');
    read(page, 2000);
    const words = wordsReadSoFar();
    press('Stop reading');
    expect(totals(page, 'Short')).toEqual({ reads: 0, words, seconds: 2 });
  });

  test('a second session adds to the first', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 4000);
    press('Stop reading');
    press('Start reading');
    read(page, 4000);
    press('Stop reading');
    const t = totals(page, 'Notes');
    expect(t.reads).toBe(2);
    expect(t.seconds).toBe(8);
  });
});

describe('pausing', () => {
  test('reports nothing, and the time paused is not counted when the session ends', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 2000);
    press('Pause');
    // Still nothing in the totals: a session is reported when it ends.
    expect(totals(page, 'Notes')).toEqual(NOTHING);
    read(page, 10_000);
    press('Stop reading');
    expect(totals(page, 'Notes').seconds).toBe(2);
  });
});

describe('leaving a transcript that is being read', () => {
  function openFromList(title: string): void {
    fireEvent.click(within(screen.getByRole('list')).getByRole('button', { name: title }));
  }

  test('opening another transcript reports the session to the one that was read', () => {
    const page = renderPage();
    addTranscript('Other');
    startReading('Notes');
    read(page, 4000);
    const words = wordsReadSoFar();
    openFromList('Other');
    expect(totals(page, 'Notes')).toEqual({ reads: 1, words, seconds: 4 });
    expect(totals(page, 'Other')).toEqual(NOTHING);
  });

  test('adding a transcript reports the session to the one that was read', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 4000);
    addTranscript('Another');
    expect(totals(page, 'Notes').reads).toBe(1);
    expect(totals(page, 'Another')).toEqual(NOTHING);
  });

  test('deleting the open transcript puts nothing on another one', () => {
    const page = renderPage();
    addTranscript('Keep');
    startReading('Delete me');
    read(page, 4000);
    press('Delete Delete me');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(page.store.getSnapshot().transcripts.map((t) => t.title)).toEqual(['Keep']);
    expect(totals(page, 'Keep')).toEqual(NOTHING);
  });
});

describe('a transcript that came back after a reload', () => {
  test('is read to the end of its session like any other', async () => {
    const first = renderPage();
    startReading('Notes');
    read(first, 1000);
    // The old page going away ends its session, which is 1 second, too short
    // to count as a read. It is saved with the library.
    const page = await reload(first);
    // The transcript came back in the reader, paused. Play, read, stop.
    press('Play');
    read(page, 4000);
    // The reader went on from where the first session left it, so all the
    // words so far are the two sessions' words together.
    const words = wordsReadSoFar();
    expect(words).toBeGreaterThan(20);
    press('Stop reading');
    expect(totals(page, 'Notes')).toEqual({ reads: 1, words, seconds: 5 });
  });
});

// A tab put away or closed gives no warning, so the session that is running is
// reported when the page is hidden and when it goes. The page is hidden for two
// listeners: the reader's own (the fake visibility) and the page's, which reads
// the document.
function setPageHidden(page: Page, hidden: boolean): void {
  act(() => {
    page.visibility.setHidden(hidden);
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('leaving the page while reading', () => {
  test('the page going away reports the session that was running', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 4000);
    const words = wordsReadSoFar();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(totals(page, 'Notes')).toEqual({ reads: 1, words, seconds: 4 });
  });

  test('hiding the page reports it too, and a read is not counted twice on coming back', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 4000);
    setPageHidden(page, true);
    expect(totals(page, 'Notes').reads).toBe(1);
    // Nothing counts while the page is hidden.
    read(page, 10_000);
    setPageHidden(page, false);
    read(page, 4000);
    const words = wordsReadSoFar();
    press('Stop reading');
    expect(totals(page, 'Notes')).toEqual({ reads: 1, words, seconds: 8 });
  });

  test('a session in two short parts is one read, counted when the parts reach 3 seconds', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 2000);
    setPageHidden(page, true);
    expect(totals(page, 'Notes').reads).toBe(0);
    setPageHidden(page, false);
    read(page, 2000);
    press('Stop reading');
    expect(totals(page, 'Notes').reads).toBe(1);
    expect(totals(page, 'Notes').seconds).toBe(4);
  });

  test('a session that is paused is reported when the page is left', () => {
    const page = renderPage();
    startReading('Notes');
    read(page, 2000);
    press('Pause');
    setPageHidden(page, true);
    expect(totals(page, 'Notes').seconds).toBe(2);
  });
});
