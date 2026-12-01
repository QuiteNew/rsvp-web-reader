import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { FlashNoteStore } from './store/flashNoteStore';
import { IndexedDbLibrary } from './store/indexedDbLibrary';
import { SavedLibraryStore } from './store/libraryStore';
import { browserSettingsStorage, SavedSettingsStore } from './store/settingsStore';
import { browserStorageHealth } from './store/storageHealth';
import { App } from './ui/App';
import './ui/global.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('index.html has no element with id "root"');
}

// One store for the page, made here so that React's StrictMode, which
// mounts everything twice while developing, still reads the saved library
// and the saved settings once.
const store = new SavedLibraryStore(new IndexedDbLibrary(browserSettingsStorage()));
const settings = new SavedSettingsStore(browserSettingsStorage());
const flashNote = new FlashNoteStore(browserSettingsStorage());

createRoot(root).render(
  <StrictMode>
    <App store={store} settings={settings} health={browserStorageHealth} flashNote={flashNote} />
  </StrictMode>,
);
