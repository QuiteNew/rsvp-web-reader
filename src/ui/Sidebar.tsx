import { useEffect, useRef, useState } from 'react';

import type { Transcript } from '../core/models';
import { pyStrip } from '../core/pythonText';
import { SORT_ORDERS, sortTranscripts, type SortId } from '../core/transcriptSort';
import styles from './App.module.css';
import { MoveIcon, PencilIcon, SortIcon } from './Icons';
import { PopupMenu } from './PopupMenu';

// What the sort menu offers, in the order the desktop shows it.
const SORT_CHOICES = (Object.keys(SORT_ORDERS) as SortId[]).map((id) => ({
  id,
  label: SORT_ORDERS[id].label,
}));

interface SidebarProps {
  // The transcripts of the current Space, in any order. The list shows them
  // in the order `sort` names.
  readonly transcripts: readonly Transcript[];
  readonly selectedId: number | null;
  readonly space: string;
  // The order in use, and what to do when another one is picked. The page
  // keeps it in the settings, so it comes back at the next visit.
  readonly sort: SortId;
  readonly onSortChange: (sort: SortId) => void;
  readonly onSelect: (id: number) => void;
  // A new title for a transcript. Only called with a title that is not empty
  // and is not the one it already has.
  readonly onRename: (id: number, title: string) => void;
  // Asks for the window that moves a transcript to another Space. A button
  // on the row does it, and so does a right click on the row, as on the
  // desktop (and the menu key of a keyboard, which sends the same event).
  readonly onMove: (transcript: Transcript) => void;
  readonly onAdd: () => void;
  readonly onDelete: (transcript: Transcript) => void;
  readonly onPickSpace: () => void;
  readonly onNewSpace: () => void;
}

interface RenameFieldProps {
  readonly title: string;
  // `title` is what was typed, trimmed. `keyboard` is true when Enter or
  // Escape ended the edit, so the keyboard can be given back to the row.
  readonly onDone: (title: string | null, keyboard: boolean) => void;
}

// The box that takes the place of a title while it is renamed. It is made
// for one edit and thrown away after it, so it starts with the whole title
// selected, as the desktop's box does.
function RenameField({ title, onDone }: RenameFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(title);
  // Enter and then the box losing the keyboard, or Escape and then the same,
  // are two events for one edit. Only the first one counts.
  const finished = useRef(false);

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  function finish(save: boolean, keyboard: boolean): void {
    if (finished.current) return;
    finished.current = true;
    // Python's strip(), as on the desktop. Nothing is saved for an empty
    // title or for the one it has already.
    const wanted = pyStrip(draft);
    onDone(save && wanted !== '' && wanted !== title ? wanted : null, keyboard);
  }

  return (
    <form
      className={styles.renameForm}
      onSubmit={(event) => {
        event.preventDefault();
        finish(true, true);
      }}
    >
      <input
        ref={input}
        type="text"
        className={styles.renameInput}
        aria-label={`New name for ${title}`}
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
        }}
        onBlur={() => {
          finish(true, false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          // Only the rename is given up. Escape does not also stop a reading.
          event.stopPropagation();
          finish(false, true);
        }}
      />
    </form>
  );
}

