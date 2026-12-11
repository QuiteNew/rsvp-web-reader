import { STATS_EMPTY, STATS_NOTE, statsCards, type StatsRow } from '../core/transcriptStats';
import styles from './Dialog.module.css';

interface StatsTabProps {
  // Every transcript, from every Space. Settings has no current Space.
  readonly transcripts: readonly StatsRow[];
}

// The Stats tab of Settings, as the desktop's _build_stats_tab has it: a note
// on when the totals update, then one card for each transcript, the most time
// spent first. Read only, so nothing in it can be pressed. What the cards say
// and the order are in core/transcriptStats.ts.
export function StatsTab({ transcripts }: StatsTabProps) {
  const cards = statsCards(transcripts);
  return (
    <>
      <p className={`${styles.note} ${styles.quiet}`}>{STATS_NOTE}</p>
      {cards.length === 0 ? (
        <p className={styles.note}>{STATS_EMPTY}</p>
      ) : (
        <ul className={styles.statsList} aria-label="Reading stats">
          {cards.map((card, index) => (
            // The order is the only thing that tells two cards apart when two
            // transcripts have the same title and Space.
            <li key={index} className={styles.statsCard}>
              <p className={styles.statsHeading}>{card.heading}</p>
              <p className={styles.statsLine}>{card.line}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
