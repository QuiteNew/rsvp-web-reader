// Whether the note about flashing, shown before reading starts for the first
// time, has been answered with Start reading in this browser.
//
// It is kept in localStorage under a key of its own, not in the settings.
// The settings mirror the desktop's settings file, leave out keys they do not
// know, and go into exports. This answer belongs to the browser it was given
// in. When the browser's data is cleared, the note shows again.
import { FLASH_NOTE_KEY } from './schema';

export type FlashNoteStorage = Pick<Storage, 'getItem' | 'setItem'>;

export class FlashNoteStore {
  private readonly storage: FlashNoteStorage | null;
  // Also kept here, so a browser that will not save the answer shows the
  // note once a visit, and not before every start.
  private answeredHere = false;

  /** `storage` is null when the browser has none to give. */
  constructor(storage: FlashNoteStorage | null) {
    this.storage = storage;
  }

  /**
   * True once Start reading was pressed in the note, on this visit or an
   * earlier one. Read from the browser each time, so an answer given in
   * another tab counts here too.
   */
  seen(): boolean {
    if (this.answeredHere || this.storage === null) return this.answeredHere;
    try {
      return this.storage.getItem(FLASH_NOTE_KEY) !== null;
    } catch {
      return false;
    }
  }

  /** Start reading was pressed in the note. */
  markSeen(): void {
    this.answeredHere = true;
    try {
      this.storage?.setItem(FLASH_NOTE_KEY, 'yes');
    } catch {
      // Not saved, so the note shows again on the next visit. For this one
      // answeredHere is enough.
    }
  }
}