// The left side: the transcripts of the current Space, a search box and a
// sort button over them, and the band at the bottom that shows and changes
// the Space.
export function Sidebar(props: SidebarProps) {
  // The search text is not remembered, as on the desktop. The order is.
  const [search, setSearch] = useState('');
  const [sortOpen, setSortOpen] = useState(false);
  const sortButton = useRef<HTMLButtonElement>(null);
  // The row whose title is a box at the moment, if any.
  const [renaming, setRenaming] = useState<number | null>(null);
  const list = useRef<HTMLUListElement>(null);
  // When Enter or Escape ends a rename, the keyboard goes back to that row's
  // pencil. Ending it by clicking elsewhere leaves the keyboard where it went.
  const giveBack = useRef<number | null>(null);
  useEffect(() => {
    if (renaming !== null || giveBack.current === null) return;
    const id = giveBack.current;
    giveBack.current = null;
    list.current?.querySelector<HTMLElement>(`[data-rename="${String(id)}"]`)?.focus();
  }, [renaming]);
  const wanted = search.trim().toLowerCase();
  // Search first, then sort what is left, as the desktop does.
  const shown = sortTranscripts(
    props.transcripts.filter((transcript) => transcript.title.toLowerCase().includes(wanted)),
    props.sort,
  );

  return (
    <aside className={styles.sidebar} aria-label="Transcripts">
      <div className={styles.head}>
        <h2 className={styles.heading}>List of Transcripts</h2>
        <button
          type="button"
          className={styles.square}
          aria-label="Add transcript"
          onClick={props.onAdd}
        >
          +
        </button>
      </div>

      <div className={styles.listArea}>
        <div className={styles.listTools}>
          <input
            type="search"
            className={styles.search}
            placeholder="Search..."
            aria-label="Search transcripts"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
          <div className={styles.sortWrap}>
            <button
              ref={sortButton}
              type="button"
              className={styles.square}
              aria-label="Sort transcripts"
              aria-haspopup="menu"
              aria-expanded={sortOpen}
              onClick={() => {
                setSortOpen(!sortOpen);
              }}
            >
              <SortIcon />
            </button>
            {sortOpen && (
              <PopupMenu
                label="Sort order"
                items={SORT_CHOICES}
                checkedId={props.sort}
                anchor={sortButton}
                onPick={(id) => {
                  setSortOpen(false);
                  props.onSortChange(id);
                }}
                onClose={() => {
                  setSortOpen(false);
                }}
              />
            )}
          </div>
        </div>
        <hr className={styles.rule} />
        {props.transcripts.length === 0 ? (
          <p className={styles.hint}>No transcripts in this Space yet. Add one with the + above.</p>
        ) : shown.length === 0 ? (
          <p className={styles.hint}>No title matches the search.</p>
        ) : (
          <ul ref={list} className={styles.list}>
            {shown.map((transcript) => (
              <li
                key={transcript.id}
                className={styles.row}
                onContextMenu={(event) => {
                  // The rename box keeps the browser's own menu, for copy and
                  // paste.
                  if (event.target instanceof HTMLInputElement) return;
                  event.preventDefault();
                  props.onMove(transcript);
                }}
              >
                {renaming === transcript.id ? (
                  <RenameField
                    title={transcript.title}
                    onDone={(title, keyboard) => {
                      if (keyboard) giveBack.current = transcript.id;
                      setRenaming(null);
                      if (title !== null) props.onRename(transcript.id, title);
                    }}
                  />
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles.card}
                      aria-current={transcript.id === props.selectedId}
                      title={transcript.title}
                      onClick={() => {
                        props.onSelect(transcript.id);
                      }}
                      onDoubleClick={() => {
                        setRenaming(transcript.id);
                      }}
                    >
                      {transcript.title}
                    </button>
                    <button
                      type="button"
                      className={styles.rename}
                      data-rename={transcript.id}
                      aria-label={`Rename ${transcript.title}`}
                      onClick={() => {
                        setRenaming(transcript.id);
                      }}
                    >
                      <PencilIcon />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className={styles.move}
                  aria-label={`Move ${transcript.title}`}
                  onClick={() => {
                    props.onMove(transcript);
                  }}
                >
                  <MoveIcon />
                </button>
                <button
                  type="button"
                  className={styles.remove}
                  aria-label={`Delete ${transcript.title}`}
                  onClick={() => {
                    props.onDelete(transcript);
                  }}
                >
                  X
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.spaceBand}>
        <button
          type="button"
          className={styles.square}
          aria-label="Select Space"
          onClick={props.onPickSpace}
        >
          v
        </button>
        <span className={styles.spaceName} title={props.space}>
          {props.space}
        </span>
        <button
          type="button"
          className={styles.square}
          aria-label="New Space"
          onClick={props.onNewSpace}
        >
          +
        </button>
      </div>
    </aside>
  );
}
