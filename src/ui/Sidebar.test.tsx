import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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
  readonly onSelect?: (id: number) => void;
  readonly onRename?: (id: number, title: string) => void;
  readonly onMove?: (transcript: Transcript) => void;
}

// The page keeps the order in its settings and the titles in the library, and
// hands them down. This holds both in state, so a pick or a rename shows in the
// list the way it does on the page.
function Harness({
  transcripts = THREE,
  sort = 'oldest',
  onSortChange,
  onSelect,
  onRename,
  onMove,
}: HarnessProps) {
  const [current, setCurrent] = useState<SortId>(sort);
  const [list, setList] = useState(transcripts);
  return (
    <Sidebar
      transcripts={list}
      selectedId={null}
      space="General"
      sort={current}
      onSortChange={(id) => {
        setCurrent(id);
        onSortChange?.(id);
      }}
      onRename={(id, title) => {
        setList(list.map((t) => (t.id === id ? { ...t, title } : t)));
        onRename?.(id, title);
      }}
      onSelect={(id) => {
        onSelect?.(id);
      }}
      onMove={(t) => {
        onMove?.(t);
      }}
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
    .filter((button) => !/^(Delete|Rename|Move) /.test(button.getAttribute('aria-label') ?? ''))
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

// What the desktop's test_sidebar_rows.py says about renaming from the list.
describe('renaming from the list', () => {
  function pencil(title: string): HTMLElement {
    return screen.getByRole('button', { name: `Rename ${title}` });
  }

  function box(title: string): HTMLInputElement {
    return screen.getByRole('textbox', { name: `New name for ${title}` });
  }

  function type(title: string, text: string): HTMLInputElement {
    const input = box(title);
    fireEvent.change(input, { target: { value: text } });
    return input;
  }

  test('every row has a pencil button, and no box is open at first', () => {
    render(<Harness />);
    for (const title of ['beta', 'Alpha', 'gamma']) expect(pencil(title)).toBeVisible();
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
  });

  test('the pencil puts a box in the place of the title, with the whole title selected', () => {
    render(<Harness />);
    fireEvent.click(pencil('beta'));
    const input = box('beta');
    expect(input).toHaveValue('beta');
    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(4);
    // Only that row: the others keep their titles.
    expect(shown()).toEqual(['Alpha', 'gamma']);
    expect(screen.queryByRole('textbox', { name: 'New name for Alpha' })).toBeNull();
  });

  test('the pencil does not open the transcript', () => {
    const opened: number[] = [];
    render(<Harness onSelect={(id) => opened.push(id)} />);
    fireEvent.click(pencil('beta'));
    expect(opened).toEqual([]);
  });

  test('a double click on a title opens it, as a click does, and starts the rename', () => {
    const opened: number[] = [];
    render(<Harness onSelect={(id) => opened.push(id)} />);
    const title = screen.getByRole('button', { name: 'beta' });
    // What a mouse sends for a double click: two clicks, then the double click.
    fireEvent.click(title);
    fireEvent.click(title);
    fireEvent.doubleClick(title);
    expect(opened).toEqual([1, 1]);
    expect(box('beta')).toHaveFocus();
  });

  test('one click only opens', () => {
    const opened: number[] = [];
    render(<Harness onSelect={(id) => opened.push(id)} />);
    fireEvent.click(screen.getByRole('button', { name: 'beta' }));
    expect(opened).toEqual([1]);
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
  });

  test('Enter saves the new title, trimmed, and the box goes', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    const input = type('beta', '  Chapter two ');
    fireEvent.submit(input.form as HTMLFormElement);
    expect(saved).toEqual([[1, 'Chapter two']]);
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
    expect(shown()).toEqual(['Chapter two', 'Alpha', 'gamma']);
  });

  test('leaving the box saves it too', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    fireEvent.change(box('beta'), { target: { value: 'Chapter two' } });
    fireEvent.blur(box('beta'));
    expect(saved).toEqual([[1, 'Chapter two']]);
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
  });

  test('Escape gives up: nothing is saved, even if the box also loses the keyboard', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    const input = type('beta', 'Never saved');
    // Some browsers send a blur as a focused box is taken away. Both events
    // reach the box before the page has drawn again, so they go in together.
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
      fireEvent.blur(input);
    });
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
    expect(shown()).toEqual(['beta', 'Alpha', 'gamma']);
    expect(saved).toEqual([]);
  });

  test('Enter and the blur that may follow it save once', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    const input = type('beta', 'one');
    act(() => {
      fireEvent.submit(input.form as HTMLFormElement);
      fireEvent.blur(input);
    });
    expect(saved).toEqual([[1, 'one']]);
  });

  test('Escape in the box does not travel on to the page', () => {
    render(<Harness />);
    fireEvent.click(pencil('beta'));
    const seen: string[] = [];
    const listen = (event: KeyboardEvent): void => {
      seen.push(event.key);
    };
    document.addEventListener('keydown', listen);
    try {
      fireEvent.keyDown(box('beta'), { key: 'Escape' });
    } finally {
      document.removeEventListener('keydown', listen);
    }
    expect(seen).toEqual([]);
  });

  test.each([
    ['empty', '   '],
    ['the same title', ' beta '],
  ])('%s is not saved, and the box still goes', (_name, typed) => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    const input = type('beta', typed);
    fireEvent.submit(input.form as HTMLFormElement);
    expect(saved).toEqual([]);
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
    expect(shown()).toEqual(['beta', 'Alpha', 'gamma']);
  });

  test('a title is trimmed as Python trims it, not as JavaScript does', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    // U+001F is white space to Python's strip() and not to JavaScript's trim().
    fireEvent.click(pencil('beta'));
    fireEvent.submit(type('beta', '\u001Fname\u001F').form as HTMLFormElement);
    // U+FEFF is the other way round: Python keeps it.
    fireEvent.click(pencil('Alpha'));
    fireEvent.submit(type('Alpha', '\uFEFFAlpha2').form as HTMLFormElement);
    expect(saved).toEqual([
      [1, 'name'],
      [2, '\uFEFFAlpha2'],
    ]);
  });

  test('a long title is kept whole, as on the desktop', () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    const long = 'x'.repeat(500);
    fireEvent.click(pencil('beta'));
    fireEvent.submit(type('beta', long).form as HTMLFormElement);
    expect(saved).toEqual([[1, long]]);
  });

  test("going to another row's pencil saves the first rename and starts the second", () => {
    const saved: [number, string][] = [];
    render(<Harness onRename={(id, title) => saved.push([id, title])} />);
    fireEvent.click(pencil('beta'));
    fireEvent.change(box('beta'), { target: { value: 'first' } });
    // A real click moves the keyboard to the button first, which is what
    // takes it out of the box.
    pencil('Alpha').focus();
    fireEvent.click(pencil('Alpha'));
    expect(saved).toEqual([[1, 'first']]);
    expect(box('Alpha')).toHaveValue('Alpha');
    expect(screen.queryByRole('textbox', { name: 'New name for first' })).toBeNull();
  });

  test('the list is sorted again by the new title', () => {
    render(<Harness sort="title_az" />);
    expect(shown()).toEqual(['Alpha', 'beta', 'gamma']);
    fireEvent.click(pencil('Alpha'));
    fireEvent.submit(type('Alpha', 'zeta').form as HTMLFormElement);
    expect(shown()).toEqual(['beta', 'gamma', 'zeta']);
  });

  test('the search is applied to the new title', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Search transcripts'), { target: { value: 'gam' } });
    expect(shown()).toEqual(['gamma']);
    fireEvent.click(pencil('gamma'));
    fireEvent.submit(type('gamma', 'delta').form as HTMLFormElement);
    expect(screen.getByText('No title matches the search.')).toBeVisible();
  });

  test("Enter and Escape give the keyboard back to that row's pencil", () => {
    render(<Harness />);
    fireEvent.click(pencil('beta'));
    fireEvent.submit(type('beta', 'one').form as HTMLFormElement);
    expect(pencil('one')).toHaveFocus();

    fireEvent.click(pencil('one'));
    fireEvent.keyDown(box('one'), { key: 'Escape' });
    expect(pencil('one')).toHaveFocus();
  });

  test('leaving the box by clicking elsewhere does not pull the keyboard back', async () => {
    render(<Harness />);
    fireEvent.click(pencil('beta'));
    const search = screen.getByLabelText('Search transcripts');
    // The browser sends the blur as the keyboard moves, and then the page
    // gets its turn to run what it planned after the box went.
    await act(async () => {
      search.focus();
      await Promise.resolve();
    });
    expect(screen.queryByRole('textbox', { name: /New name for/ })).toBeNull();
    expect(search).toHaveFocus();
  });

  test('the delete button stays on the row while it is renamed', () => {
    render(<Harness />);
    fireEvent.click(pencil('beta'));
    expect(screen.getByRole('button', { name: 'Delete beta' })).toBeVisible();
  });
});

