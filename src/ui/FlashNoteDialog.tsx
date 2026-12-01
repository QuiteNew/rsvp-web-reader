import { useId } from 'react';

import { Dialog } from './Dialog';
import styles from './Dialog.module.css';

/** The note's title. */
export const FLASH_NOTE_TITLE = 'Before you start';

/**
 * The note's words, the owner's wording from phase 7. The README says the
 * same under "Flashing and seizures". The numbers and their sources are in
 * docs/handoff/phase-7-progress.md, step 5.
 */
export const FLASH_NOTE_TEXT: readonly string[] = [
  'This reader shows words one after another in the same spot, about 2 to 17 times a second ' +
    'depending on the speed. Flashing at 3 to 30 times a second is what most often sets off ' +
    'seizures in people with photosensitive epilepsy.',
  'The words cover only a small part of the screen. At normal zoom they stayed under the limit ' +
    'the accessibility guidelines set for flashing, but at the largest word size, with the ' +
    'surrounding words on, they come close, and zooming in can take them over it.',
  'If you have epilepsy, or flashing lights have made you unwell before, ask your doctor ' +
    'whether this is right for you. Stop straight away if you feel dizzy, disorientated or ' +
    'unwell. Covering one eye completely with your hand can help.',
  'To make it gentler: a lower speed, a smaller word size, the surrounding words off, and the ' +
    'speaker cue flash off in Speaker cues.',
];

interface FlashNoteDialogProps {
  // Start reading: the reading starts, and the note stays away for the rest
  // of this visit.
  readonly onStart: () => void;
  // Do not show again: the note is turned off, back to where it was, without
  // reading. Settings turns it on again.
  readonly onTurnOff: () => void;
  // Not now, Escape, the close button or a click beside the window: back to
  // where it was, without reading.
  readonly onClose: () => void;
}

// The note shown before reading starts, until it is turned off (App.tsx,
// askAboutFlashing). No button has the focus as it opens: the window does,
// so a key pressed out of habit starts nothing, and a screen reader reads
// the title and then the note itself, which describes the window.
export function FlashNoteDialog({ onStart, onTurnOff, onClose }: FlashNoteDialogProps) {
  const textId = useId();
  return (
    <Dialog title={FLASH_NOTE_TITLE} onClose={onClose} describedBy={textId}>
      <div id={textId}>
        {FLASH_NOTE_TEXT.map((paragraph) => (
          <p key={paragraph} className={styles.note}>
            {paragraph}
          </p>
        ))}
      </div>
      <div className={styles.buttons}>
        <button type="button" className={styles.action} onClick={onClose}>
          Not now
        </button>
        <button type="button" className={styles.action} onClick={onTurnOff}>
          Do not show again
        </button>
        <button type="button" className={styles.action} onClick={onStart}>
          Start reading
        </button>
      </div>
    </Dialog>
  );
}
