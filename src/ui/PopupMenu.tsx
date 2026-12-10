import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';

import styles from './App.module.css';

export interface PopupMenuItem<Id extends string> {
  readonly id: Id;
  readonly label: string;
}

interface PopupMenuProps<Id extends string> {
  // What a screen reader calls the menu.
  readonly label: string;
  readonly items: readonly PopupMenuItem<Id>[];
  // The item in use. It is ticked, and the keyboard starts on it.
  readonly checkedId: Id;
  readonly onPick: (id: Id) => void;
  // Asks the owner to take the menu away without picking anything.
  readonly onClose: () => void;
  // The button that opened the menu. A press on it is not a press beside the
  // menu, because the button closes the menu itself.
  readonly anchor: RefObject<HTMLElement | null>;
}

// A small menu of choices where one is in use, like the desktop's pop-up
// sort menu. Each choice is a button, so a click, Enter and Space all pick it.
//
// What the keyboard does follows the usual rules for a menu: it starts on the
// item in use, the arrows go through the items and round at the ends, Home and
// End go to the first and last, Escape closes it, and Tab closes it and moves
// on. Only one item is a stop for Tab at a time, so Shift+Tab does not have to
// go through all of them. When the menu was worked with the keyboard, the
// keyboard goes back to the button as the menu goes away.
//
// The reading shortcuts stay out of it: core/shortcuts.ts leaves every key to
// anything inside role="menu".
export function PopupMenu<Id extends string>({
  label,
  items,
  checkedId,
  onPick,
  onClose,
  anchor,
}: PopupMenuProps<Id>) {
  const menu = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      items.findIndex((item) => item.id === checkedId),
    ),
  );
  const usedKeyboard = useRef(false);
  // The newest onClose, so the listener below is not taken off and put back
  // every time the page draws.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // The keyboard follows the item that is active, which also puts it on the
  // item in use as the menu opens.
  useEffect(() => {
    buttons.current[active]?.focus();
  }, [active]);

  // A press anywhere else closes the menu.
  useEffect(() => {
    function onPointerDown(event: PointerEvent): void {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menu.current?.contains(target) === true) return;
      if (anchor.current?.contains(target) === true) return;
      close.current();
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [anchor]);

  // As the menu goes away after the keyboard was used on it, the keyboard
  // goes back to the button that opened it.
  useEffect(() => {
    const button = anchor.current;
    return () => {
      if (usedKeyboard.current) button?.focus();
    };
  }, [anchor]);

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
        onClose();
        break;
      case 'Tab':
        // The key still does its usual work, from the button.
        onClose();
        return;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div ref={menu} className={styles.menu} role="menu" aria-label={label} onKeyDown={onKeyDown}>
      {items.map((item, index) => (
        <button
          key={item.id}
          ref={(element) => {
            buttons.current[index] = element;
          }}
          type="button"
          role="menuitemradio"
          aria-checked={item.id === checkedId}
          tabIndex={index === active ? 0 : -1}
          className={styles.menuItem}
          onClick={() => {
            onPick(item.id);
          }}
        >
          <span className={styles.menuDot} aria-hidden="true" />
          {item.label}
        </button>
      ))}
    </div>
  );
}
