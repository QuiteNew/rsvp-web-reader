import { describe, expect, test } from 'vitest';

import { addSessionStats, addTranscript, findTranscript } from './library';
import { EMPTY_LIBRARY, type Library } from './models';

// The desktop adds a session once, when it ends, and counts a read when that
// one report has 3 active seconds or more. The web can also be left in the
// middle of a session: a tab is hidden, and the person comes back and reads
// on. The same session is then reported in parts, and its parts must add up to
// one read, counted when they first reach 3 seconds. With nothing reported
// before, a part is the desktop's whole session, so the rule is the same.

const SPACE = EMPTY_LIBRARY.spaces[0] ?? 'General';
const START = addTranscript(EMPTY_LIBRARY, 'Notes', SPACE);
const ID = START.transcripts[0]?.id ?? 0;

function totals(library: Library) {
  const t = findTranscript(library, ID);
  if (t === null) throw new Error('no transcript');
  return { reads: t.timesRead, words: t.totalWordsRead, seconds: t.totalTimeSpentSeconds };
}

describe('a session reported in one part, as on the desktop', () => {
  test('3 seconds is a read, and 2.9 seconds is not', () => {
    expect(totals(addSessionStats(START, ID, 10, 3)).reads).toBe(1);
    expect(totals(addSessionStats(START, ID, 10, 2.9)).reads).toBe(0);
  });

  test('saying that nothing was reported before changes nothing', () => {
    expect(addSessionStats(START, ID, 10, 5, 0)).toEqual(addSessionStats(START, ID, 10, 5));
  });
});

describe('a session reported in parts', () => {
  test('two parts of 2 seconds are one read, counted with the second part', () => {
    const first = addSessionStats(START, ID, 8, 2, 0);
    expect(totals(first).reads).toBe(0);
    const second = addSessionStats(first, ID, 8, 2, 2);
    expect(totals(second)).toEqual({ reads: 1, words: 16, seconds: 4 });
  });

  test('once the session has counted, a later part does not count again', () => {
    const first = addSessionStats(START, ID, 20, 4, 0);
    expect(totals(first).reads).toBe(1);
    const second = addSessionStats(first, ID, 20, 4, 4);
    expect(totals(second)).toEqual({ reads: 1, words: 40, seconds: 8 });
  });

  test('parts that never reach 3 seconds together are not a read', () => {
    const first = addSessionStats(START, ID, 3, 1, 0);
    const second = addSessionStats(first, ID, 3, 1, 1);
    expect(totals(second)).toEqual({ reads: 0, words: 6, seconds: 2 });
  });
});
