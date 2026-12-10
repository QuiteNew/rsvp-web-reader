import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library, type Transcript } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// Moving a transcript to another Space, on the whole page. The rules are the
// desktop's (gui/app.py _handle_move_requested and _handle_move_confirmed,
// tests/test_space_and_move_guards.py and test_sidebar_rows.py): a window that
// offers every Space but the transcript's own, a message instead when there is
// no other one, and a moved transcript that is open stays open.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

// Numbered words, so the word on screen says how far the reader has got.
const NUMBERED = Array.from({ length: 200 }, (_, i) => `w${i + 1}`).join(' ');

function transcript(id: number, title: string, space: string): Transcript {
  return { ...TRANSCRIPT_DEFAULTS, id, title, space, rawText: NUMBERED };
}

const THREE_SPACES: Library = {
  ...EMPTY_LIBRARY,
  nextId: 4,
  spaces: ['General', 'Work', 'Home'],
  transcripts: [
    transcript(1, 'beta', 'General'),
    transcript(2, 'Alpha', 'General'),
    transcript(3, 'Report', 'Work'),
  ],
};

const ONE_SPACE: Library = {
  ...EMPTY_LIBRARY,
  nextId: 2,
  transcripts: [transcript(1, 'beta', 'General')],
};

interface Page {
  readonly clock: FakeClock;
  readonly store: SavedLibraryStore;
  readonly persistence: MemoryPersistence<Library>;
  readonly unmount: () => void;
}

function openPage(persistence: MemoryPersistence<Library>, store: SavedLibraryStore): Page {
  const clock = new FakeClock();
  const note = new FlashNoteStore(null);
  note.markSeen();
  const { unmount } = render(
    <App
      store={store}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={clock}
      visibility={new FakeVisibility()}
    />,
  );
  return { clock, store, persistence, unmount };
}

function renderPage(library: Library = THREE_SPACES): Page {
  const persistence = new MemoryPersistence<Library>();
  return openPage(persistence, SavedLibraryStore.ready(persistence, library));
}

// A reload, as far as the page can tell: the old page goes away and a new one
// opens on what was saved, with the same localStorage.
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

const moveButton = (title: string) => screen.getByRole('button', { name: `Move ${title}` });
const window_ = () => screen.getByRole('dialog', { name: 'Move Transcript' });

function titles(): string[] {
  return within(screen.getByRole('list'))
    .getAllByRole('button')
    .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
    .map((button) => button.textContent);
}

const header = () => screen.getByRole('heading', { level: 1 });

function spaceOf(page: Page, title: string): string | undefined {
  return page.store.getSnapshot().transcripts.find((t) => t.title === title)?.space;
}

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

function pickSpace(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'Select Space' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
}

describe('the Move Transcript window', () => {
  test('offers every Space but the transcript’s own, in the order of the Spaces', () => {
    renderPage();
    fireEvent.click(moveButton('beta'));
    const dialog = window_();
    expect(within(dialog).getByText('Move “beta” to:')).toBeVisible();
    const offered = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(offered).toContain('Work');
    expect(offered).toContain('Home');
    expect(offered).not.toContain('General');
    expect(offered.indexOf('Work')).toBeLessThan(offered.indexOf('Home'));
  });

  test('a transcript in another Space is offered the Spaces around it', () => {
    renderPage({ ...THREE_SPACES, currentSpaceIndex: 1 });
    fireEvent.click(moveButton('Report'));
    const offered = within(window_())
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(offered).toContain('General');
    expect(offered).toContain('Home');
    expect(offered).not.toContain('Work');
    expect(offered.indexOf('General')).toBeLessThan(offered.indexOf('Home'));
  });

  test('a right click on the row opens it, and does not open the transcript', () => {
    renderPage();
    const held = !fireEvent.contextMenu(screen.getByRole('button', { name: 'Alpha' }));
    expect(held).toBe(true);
    expect(within(window_()).getByText('Move “Alpha” to:')).toBeVisible();
    expect(header()).not.toHaveTextContent('Alpha');
  });

  test('picking a Space moves the transcript, closes the window and leaves the list', async () => {
    const page = renderPage();
    // The page may set colours that follow the theme, so the comparison is
    // with the transcript as the page has it, not as the test built it.
    const before = page.store.getSnapshot().transcripts.find((t) => t.id === 1);
    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(titles()).toEqual(['Alpha']);
    expect(spaceOf(page, 'beta')).toBe('Work');
    // Only the Space changed.
    const moved = page.store.getSnapshot().transcripts.find((t) => t.id === 1);
    expect(moved).toEqual({ ...before, space: 'Work' });
    await act(() => page.store.flush());
    expect(page.persistence.writes.at(-1)?.transcripts.map((t) => t.space)).toEqual([
      'Work',
      'General',
      'Work',
    ]);
  });

  test('it is in the list of the Space it went to', () => {
    renderPage();
    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));
    pickSpace('Work');
    expect(titles().sort()).toEqual(['Report', 'beta']);
  });

  test('Escape closes the window and moves nothing', () => {
    const page = renderPage();
    fireEvent.click(moveButton('beta'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(spaceOf(page, 'beta')).toBe('General');
    expect(titles()).toEqual(['beta', 'Alpha']);
  });

  test('Enter moves nothing, since nothing is picked until a Space is', () => {
    const page = renderPage();
    fireEvent.click(moveButton('beta'));
    fireEvent.keyDown(window_(), { key: 'Enter' });
    expect(spaceOf(page, 'beta')).toBe('General');
    expect(window_()).toBeVisible();
  });
});

