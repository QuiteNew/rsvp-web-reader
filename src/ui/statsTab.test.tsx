import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { EMPTY_LIBRARY, TRANSCRIPT_DEFAULTS, type Library, type Transcript } from '../core/models';
import { STATS_NOTE } from '../core/transcriptStats';
import { FakeClock, FakeVisibility } from '../testing/fakeClock';
import { SavedLibraryStore } from '../store/libraryStore';
import { MemoryPersistence } from '../store/memoryPersistence';
import { FlashNoteStore } from '../store/flashNoteStore';
import { SavedSettingsStore } from '../store/settingsStore';
import { App } from './App';

// The Stats tab of Settings, on the whole page. What a card says and the order
// of the cards are tested against the desktop's own output in
// core/transcriptStats.test.ts. These are about the page: every Space is
// shown, the numbers are the ones the reader recorded and at the moments it
// recorded them, and the tab sits with the others.

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Reflect.deleteProperty(document, 'visibilityState');
});

function transcript(
  id: number,
  title: string,
  space: string,
  timesRead: number,
  words: number,
  seconds: number,
): Transcript {
  return {
    ...TRANSCRIPT_DEFAULTS,
    id,
    title,
    space,
    rawText: 'a b c d e f g h',
    timesRead,
    totalWordsRead: words,
    totalTimeSpentSeconds: seconds,
  };
}

// General is the Space the page opens in. Delta is in Work, with the second
// most time.
const LIBRARY: Library = {
  ...EMPTY_LIBRARY,
  spaces: ['General', 'Work'],
  currentSpaceIndex: 0,
  nextId: 5,
  transcripts: [
    transcript(1, 'beta', 'General', 2, 1500, 300),
    transcript(2, 'Alpha', 'General', 0, 0, 0),
    transcript(3, 'gamma', 'General', 1, 1234567, 3725),
    transcript(4, 'delta', 'Work', 1, 40, 400),
  ],
};

interface Page {
  readonly clock: FakeClock;
  readonly visibility: FakeVisibility;
}

function openPage(library: Library = LIBRARY): Page {
  const clock = new FakeClock();
  const visibility = new FakeVisibility();
  const note = new FlashNoteStore(null);
  note.markSeen();
  render(
    <App
      store={SavedLibraryStore.ready(new MemoryPersistence<Library>(), library)}
      settings={new SavedSettingsStore(window.localStorage)}
      flashNote={note}
      clock={clock}
      visibility={visibility}
    />,
  );
  return { clock, visibility };
}

function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}

function openStats(): HTMLElement {
  press('Settings');
  fireEvent.click(screen.getByRole('tab', { name: 'Stats' }));
  return screen.getByRole('tabpanel', { name: 'Stats' });
}

// Each card as [heading, line], in the order shown.
function cards(panel: HTMLElement): string[][] {
  return within(panel)
    .queryAllByRole('listitem')
    .map((card) => Array.from(card.querySelectorAll('p')).map((p) => p.textContent));
}

const NUMBERED = Array.from({ length: 200 }, (_, i) => `w${i + 1}`).join(' ');

function startReading(title: string): void {
  press('Add transcript');
  press('Blank transcript');
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: title } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Create' }));
  fireEvent.change(screen.getByLabelText('Transcript text'), { target: { value: NUMBERED } });
  press('Start reading');
}

function read(page: Page, ms: number): void {
  act(() => {
    page.clock.advance(ms);
  });
}

// The page is hidden for two listeners: the reader's own (the fake visibility)
// and the page's, which reads the document and listens for visibilitychange.
function setPageHidden(page: Page, hidden: boolean): void {
  act(() => {
    page.visibility.setHidden(hidden);
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (hidden ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function wordsReadSoFar(): number {
  return Number(screen.getByTestId('word').textContent.replace('w', '')) - 1;
}

describe('the tab', () => {
  test('is the last of five, and Settings opens on Defaults as before', () => {
    openPage();
    press('Settings');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Defaults',
      'Appearance',
      'Profiles',
      'Data',
      'Stats',
    ]);
    expect(screen.getByRole('tab', { name: 'Defaults' })).toHaveAttribute('aria-selected', 'true');
  });

  test('shows one card for every transcript of every Space, the most time first', () => {
    openPage();
    const panel = openStats();
    expect(cards(panel)).toEqual([
      ['gamma  ·  General', '1 read  ·  1,234,567 words read  ·  1h 02m total'],
      ['delta  ·  Work', '1 read  ·  40 words read  ·  6m 40s total'],
      ['beta  ·  General', '2 reads  ·  1,500 words read  ·  5m 00s total'],
      ['Alpha  ·  General', '0 reads  ·  0 words read  ·  0s total'],
    ]);
  });

  test('puts the note about when the totals update above the cards', () => {
    openPage();
    const panel = openStats();
    const note = within(panel).getByText(STATS_NOTE);
    const list = within(panel).getByRole('list');
    expect(note.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('says there are no transcripts, and shows no list, when there are none', () => {
    openPage(EMPTY_LIBRARY);
    const panel = openStats();
    expect(within(panel).getByText('No transcripts yet.')).toBeInTheDocument();
    expect(within(panel).queryByRole('list')).not.toBeInTheDocument();
    expect(within(panel).getByText(STATS_NOTE)).toBeInTheDocument();
  });

  test('has the Apply button, which closes Settings, as the other tabs do', () => {
    openPage();
    openStats();
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();
  });

  test('is read only: nothing in it can be pressed or typed in', () => {
    openPage();
    const panel = openStats();
    expect(within(panel).queryAllByRole('button')).toEqual([]);
    expect(within(panel).queryAllByRole('textbox')).toEqual([]);
  });

  test('takes the keyboard focus itself, so a short screen can scroll it', () => {
    openPage();
    const panel = openStats();
    expect(panel.getAttribute('tabindex')).toBe('0');
    panel.focus();
    expect(document.activeElement).toBe(panel);
  });
});

describe('the numbers come from reading', () => {
  test('Stop reading adds a read, its words and its time', () => {
    const page = openPage(EMPTY_LIBRARY);
    startReading('Notes');
    read(page, 4000);
    const words = wordsReadSoFar();
    expect(words).toBeGreaterThan(10);
    press('Stop reading');
    expect(cards(openStats())).toEqual([
      ['Notes  ·  General', `1 read  ·  ${String(words)} words read  ·  4s total`],
    ]);
  });

  test('a session that is only paused shows nothing yet, as the note says', () => {
    const page = openPage(EMPTY_LIBRARY);
    startReading('Notes');
    read(page, 4000);
    press('Pause');
    expect(cards(openStats())).toEqual([
      ['Notes  ·  General', '0 reads  ·  0 words read  ·  0s total'],
    ]);
  });

  test('hiding the page reports the running session, which the note also says', () => {
    const page = openPage(EMPTY_LIBRARY);
    startReading('Notes');
    read(page, 4000);
    setPageHidden(page, true);
    setPageHidden(page, false);
    const [card] = cards(openStats());
    expect(card?.[0]).toBe('Notes  ·  General');
    expect(card?.[1]).toMatch(/^1 read {2}· {2}\d+ words read {2}· {2}4s total$/u);
  });
});