// The desktop opens its Move window from a right click on the row. The web
// has that and a button, since a phone has no right click.
describe('moving from the list', () => {
  const moveButton = (title: string) => screen.getByRole('button', { name: `Move ${title}` });

  test('every row has a move button, named after its title', () => {
    render(<Harness />);
    for (const title of ['beta', 'Alpha', 'gamma']) expect(moveButton(title)).toBeVisible();
  });

  test('the button hands over that transcript and does not open it', () => {
    const moved: Transcript[] = [];
    const opened: number[] = [];
    render(<Harness onMove={(t) => moved.push(t)} onSelect={(id) => opened.push(id)} />);
    fireEvent.click(moveButton('Alpha'));
    expect(moved).toEqual([ALPHA]);
    expect(opened).toEqual([]);
  });

  test('a right click on a title does the same, and the browser keeps its own menu away', () => {
    const moved: Transcript[] = [];
    const opened: number[] = [];
    render(<Harness onMove={(t) => moved.push(t)} onSelect={(id) => opened.push(id)} />);
    // fireEvent returns false when the page called preventDefault.
    const notHeld = fireEvent.contextMenu(screen.getByRole('button', { name: 'gamma' }));
    expect(notHeld).toBe(false);
    expect(moved).toEqual([GAMMA]);
    expect(opened).toEqual([]);
  });

  test('so does a right click on the row beside the title', () => {
    const moved: Transcript[] = [];
    render(<Harness onMove={(t) => moved.push(t)} />);
    const row = screen.getByRole('button', { name: 'beta' }).closest('li');
    if (row === null) throw new Error('no row');
    fireEvent.contextMenu(row);
    expect(moved).toEqual([BETA]);
  });

  test('a right click in the rename box is left to the browser, for copy and paste', () => {
    const moved: Transcript[] = [];
    render(<Harness onMove={(t) => moved.push(t)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename beta' }));
    const notHeld = fireEvent.contextMenu(
      screen.getByRole('textbox', { name: 'New name for beta' }),
    );
    expect(notHeld).toBe(true);
    expect(moved).toEqual([]);
  });

  test('the move button is still there while a title is renamed, and is not a title', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename beta' }));
    expect(moveButton('beta')).toBeVisible();
    expect(shown()).toEqual(['Alpha', 'gamma']);
  });

  test('a renamed transcript has its new name on the move button', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Rename beta' }));
    const box = screen.getByRole<HTMLInputElement>('textbox', { name: 'New name for beta' });
    fireEvent.change(box, { target: { value: 'delta' } });
    fireEvent.submit(box.form as HTMLFormElement);
    expect(moveButton('delta')).toBeVisible();
  });
});
