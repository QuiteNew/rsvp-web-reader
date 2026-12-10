import { useRef, useState } from 'react';

import type { Transcript } from '../core/models';
import { SORT_ORDERS, sortTranscripts, type SortId } from '../core/transcriptSort';
import styles from './App.module.css';
import { SortIcon } from './Icons';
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
  readonly onAdd: () => void;
  readonly onDelete: (transcript: Transcript) => void;
  readonly onPickSpace: () => void;
  readonly onNewSpace: () => void;
}

// The left side: the transcripts of the current Space, a search box and a
// sort button over them, and the band at the bottom that shows and changes
// the Space.
export function Sidebar(props: SidebarProps) {
  // The search text is not remembered, as on the desktop. The order is.
  const [search, setSearch] = useState('');
  const [sortOpen, setSortOpen] = useState(false);
  const sortButton = useRef<HTMLButtonElement>(null);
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
          <ul className={styles.list}>
            {shown.map((transcript) => (
              <li key={transcript.id} className={styles.row}>
                <button
                  type="button"
                  className={styles.card}
                  aria-current={transcript.id === props.selectedId}
                  title={transcript.title}
                  onClick={() => {
                    props.onSelect(transcript.id);
                  }}
                >
                  {transcript.title}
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
