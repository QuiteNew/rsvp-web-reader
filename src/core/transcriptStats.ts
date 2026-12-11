// What the Stats tab in Settings shows. Ported from _build_stats_tab in
// gui/components/settings_window.py of the desktop app.
//
// One card for each transcript, from every Space and not only the one you are
// in, since Settings has no idea of a current Space. The most time spent
// comes first, so what has been read rises to the top and what has not been
// touched settles at the bottom.
import type { Transcript } from './models';
import { formatDuration } from './timing';
import { pyCompareText, pyLower } from './pythonText';

/** What a card needs. A whole Transcript fits. */
export type StatsRow = Pick<
  Transcript,
  'id' | 'title' | 'space' | 'timesRead' | 'totalWordsRead' | 'totalTimeSpentSeconds'
>;

export interface StatsCard {
  /** The title and the Space it is in. */
  readonly heading: string;
  /** Times read, words read and the time spent. */
  readonly line: string;
}

/** Shown in place of the cards when there is no transcript at all. */
export const STATS_EMPTY = 'No transcripts yet.';

/**
 * The note at the top of the tab. The desktop says the totals update when a
 * session ends, and not while it is paused. The web says the same and adds the
 * two other moments it reports, when the page is hidden or goes away, since a
 * browser can drop a hidden page without warning (see App.tsx). That is why
 * the totals can move in the middle of a session here, and a read is still
 * counted once.
 */
export const STATS_NOTE =
  'These totals update once a reading session ends, by pressing Stop reading, ' +
  'switching to another transcript, or deleting the one being read. They also ' +
  'update when the page is hidden or closed, for instance when you go to another ' +
  'tab, because a browser can drop a hidden page without warning. So they can move ' +
  'in the middle of a session, and a read is still counted once. They do not ' +
  "update while reading is simply paused. If you've been reading and want the " +
  'latest numbers, stop or switch away from the transcript first, then reopen Settings.';

/**
 * A whole number with a comma between every three digits, as Python's
 * f"{n:,}" writes it. Written out and not asked of the browser, so the
 * grouping never depends on the language the browser is set to.
 */
export function groupThousands(count: number): string {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/gu, ',');
}

/**
 * The transcripts with the most time spent first, then by title with the case
 * ignored, as a new list. Transcripts that tie in both stay in the order they
 * came in, which is what Python's sorted() does. The titles are compared by
 * code point, as Python compares them, see pyCompareText().
 */
export function statsOrder<T extends StatsRow>(transcripts: readonly T[]): T[] {
  return [...transcripts].sort(
    (a, b) =>
      b.totalTimeSpentSeconds - a.totalTimeSpentSeconds ||
      pyCompareText(pyLower(a.title), pyLower(b.title)),
  );
}

/** One card. The two spaces round each dot are the desktop's. */
export function statsCard(transcript: StatsRow): StatsCard {
  const reads = transcript.timesRead === 1 ? 'read' : 'reads';
  return {
    heading: `${transcript.title}  ·  ${transcript.space}`,
    line:
      `${String(transcript.timesRead)} ${reads}  ·  ` +
      `${groupThousands(transcript.totalWordsRead)} words read  ·  ` +
      `${formatDuration(transcript.totalTimeSpentSeconds)} total`,
  };
}

/** The cards, in the order they are shown. Empty when there is no transcript. */
export function statsCards(transcripts: readonly StatsRow[]): StatsCard[] {
  return statsOrder(transcripts).map(statsCard);
}
