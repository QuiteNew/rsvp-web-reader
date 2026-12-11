import { useEffect, useRef, useState } from 'react';

import type { Library } from '../core/models';
import type { LibraryStore } from '../store/contract';
import { ConfirmDialog, Dialog } from './Dialog';
import styles from './Dialog.module.css';
import { PencilIcon } from './Icons';

interface SpacesDialogProps {
  readonly library: Library;
  readonly store: Pick<LibraryStore, 'renameSpace' | 'deleteSpace'>;
  readonly onClose: () => void;
  // Called with the Space that was picked, before the dialog closes.
  readonly onSwitch: (name: string) => void;
}

interface SpaceRenameFieldProps {
  readonly space: string;
  // The name typed, or null when the rename was given up. The store decides
  // whether the name can be used: an empty, unchanged or taken one is refused.
  // `keyboard` is true when Enter or Escape ended the edit, so the keyboard
  // can be given back to the row.
  readonly onDone: (name: string | null, keyboard: boolean) => void;
}

// The box that takes the place of a Space's name. Enter and a click away both
// keep the name, and Escape gives the rename up, as on the desktop
// (space_selection_dialog.py: Return and FocusOut commit, Escape cancels).
function SpaceRenameField({ space, onDone }: SpaceRenameFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  // Enter and then the box losing the keyboard, or Escape and then the same,
  // are two events for one edit. Only the first one counts.
  const finished = useRef(false);

  function finish(save: boolean, keyboard: boolean): void {
    if (finished.current) return;
    finished.current = true;
    onDone(save ? (input.current?.value ?? null) : null, keyboard);
  }

  return (
    <form
      style={{ flex: 1 }}
      onSubmit={(event) => {
        event.preventDefault();
        finish(true, true);
      }}
    >
      <input
        ref={input}
        name="name"
        className={styles.input}
        defaultValue={space}
        aria-label={`New name for ${space}`}
        autoFocus
        autoComplete="off"
        onBlur={() => {
          finish(true, false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          // Only the rename is given up. The window stays, as on the desktop.
          event.stopPropagation();
          finish(false, true);
        }}
      />
    </form>
  );
}

// The list of Spaces: pick one, rename one, or delete an empty one. A delete
// asks first, in the Space deletion window, and when it goes ahead this list
// closes too, as on the desktop.
export function SpacesDialog({ library, store, onClose, onSwitch }: SpacesDialogProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  // The Space the Space deletion window is asking about, if it is open.
  const [deleting, setDeleting] = useState<string | null>(null);
  // Set once the Space is deleted. This list closes in the draw after the
  // question has, and not in the same one: each window gives the keyboard back
  // as it closes, and the question's goes to the X that is being removed. If
  // both closed together that would be the last one, and the keyboard would be
  // lost. This way the list's own is the last, back on the Select Space button.
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    if (deleted) onClose();
  }, [deleted, onClose]);
  // When Enter or Escape ends a rename, the keyboard goes back to that row's
  // pencil. Ending it by clicking elsewhere leaves the keyboard where it went.
  // The row is found by its place in the list, since its name may have changed.
  const list = useRef<HTMLUListElement>(null);
  const giveBack = useRef<number | null>(null);
  useEffect(() => {
    if (renaming !== null || giveBack.current === null) return;
    const row = giveBack.current;
    giveBack.current = null;
    list.current?.querySelector<HTMLElement>(`[data-rename="${String(row)}"]`)?.focus();
  }, [renaming]);
  const current = library.spaces[library.currentSpaceIndex];

  function whyNotDeletable(space: string): string | null {
    if (library.spaces.length <= 1) return 'The last Space cannot be deleted';
    if (library.transcripts.some((transcript) => transcript.space === space)) {
      return 'Only an empty Space can be deleted';
    }
    return null;
  }

  return (
    <Dialog title="Select Space" onClose={onClose}>
      <h3 className={styles.heading}>Spaces</h3>
      <ul ref={list} className={styles.spaces}>
        {library.spaces.map((space, row) => {
          const blocked = whyNotDeletable(space);
          return (
            <li key={space} className={styles.spaceRow}>
              {renaming === space ? (
                <SpaceRenameField
                  space={space}
                  onDone={(name, keyboard) => {
                    if (keyboard) giveBack.current = row;
                    if (name !== null) store.renameSpace(space, name);
                    setRenaming(null);
                  }}
                />
              ) : (
                <button
                  type="button"
                  className={styles.spaceName}
                  aria-current={space === current}
                  onClick={() => {
                    onSwitch(space);
                    onClose();
                  }}
                >
                  {space}
                </button>
              )}
              <button
                type="button"
                className={styles.small}
                aria-label={`Rename ${space}`}
                data-rename={row}
                onClick={() => {
                  setRenaming(space);
                }}
              >
                <PencilIcon />
              </button>
              <button
                type="button"
                className={styles.small}
                aria-label={`Delete ${space}`}
                title={blocked ?? undefined}
                disabled={blocked !== null}
                onClick={() => {
                  setDeleting(space);
                }}
              >
                X
              </button>
            </li>
          );
        })}
      </ul>
      {deleting !== null && (
        <ConfirmDialog
          title="Space deletion"
          message={`Are you sure you want to permanently delete "${deleting}"?`}
          confirm="Delete"
          onConfirm={() => {
            store.deleteSpace(deleting);
            setDeleted(true);
          }}
          onClose={() => {
            setDeleting(null);
          }}
        />
      )}
    </Dialog>
  );
}
