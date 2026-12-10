import { Dialog } from './Dialog';
import styles from './Dialog.module.css';

interface MoveTranscriptDialogProps {
  readonly transcriptTitle: string;
  // Every Space but the transcript's own, in the order the Spaces are in.
  // Never empty: the page shows a message instead when there is no other one.
  readonly otherSpaces: readonly string[];
  readonly onPick: (space: string) => void;
  readonly onClose: () => void;
}

// The window the desktop opens from "Move to Space...": the Spaces the
// transcript can go to. Picking one moves it and closes the window. Escape
// closes it without moving. There is no Enter, because nothing is picked
// until a Space is clicked.
export function MoveTranscriptDialog({
  transcriptTitle,
  otherSpaces,
  onPick,
  onClose,
}: MoveTranscriptDialogProps) {
  return (
    <Dialog title="Move Transcript" onClose={onClose}>
      <p className={styles.note}>{`Move “${transcriptTitle}” to:`}</p>
      <ul className={styles.spaces}>
        {otherSpaces.map((space) => (
          <li key={space} className={styles.spaceRow}>
            <button
              type="button"
              className={`${styles.spaceName} ${styles.pick}`}
              title={space}
              onClick={() => {
                onPick(space);
              }}
            >
              {space}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
