import { useEffect, useState } from 'react';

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
      <ul className={styles.spaces}>
        {library.spaces.map((space) => {
          const blocked = whyNotDeletable(space);
          return (
            <li key={space} className={styles.spaceRow}>
              {renaming === space ? (
                <form
                  style={{ flex: 1 }}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const input = event.currentTarget.elements.namedItem(
                      'name',
                    ) as HTMLInputElement;
                    // A refused name (empty or taken) just leaves the old one.
                    store.renameSpace(space, input.value);
                    setRenaming(null);
                  }}
                >
                  <input
                    name="name"
                    className={styles.input}
                    defaultValue={space}
                    aria-label={`New name for ${space}`}
                    autoFocus
                    autoComplete="off"
                    onBlur={() => {
                      setRenaming(null);
                    }}
                  />
                </form>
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
