import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { TRANSCRIPT_DEFAULTS, type Transcript } from '../core/models';
import { SORT_ORDERS, type SortId } from '../core/transcriptSort';
import { Sidebar } from './Sidebar';

afterEach(cleanup);

function transcript(id: number, title: string, timesRead = 0, seconds = 0): Transcript {
  return {
    ...TRANSCRIPT_DEFAULTS,
    id,
    title,
    space: 'General',
    timesRead,
    totalTimeSpentSeconds: seconds,
  };
}

// The same three the desktop's own sort tests use, so the expected orders
// can be compared with theirs.
const BETA = transcript(1, 'beta', 2, 300);
const ALPHA = transcript(2, 'Alpha', 5, 100);
const GAMMA = transcript(3, 'gamma', 1, 900);
const THREE = [BETA, ALPHA, GAMMA];

const LABELS = [
  'Title (A–Z)',
  'Title (Z–A)',
  'Date added (newest first)',
  'Date added (oldest first)',
  'Most read',
  'Most time spent reading',
];

interface HarnessProps {
  readonly transcripts?: readonly Transcript[];
  readonly sort?: SortId;
  readonly onSortChange?: (id: SortId) => void;
}

// The page keeps the order in its settings and hands it down. This holds it
// in state, so a pick shows in the list the way it does on the page.
function Harness({ transcripts = THREE, sort = 'oldest', onSortChange }: HarnessProps) {
  const [current, setCurrent] = useState<SortId>(sort);
  return (
    <Sidebar
      transcripts={transcripts}
      selectedId={null}
      space="General"
      sort={current}
      onSortChange={(id) => {
        setCurrent(id);
        onSortChange?.(id);
      }}
      onSelect={vi.fn()}
      onAdd={vi.fn()}
      onDelete={vi.fn()}
      onPickSpace={vi.fn()}
      onNewSpace={vi.fn()}
    />
  );
}

function shown(): string[] {
  const list = screen.queryByRole('list');
  if (list === null) return [];
  return within(list)
    .getAllByRole('button')
    .filter((button) => !button.getAttribute('aria-label')?.startsWith('Delete'))
    .map((button) => button.textContent);
}

function sortButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Sort transcripts' });
}

function openMenu(): HTMLElement {
  fireEvent.click(sortButton());
  return screen.getByRole('menu');
}

function items(): HTMLElement[] {
  return within(screen.getByRole('menu')).getAllByRole('menuitemradio');
}

function ticked(): string[] {
  return items()
    .filter((item) => item.getAttribute('aria-checked') === 'true')
    .map((item) => item.textContent);
}

function key(name: string): void {
  const active = document.activeElement;
  if (active === null) throw new Error('nothing has the focus');
  fireEvent.keyDown(active, { key: name });
}

describe('the list in each order', () => {
  // What the desktop's test_each_order_sorts_the_way_its_label_says expects,
  // by id: beta is 1, Alpha is 2, gamma is 3.
  test.each([
    ['title_az', ['Alpha', 'beta', 'gamma']],
    ['title_za', ['gamma', 'beta', 'Alpha']],
    ['newest', ['gamma', 'Alpha', 'beta']],
    ['oldest', ['beta', 'Alpha', 'gamma']],
    ['most_read', ['Alpha', 'beta', 'gamma']],
    ['most_time', ['gamma', 'beta', 'Alpha']],
  ] as const)('%s', (sort, expected) => {
    render(<Harness sort={sort} />);
    expect(shown()).toEqual(expected);
  });

  test('a list handed over out of order is still shown in the order asked for', () => {
    render(<Harness transcripts={[GAMMA, BETA, ALPHA]} sort="oldest" />);
    expect(shown()).toEqual(['beta', 'Alpha', 'gamma']);
  });

  test('transcripts that tie stay in the order they came in, reversed orders too', () => {
    const tied = [transcript(1, 'same'), transcript(2, 'Same'), transcript(3, 'SAME')];
    for (const sort of ['title_az', 'title_za', 'most_read', 'most_time'] as const) {
      const { unmount } = render(<Harness transcripts={tied} sort={sort} />);
      expect(shown()).toEqual(['same', 'Same', 'SAME']);
      unmount();
    }
  });

  test('the search narrows the list first, and the order applies to what is left', () => {
    const more = [...THREE, transcript(4, 'Alphabet', 9, 50)];
    render(<Harness transcripts={more} sort="most_read" />);
    expect(shown()).toEqual(['Alphabet', 'Alpha', 'beta', 'gamma']);
    fireEvent.change(screen.getByLabelText('Search transcripts'), { target: { value: 'alpha' } });
    expect(shown()).toEqual(['Alphabet', 'Alpha']);
  });

  test('the search text is kept when the order changes', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Search transcripts'), { target: { value: 'a' } });
    expect(shown()).toEqual(['beta', 'Alpha', 'gamma']);
    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Title (Z–A)' }));
    expect(screen.getByLabelText('Search transcripts')).toHaveValue('a');
    expect(shown()).toEqual(['gamma', 'beta', 'Alpha']);
  });
});

