import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { currentSpace } from '../core/library';
import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// The Space in the title window, on the whole page. The desktop's New
// Transcript window asks for a title and a Space, an option menu that starts
// on the Space you are in (gui/components/add_transcript_dialog.py), and the
// same window serves a file picked for import. The new transcript goes into
// the Space that was picked, and nothing else changes: the page stays in the
// Space it was in (gui/app.py, _handle_new_transcript). The web also opens
// the new transcript as text to edit, as it did before, and that stays.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const THREE_SPACES: Library = {
  ...EMPTY_LIBRARY,
  nextId: 2,
  spaces: ['General', 'Work', 'Home'],
  currentSpaceIndex: 1,
  transcripts: [{ ...TRANSCRIPT_DEFAULTS, id: 1, title: 'Report', space: 'Work' }],
};

function renderPage(library: Library = THREE_SPACES): SavedLibraryStore {
  const store = SavedLibraryStore.ready(new MemoryPersistence<Library>(), library);
  const note = new FlashNoteStore(null);
  note.markSeen();
  render(
    <App
      store={store}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={new FakeClock()}
      visibility={new FakeVisibility()}
    />,
  );
  return store;
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function openTitleWindow(): HTMLElement {
  press('Add transcript');
  press('Blank transcript');
  return screen.getByRole('dialog', { name: 'Add Transcript' });
}

function picker(dialog: HTMLElement): HTMLSelectElement {
  return within(dialog).getByRole<HTMLSelectElement>('combobox', { name: 'Space' });
}

function sidebarTitles(): string[] {
  const list = screen.queryByRole('list');
  if (list === null) return [];
  return within(list)
    .getAllByRole('button')
    .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
    .map((button) => button.textContent);
}

function create(dialog: HTMLElement, title: string, space?: string): void {
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Transcript title' }), {
    target: { value: title },
  });
  if (space !== undefined) fireEvent.change(picker(dialog), { target: { value: space } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
}

describe('the title window', () => {
  test('asks for a Space, every Space in order, starting on the one you are in', () => {
    renderPage();
    const dialog = openTitleWindow();
    const space = picker(dialog);
    expect([...space.options].map((option) => option.textContent)).toEqual([
      'General',
      'Work',
      'Home',
    ]);
    expect(space).toHaveValue('Work');
  });

  test('starts on the Space you are in, whichever it is', () => {
    renderPage({ ...THREE_SPACES, currentSpaceIndex: 2 });
    expect(picker(openTitleWindow())).toHaveValue('Home');
  });

  test('a library with one Space still asks, with that one', () => {
    renderPage({ ...EMPTY_LIBRARY, spaces: ['General'], transcripts: [] });
    const space = picker(openTitleWindow());
    expect([...space.options].map((option) => option.textContent)).toEqual(['General']);
  });

  test('has the title box first, with the keyboard on it', () => {
    renderPage();
    const dialog = openTitleWindow();
    expect(within(dialog).getByRole('textbox', { name: 'Transcript title' })).toHaveFocus();
  });

  test('left alone, the transcript goes into the Space you are in, as before', () => {
    const store = renderPage();
    create(openTitleWindow(), 'Minutes');
    const added = store.getSnapshot().transcripts.find((t) => t.title === 'Minutes');
    expect(added?.space).toBe('Work');
    expect(sidebarTitles()).toEqual(['Report', 'Minutes']);
  });

  test('a picked Space is where the transcript goes, and the page stays where it was', () => {
    const store = renderPage();
    create(openTitleWindow(), 'Minutes', 'Home');
    const added = store.getSnapshot().transcripts.find((t) => t.title === 'Minutes');
    expect(added?.space).toBe('Home');
    expect(currentSpace(store.getSnapshot())).toBe('Work');
    // The list shows the Space you are in, and the new transcript is not in it.
    expect(sidebarTitles()).toEqual(['Report']);
  });

  test('the new transcript is still opened as text to edit, in any Space', () => {
    renderPage();
    create(openTitleWindow(), 'Minutes', 'Home');
    expect(screen.getByLabelText('Transcript text')).toHaveValue('');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Minutes');
  });

  test('Enter in the title box adds it to the picked Space', () => {
    const store = renderPage();
    const dialog = openTitleWindow();
    fireEvent.change(picker(dialog), { target: { value: 'General' } });
    const title = within(dialog).getByRole('textbox', { name: 'Transcript title' });
    fireEvent.change(title, { target: { value: 'Minutes' } });
    fireEvent.submit(title);
    const added = store.getSnapshot().transcripts.find((t) => t.title === 'Minutes');
    expect(added?.space).toBe('General');
  });

  test('an empty title is refused, with another Space picked, and nothing is added', () => {
    const store = renderPage();
    const dialog = openTitleWindow();
    fireEvent.change(picker(dialog), { target: { value: 'Home' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    expect(store.getSnapshot().transcripts).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Add Transcript' })).toBeVisible();
    expect(within(dialog).getByRole('textbox', { name: 'Transcript title' })).toBeInvalid();
  });

  test('Cancel adds nothing, whatever was picked', () => {
    const store = renderPage();
    const dialog = openTitleWindow();
    fireEvent.change(picker(dialog), { target: { value: 'Home' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.getSnapshot().transcripts).toHaveLength(1);
  });

  test('the next time it opens it starts on the Space you are in again', () => {
    renderPage();
    const first = openTitleWindow();
    fireEvent.change(picker(first), { target: { value: 'Home' } });
    fireEvent.click(within(first).getByRole('button', { name: 'Cancel' }));
    expect(picker(openTitleWindow())).toHaveValue('Work');
  });
});

describe('the title window for a file', () => {
  function pickFile(file: File): void {
    const input = document.querySelector('input[type="file"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no file input on the page');
    fireEvent.change(input, { target: { files: [file] } });
  }

  test('asks for a Space too, starting on the Space you are in', async () => {
    renderPage();
    pickFile(new File(['Some words here.'], 'notes.txt'));
    const dialog = await screen.findByRole('dialog', { name: 'Add Transcript from File' });
    expect(picker(dialog)).toHaveValue('Work');
    expect([...picker(dialog).options].map((option) => option.textContent)).toEqual([
      'General',
      'Work',
      'Home',
    ]);
  });

  test('a picked Space is where the file goes, with its text', async () => {
    const store = renderPage();
    pickFile(new File(['Some words here.'], 'notes.txt'));
    const dialog = await screen.findByRole('dialog', { name: 'Add Transcript from File' });
    fireEvent.change(picker(dialog), { target: { value: 'Home' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
    const added = store.getSnapshot().transcripts.find((t) => t.title === 'notes');
    expect(added?.space).toBe('Home');
    expect(currentSpace(store.getSnapshot())).toBe('Work');
    expect(screen.getByLabelText('Transcript text')).toHaveValue('Some words here.');
  });
});

describe('the other windows that ask for a name', () => {
  test('a new Space does not ask for a Space', () => {
    renderPage();
    press('New Space');
    expect(screen.queryByRole('combobox', { name: 'Space' })).toBeNull();
  });
});
