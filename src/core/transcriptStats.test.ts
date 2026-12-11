import { describe, expect, test } from 'vitest';
import { expectToMatchFixture, loadFixture } from '../testing/fixtures';
import {
  STATS_EMPTY,
  STATS_NOTE,
  groupThousands,
  statsCard,
  statsCards,
  statsOrder,
  type StatsRow,
} from './transcriptStats';

// What the desktop's Stats tab shows: one card for each transcript in every
// Space, the most time spent first. The fixtures were made by running the
// desktop's own _build_stats_tab, see tools/fixtures/generate.py.

type Row = [number, string, string, number, number, number];

function stats(row: Row): StatsRow {
  const [id, title, space, timesRead, totalWordsRead, totalTimeSpentSeconds] = row;
  return { id, title, space, timesRead, totalWordsRead, totalTimeSpentSeconds };
}

const fixture = loadFixture('transcript_stats');

describe('against the Python fixtures', () => {
  test('the cards, their text and their order', () => {
    expectToMatchFixture(fixture, 'cards', ([rows]) => {
      const list = (rows as Row[]).map(stats);
      return list.length === 0 ? [STATS_EMPTY] : statsCards(list).map((c) => [c.heading, c.line]);
    });
  });

  test('the order alone, by the id of each transcript', () => {
    expectToMatchFixture(fixture, 'order', ([rows]) =>
      statsOrder((rows as Row[]).map(stats)).map((t) => t.id),
    );
  });

  test('the line shown when there is no transcript', () => {
    expectToMatchFixture(fixture, 'empty', () => [STATS_EMPTY]);
  });
});

describe('the order', () => {
  test('most time first, then the title with its case ignored, then as they came', () => {
    const list = [
      stats([1, 'beta', 'General', 0, 0, 100]),
      stats([2, 'Alpha', 'General', 0, 0, 100]),
      stats([3, 'alpha', 'Work', 0, 0, 100]),
      stats([4, 'zzz', 'General', 0, 0, 500]),
    ];
    expect(statsOrder(list).map((t) => t.id)).toEqual([4, 2, 3, 1]);
  });

  test('does not change the list it is given', () => {
    const list = [stats([1, 'b', 'General', 0, 0, 1]), stats([2, 'a', 'General', 0, 0, 9])];
    statsOrder(list);
    expect(list.map((t) => t.id)).toEqual([1, 2]);
  });

  test('a title after a character beyond the first 65,536 sorts as Python sorts it', () => {
    const list = [stats([1, '\u{1F600}', 'General', 0, 0, 0]), stats([2, '￿', 'General', 0, 0, 0])];
    // By code point the emoji comes last. JavaScript's own < says the opposite.
    expect(statsOrder(list).map((t) => t.id)).toEqual([2, 1]);
  });
});

describe('a card', () => {
  test('says read for one and reads for any other number', () => {
    expect(statsCard(stats([1, 'a', 'General', 1, 5, 5])).line).toBe(
      '1 read  ·  5 words read  ·  5s total',
    );
    expect(statsCard(stats([1, 'a', 'General', 0, 5, 5])).line).toContain('0 reads');
    expect(statsCard(stats([1, 'a', 'General', 2, 5, 5])).line).toContain('2 reads');
  });

  test('names the transcript and its Space, with two spaces round the dot', () => {
    expect(statsCard(stats([1, 'Chapter 1', 'Work', 0, 0, 0])).heading).toBe('Chapter 1  ·  Work');
  });
});

describe('groupThousands', () => {
  test.each([
    [0, '0'],
    [999, '999'],
    [1000, '1,000'],
    [1234567, '1,234,567'],
    [10 ** 12, '1,000,000,000,000'],
  ])('%d is %s', (number, expected) => {
    expect(groupThousands(number)).toBe(expected);
  });
});

describe('the note at the top', () => {
  // The desktop's note is about the moments a session ends. The web reports
  // in two more, when the page is hidden or goes away, so it says so.
  test('says when the totals update, and not while paused', () => {
    expect(STATS_NOTE).toContain('Stop reading');
    expect(STATS_NOTE).toContain('switching to another transcript');
    expect(STATS_NOTE).toContain('paused');
    expect(STATS_NOTE).toContain('reopen Settings');
  });

  test('says the totals can also move when the page is hidden or closed', () => {
    expect(STATS_NOTE).toContain('when the page is hidden or closed');
    expect(STATS_NOTE).toContain('in the middle of a session');
  });

  test('has no em dash', () => {
    expect(STATS_NOTE).not.toContain('—');
  });
});
