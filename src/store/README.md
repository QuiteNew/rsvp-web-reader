# src/store

Saved data: IndexedDB and localStorage, behind small interfaces.

- May import from `core` only.
- No React.

- `contract.ts`: the types the store promises to the UI.
- `schema.ts`: where the data lives in the browser, and in what shape.
- `libraryStore.ts`: the library the page shows, kept current and saved.
  The rules for changing it are pure functions in `src/core/library.ts`.
- `indexedDbLibrary.ts`: the saved record in IndexedDB, and the copy kept in
  `localStorage` as the page is left. Only the browser tests in `e2e/` can
  run it.
- `memoryPersistence.ts`: the same thing in memory, for tests.
- `settingsStore.ts`: the app-wide settings, kept in `localStorage`. The
  rules are in `src/core/settings.ts`.
- `flashNoteStore.ts`: whether the note about flashing is turned off in this
  browser, kept in `localStorage` under its own key, apart from the settings.
- `storageHealth.ts`: asking the browser not to clear the data.

What is done and what is left is in
[docs/handoff/phase-3-progress.md](../../docs/handoff/phase-3-progress.md).