describe('with only one Space', () => {
  test('a message says so, and nothing can be moved', () => {
    const page = renderPage(ONE_SPACE);
    fireEvent.click(moveButton('beta'));
    const dialog = screen.getByRole('dialog', { name: 'No other spaces' });
    expect(
      within(dialog).getByText(
        "This is your only space. Create another one first, then you'll be able to move transcripts into it.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Move Transcript' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(spaceOf(page, 'beta')).toBe('General');
  });

  test('a right click gives the same message', () => {
    renderPage(ONE_SPACE);
    fireEvent.contextMenu(screen.getByRole('button', { name: 'beta' }));
    expect(screen.getByRole('dialog', { name: 'No other spaces' })).toBeVisible();
  });
});

describe('moving the transcript that is open', () => {
  test('it stays open: the header keeps its title and the reading goes on', () => {
    const page = renderPage();
    startReading('beta');
    read(page, 4000);
    const before = wordsReadSoFar();
    expect(before).toBeGreaterThan(0);

    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));

    expect(header()).toHaveTextContent('beta');
    expect(titles()).toEqual(['Alpha']);
    // Not restarted, paused or stopped.
    expect(screen.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(wordsReadSoFar()).toBe(before);
    read(page, 1000);
    expect(wordsReadSoFar()).toBeGreaterThan(before);
  });

  test('the session still counts for it, once, and not for another transcript', () => {
    const page = renderPage();
    startReading('beta');
    read(page, 4000);
    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));
    read(page, 1000);
    fireEvent.click(screen.getByRole('button', { name: 'Stop reading' }));
    const all = page.store.getSnapshot().transcripts;
    const moved = all.find((t) => t.id === 1);
    expect(moved?.space).toBe('Work');
    expect(moved?.timesRead).toBe(1);
    expect(moved?.totalTimeSpentSeconds).toBe(5);
    expect(all.filter((t) => t.timesRead > 0).map((t) => t.id)).toEqual([1]);
  });

  test('a reload opens it again, in the Space it moved to', async () => {
    const page = renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));
    await reload(page);
    expect(header()).toHaveTextContent('beta');
    expect(titles().sort()).toEqual(['Report', 'beta']);
    expect(screen.getByRole('button', { name: 'beta' })).toHaveAttribute('aria-current', 'true');
  });

  test('no other row is marked as the open one', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    fireEvent.click(moveButton('beta'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Work' }));
    expect(screen.getByRole('button', { name: 'Alpha' })).toHaveAttribute('aria-current', 'false');
  });
});

describe('moving one that is not open', () => {
  test('leaves the open transcript and its header alone', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    fireEvent.click(moveButton('Alpha'));
    fireEvent.click(within(window_()).getByRole('button', { name: 'Home' }));
    expect(header()).toHaveTextContent('beta');
    expect(titles()).toEqual(['beta']);
  });
});
