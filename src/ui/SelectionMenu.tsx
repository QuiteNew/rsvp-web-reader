import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

import styles from './App.module.css';
import { placeMenu, type Point } from './menuPlace';

export interface SelectionMenuItem<Id extends string> {
  readonly id: Id;
  readonly label: string;
}

interface SelectionMenuProps<Id extends string> {
  // What a screen reader calls the menu.
  readonly label: string;
  readonly items: readonly SelectionMenuItem<Id>[];
  // Where the pointer was, in the page's own coordinates.
  readonly at: Point;
  // `keyboard` is whether the keyboard was used on the menu, so the owner
  // can give it back to where it came from.
  readonly onPick: (id: Id, keyboard: boolean) => void;
  readonly onClose: (keyboard: boolean) => void;
}

// A small menu that opens at the pointer, like the desktop's popup for a
// selection. It is not under a button, so it is its own piece next to
// PopupMenu, which hangs under the sort button and ticks the item in use.
//
// It is fixed to the page, so a clipped or scrolled box cannot cut it off, and
// it is drawn where it is used and not on the page's body, so that it stays
// inside the main part of the page for a screen reader. It is put where the
// pointer was before the first draw, pushed back from the edges (see
// menuPlace.ts).
//
// The keyboard starts on the first item. The arrows, Home and End go through
// the items, Enter and Space pick one, Escape closes the menu and gives the
// keyboard back, and Tab does the same and goes on from there. A press
// beside the menu, a new window size and any scrolling close it, since it
// would be left where the pointer was.
//
// The reading shortcuts stay out of it: they leave every key to anything
// inside role="menu" (see useShortcuts.ts).
export function SelectionMenu<Id extends string>({
  label,
  items,
  at,
  onPick,
  onClose,
}: SelectionMenuProps<Id>) {
  const menu = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const usedKeyboard = useRef(false);
  // The newest onClose, so the listeners below are not taken off and put
  // back every time the page draws.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    const element = menu.current;
    if (element === null) return;
    const box = element.getBoundingClientRect();
    const place = placeMenu(
      at,
      { width: box.width, height: box.height },
      { width: window.innerWidth, height: window.innerHeight },
    );
    element.style.left = `${place.left}px`;
    element.style.top = `${place.top}px`;
  }, [at]);

  useEffect(() => {
    buttons.current[active]?.focus({ preventScroll: true });
  }, [active]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent): void {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menu.current?.contains(target) === true) return;
      close.current(false);
    }
    function onAway(): void {
      close.current(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    // Scrolling does not bubble, so it is caught on the way down.
    document.addEventListener('scroll', onAway, true);
    window.addEventListener('resize', onAway);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('scroll', onAway, true);
      window.removeEventListener('resize', onAway);
    };
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    usedKeyboard.current = true;
    const last = items.length - 1;
    switch (event.key) {
      case 'ArrowDown':
        setActive((active + 1) % items.length);
        break;
      case 'ArrowUp':
        setActive(active === 0 ? last : active - 1);
        break;
      case 'Home':
        setActive(0);
        break;
      case 'End':
        setActive(last);
        break;
      case 'Escape':
        onClose(true);
        break;
      case 'Tab':
        // The owner puts the keyboard back first, so Tab goes on from there
        // and not from a menu that is about to go.
        onClose(true);
        return;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div
      ref={menu}
      className={`${styles.menu} ${styles.menuFloating}`}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => {
        // Not the browser's menu over ours.
        event.preventDefault();
      }}
    >
      {items.map((entry, index) => (
        <button
          key={entry.id}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="menuitem"
          tabIndex={index === active ? 0 : -1}
          className={styles.menuItem}
          onClick={() => {
            onPick(entry.id, usedKeyboard.current);
          }}
        >
          {entry.label}
        </button>
      ))}
    </div>
  );
}
