// Whether the note about flashing, shown before reading starts, is turned
// off in this browser.
//
// Two answers are kept apart. Start reading in the note answers it for this
// visit only: it is remembered in memory, and the note comes back when the
// page is opened again. Do not show again, or the switch in Settings, turns
// the note off for good, and that is the only thing written to localStorage.
//
// It is kept under a key of its own, not in the settings. The settings mirror
// the desktop's settings file, leave out keys they do not know, and go into
// exports. This answer belongs to the browser it was given in. When the
// browser's data is cleared, the note shows again.
//
// The key is still called "seen" because that is what it was named when Start
// reading in the note was remembered for good. A browser that has it from
// then keeps the note off, which is what the person had been told.
import { FLASH_NOTE_KEY } from './schema';

export type FlashNoteStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export class FlashNoteStore {
  private readonly storage: FlashNoteStorage | null;
  // Start reading was pressed in the note on this visit.
  private answeredHere = false;
  // Also kept here, so a browser that will not save the answer still keeps
  // the note off for the rest of this visit.
  private offHere = false;

  /** `storage` is null when the browser has none to give. */
  constructor(storage: FlashNoteStorage | null) {
    this.storage = storage;
  }

  /**
   * True when the note is turned off for good, on this visit or an earlier
   * one. Read from the browser each time, so a change made in another tab
   * counts here too.
   */
  isOff(): boolean {
    if (this.offHere || this.storage === null) return this.offHere;
    try {
      return this.storage.getItem(FLASH_NOTE_KEY) !== null;
    } catch {
      return false;
    }
  }

  /**
   * True when the note does not need to be shown now: it is turned off, or
   * Start reading was pressed in it on this visit.
   */
  seen(): boolean {
    return this.answeredHere || this.isOff();
  }

  /** Start reading was pressed in the note. Lasts until the page is left. */
  markSeen(): void {
    this.answeredHere = true;
  }

  /** Do not show again was pressed, or the switch in Settings was turned off. */
  turnOff(): void {
    this.offHere = true;
    try {
      this.storage?.setItem(FLASH_NOTE_KEY, 'yes');
    } catch {
      // Not saved, so the note shows again on the next visit. For this one
      // offHere is enough.
    }
  }

  /**
   * The switch in Settings was turned on. The note comes before the next
   * start of reading, also when Start reading was pressed in it on this
   * visit.
   */
  turnOn(): void {
    this.offHere = false;
    this.answeredHere = false;
    try {
      this.storage?.removeItem(FLASH_NOTE_KEY);
    } catch {
      // Still turned off, and isOff() says so when Settings is opened again.
    }
  }
}
