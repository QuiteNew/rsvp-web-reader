import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { currentSpace } from '../core/library';
import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library } from '../core/models';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// Renaming a Space in the Select Space window, on the whole page. The rules
// are the desktop's (gui/components/space_selection_dialog.py, commit_rename
// and cancel_rename): Enter and a click away both keep the new name, Escape
// gives up only the rename and the window stays, and a name that is empty,
// the same or already taken changes nothing. core/library.ts has the naming
// rules. Here it is the page: which event does what.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const THREE_SPACES: Library = {
  ...EMPTY_LIBRARY,
  nextId: 2,
  spaces: ['General', 'Work', 'Home'],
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

const picker = () => screen.queryByRole('dialog', { name: 'Select Space' });

// Opens the list and the box for one Space, and types a name into it.
function startRename(space: string, typed: string): HTMLInputElement {
  fireEvent.click(screen.getByRole('button', { name: 'Select Space' }));
  fireEvent.click(screen.getByRole('button', { name: `Rename ${space}` }));
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: `New name for ${space}` });
  fireEvent.change(input, { target: { value: typed } });
  return input;
}

describe('Enter', () => {
  test('keeps the new name, moves its transcripts with it, and the list stays open', () => {
    const store = renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.submit(input);
    expect(store.getSnapshot().spaces).toEqual(['General', 'Office', 'Home']);
    expect(store.getSnapshot().transcripts[0]?.space).toBe('Office');
    expect(picker()).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Office' })).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  test('and then the box losing the keyboard is one rename, not two', () => {
    const store = renderPage();
    const rename = vi.spyOn(store, 'renameSpace');
    const input = startRename('Work', 'Office');
    // One act, so the box is still on the page when the second event arrives,
    // as it can be in a browser. Otherwise nothing would be listening.
    act(() => {
      fireEvent.submit(input);
      fireEvent.blur(input);
    });
    expect(rename).toHaveBeenCalledTimes(1);
  });
});

describe('a click away', () => {
  test('keeps the new name, as the desktop does when the box loses the keyboard', () => {
    const store = renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.blur(input);
    expect(store.getSnapshot().spaces).toEqual(['General', 'Office', 'Home']);
    expect(store.getSnapshot().transcripts[0]?.space).toBe('Office');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Office' })).toBeVisible();
    expect(picker()).not.toBeNull();
  });

  test('is trimmed, as on the desktop', () => {
    const store = renderPage();
    fireEvent.blur(startRename('Work', '  Office  '));
    expect(store.getSnapshot().spaces).toEqual(['General', 'Office', 'Home']);
  });

  test('changes nothing for the same name, an empty one or one that is taken', () => {
    const store = renderPage();
    for (const typed of ['Work', '   ', 'Home']) {
      fireEvent.blur(startRename('Work', typed));
      expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.getByRole('button', { name: 'Work' })).toBeVisible();
    }
    expect(store.getSnapshot().transcripts[0]?.space).toBe('Work');
  });

  test('on another Space keeps the rename and picks that Space', () => {
    const store = renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.blur(input);
    fireEvent.click(screen.getByRole('button', { name: 'Home' }));
    expect(store.getSnapshot().spaces).toEqual(['General', 'Office', 'Home']);
    expect(currentSpace(store.getSnapshot())).toBe('Home');
    expect(picker()).toBeNull();
  });

  test('on the Space that is open keeps the rename, and the open Space follows it', () => {
    const store = renderPage({ ...THREE_SPACES, currentSpaceIndex: 2 });
    fireEvent.blur(startRename('Home', 'Cottage'));
    expect(currentSpace(store.getSnapshot())).toBe('Cottage');
  });
});

describe('Escape', () => {
  test('gives up the rename and nothing else: the window stays and the name is kept', () => {
    const store = renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(picker()).not.toBeNull();
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('is not undone by the box losing the keyboard straight after', () => {
    const store = renderPage();
    const rename = vi.spyOn(store, 'renameSpace');
    const input = startRename('Work', 'Office');
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
      fireEvent.blur(input);
    });
    expect(rename).not.toHaveBeenCalled();
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('a second Escape, with no box open, closes the window as before', () => {
    renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(picker()).toBeNull();
  });
});

describe('the keyboard', () => {
  test('goes back to the pencil of that Space after Enter', () => {
    renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.submit(input);
    expect(screen.getByRole('button', { name: 'Rename Office' })).toHaveFocus();
  });

  test('goes back to the pencil after Escape', () => {
    renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Rename Work' })).toHaveFocus();
  });

  test('is left alone after a click away, where the click put it', () => {
    renderPage();
    const input = startRename('Work', 'Office');
    fireEvent.blur(input);
    expect(screen.getByRole('button', { name: 'Rename Office' })).not.toHaveFocus();
  });
});
