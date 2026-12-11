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

// Deleting a Space, on the whole page. The rules are the desktop's
// (gui/app.py _handle_space_delete_requested, DeleteSpaceDialog): an empty
// Space that is not the last one is deleted only after the Space deletion
// window, which names the Space and has Cancel and Delete. Enter never goes
// ahead, Escape cancels. A delete that goes ahead also closes the list of
// Spaces, as on the desktop.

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

function openList(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Select Space' }));
}

const picker = () => screen.queryByRole('dialog', { name: 'Select Space' });
const asking = () => screen.queryByRole('dialog', { name: 'Space deletion' });

describe('asking before a Space is deleted', () => {
  test('the X opens the Space deletion window, which names the Space, and nothing is deleted yet', () => {
    const store = renderPage();
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    const window_ = screen.getByRole('dialog', { name: 'Space deletion' });
    expect(
      within(window_).getByText('Are you sure you want to permanently delete "Home"?'),
    ).toBeVisible();
    expect(
      within(window_)
        .getAllByRole('button')
        .map((button) => button.textContent)
        // The window's own close button is the one besides these two.
        .filter((text) => text === 'Cancel' || text === 'Delete'),
    ).toEqual(['Cancel', 'Delete']);
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('Cancel keeps the Space, and the list of Spaces is still open', () => {
    const store = renderPage();
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    fireEvent.click(within(asking()!).getByRole('button', { name: 'Cancel' }));
    expect(asking()).toBeNull();
    expect(picker()).not.toBeNull();
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('Escape cancels too, and closes only the question', () => {
    const store = renderPage();
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(asking()).toBeNull();
    expect(picker()).not.toBeNull();
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('Enter does not delete: Cancel has the keyboard', () => {
    const store = renderPage();
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    expect(within(asking()!).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work', 'Home']);
  });

  test('Delete removes the Space and closes the list of Spaces as well', () => {
    const store = renderPage();
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    fireEvent.click(within(asking()!).getByRole('button', { name: 'Delete' }));
    expect(store.getSnapshot().spaces).toEqual(['General', 'Work']);
    expect(asking()).toBeNull();
    expect(picker()).toBeNull();
  });

  test('the Space that is open can be deleted, and the first Space opens', () => {
    const store = renderPage({ ...THREE_SPACES, currentSpaceIndex: 2 });
    expect(currentSpace(store.getSnapshot())).toBe('Home');
    openList();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Home' }));
    fireEvent.click(within(asking()!).getByRole('button', { name: 'Delete' }));
    expect(currentSpace(store.getSnapshot())).toBe('General');
  });

  test('a Space with transcripts, and the last Space, still cannot be deleted', () => {
    renderPage();
    openList();
    expect(screen.getByRole('button', { name: 'Delete Work' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Work' }));
    expect(asking()).toBeNull();
    cleanup();
    renderPage(EMPTY_LIBRARY);
    openList();
    expect(screen.getByRole('button', { name: 'Delete General' })).toBeDisabled();
  });

  test('a long name is in the question whole', () => {
    const long = 'S'.repeat(80);
    renderPage({ ...THREE_SPACES, spaces: ['General', 'Work', long] });
    openList();
    fireEvent.click(screen.getByRole('button', { name: `Delete ${long}` }));
    expect(
      within(asking()!).getByText(`Are you sure you want to permanently delete "${long}"?`),
    ).toBeVisible();
  });
});