describe('the sort button and its menu', () => {
  test('the button is there and the menu is closed', () => {
    render(<Harness />);
    expect(sortButton()).toHaveAttribute('aria-haspopup', 'menu');
    expect(sortButton()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('it opens a menu of the six orders, in the order the desktop shows them', () => {
    render(<Harness />);
    openMenu();
    expect(sortButton()).toHaveAttribute('aria-expanded', 'true');
    expect(items().map((item) => item.textContent)).toEqual(LABELS);
    // The labels are the ones in core, not a second copy of them.
    expect(LABELS).toEqual(Object.values(SORT_ORDERS).map((order) => order.label));
  });

  test.each(Object.keys(SORT_ORDERS) as SortId[])(
    '%s is the one ticked when it is in use',
    (sort) => {
      render(<Harness sort={sort} />);
      openMenu();
      expect(ticked()).toEqual([SORT_ORDERS[sort].label]);
    },
  );

  test('picking an order reports it, sorts the list and closes the menu', () => {
    const picked: SortId[] = [];
    render(<Harness onSortChange={(id) => picked.push(id)} />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Most time spent reading' }));
    expect(picked).toEqual(['most_time']);
    expect(shown()).toEqual(['gamma', 'beta', 'Alpha']);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(sortButton()).toHaveAttribute('aria-expanded', 'false');
  });

  test('the tick moves to the order that was picked', () => {
    render(<Harness />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Most read' }));
    openMenu();
    expect(ticked()).toEqual(['Most read']);
  });

  test('picking the order already in use closes the menu and changes nothing', () => {
    render(<Harness sort="title_az" />);
    openMenu();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Title (A–Z)' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(shown()).toEqual(['Alpha', 'beta', 'gamma']);
  });

  test('the button closes the menu again', () => {
    render(<Harness />);
    openMenu();
    fireEvent.click(sortButton());
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('a press beside the menu closes it and picks nothing', () => {
    const picked: SortId[] = [];
    render(<Harness onSortChange={(id) => picked.push(id)} />);
    openMenu();
    fireEvent.pointerDown(screen.getByLabelText('Search transcripts'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(picked).toEqual([]);
  });

  test('a press inside the menu does not close it', () => {
    render(<Harness />);
    openMenu();
    fireEvent.pointerDown(screen.getByRole('menuitemradio', { name: 'Most read' }));
    expect(screen.getByRole('menu')).toBeVisible();
  });

  test('the menu is not part of the list of transcripts', () => {
    render(<Harness />);
    openMenu();
    expect(within(screen.getByRole('list')).queryByRole('menu')).toBeNull();
    expect(shown()).toEqual(['beta', 'Alpha', 'gamma']);
  });
});

describe('the menu with the keyboard', () => {
  test('opening it puts the keyboard on the order in use', () => {
    render(<Harness sort="most_read" />);
    openMenu();
    expect(screen.getByRole('menuitemradio', { name: 'Most read' })).toHaveFocus();
  });

  test('the arrows move through the orders and go round at the ends', () => {
    render(<Harness sort="title_az" />);
    openMenu();
    expect(items()[0]).toHaveFocus();
    key('ArrowUp');
    expect(items()[5]).toHaveFocus();
    key('ArrowDown');
    expect(items()[0]).toHaveFocus();
    key('ArrowDown');
    expect(items()[1]).toHaveFocus();
  });

  test('Home and End go to the first and the last order', () => {
    render(<Harness sort="newest" />);
    openMenu();
    key('End');
    expect(items()[5]).toHaveFocus();
    key('Home');
    expect(items()[0]).toHaveFocus();
  });

  test('only the item with the keyboard is a stop for Tab', () => {
    // Newest is the third item, so one step down is the fourth.
    render(<Harness sort="newest" />);
    openMenu();
    expect(items().map((item) => item.tabIndex)).toEqual([-1, -1, 0, -1, -1, -1]);
    key('ArrowDown');
    expect(items().map((item) => item.tabIndex)).toEqual([-1, -1, -1, 0, -1, -1]);
  });

  test('Escape closes the menu, picks nothing and gives the keyboard back to the button', () => {
    const picked: SortId[] = [];
    render(<Harness onSortChange={(id) => picked.push(id)} />);
    openMenu();
    key('ArrowDown');
    key('Escape');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(picked).toEqual([]);
    expect(sortButton()).toHaveFocus();
  });

  test('Tab closes the menu and picks nothing', () => {
    const picked: SortId[] = [];
    render(<Harness onSortChange={(id) => picked.push(id)} />);
    openMenu();
    key('Tab');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(picked).toEqual([]);
  });

  test('after a pick made with the keyboard the keyboard is back on the button', () => {
    render(<Harness />);
    openMenu();
    key('ArrowDown');
    // Enter and Space on a button are a click. jsdom does not turn the key
    // into one, so the click is sent here.
    fireEvent.click(document.activeElement as HTMLElement);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(sortButton()).toHaveFocus();
  });
});
