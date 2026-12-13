import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';

import { boldSegments } from '../core/boldSegments';
import { copyRange, copyWithBold, type RangeCopyOutcome } from './boldCopy';
import type { Point } from './menuPlace';
import { SelectionMenu } from './SelectionMenu';

interface BoldTextProps {
  readonly text: string;
  readonly className: string;
  readonly label: string;
  // Shown while there is no text, since this box cannot be typed in.
  readonly placeholder: string;
  // Called after a copy that touched the view, with whether the bold went
  // along, or that it could not be done. The page says so beside Start
  // reading.
  readonly onCopied: (outcome: 'bold' | 'plain' | 'failed') => void;
}

// What the right-click menu was opened for: where the pointer was, and the
// selection at that moment, kept as a range so that what is copied is what
// was selected when the menu opened.
interface OpenMenu {
  readonly at: Point;
  readonly range: Range;
}

// A mouse gets the menu. A touch screen keeps the browser's own, which has
// its Copy bar for a selection and no right click to take over.
function pointerIsFine(): boolean {
  return typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: fine)').matches;
}

const MENU_ITEMS = [{ id: 'copy', label: 'Copy with bold' }] as const;

// Safari drops the page selection when the focus moves to another element,
// and the menu moves the focus when it opens and when it gives the keyboard
// back. This puts the selection from the right click back, so the text stays
// highlighted and Ctrl+C still has something to copy. A selection that is
// still there is left alone, and so is a range the text has since emptied.
function putSelectionBack(element: HTMLElement, range: Range): void {
  if (range.collapsed) return;
  const selection = element.ownerDocument.getSelection();
  if (selection === null) return;
  if (selection.rangeCount === 1 && !selection.isCollapsed) return;
  selection.removeAllRanges();
  selection.addRange(range.cloneRange());
}

// The transcript's text with the start of every word in bold. A text box
// cannot show bold, so while the look is on this takes the text box's place,
// read only. The text itself is never changed. A copy out of it takes the
// bold along (see boldCopy.ts). A right click on a selection opens a small
// menu with Copy with bold, as on the desktop.
//
// The pieces are put into the page directly and not drawn by React. A long
// transcript has a hundred thousand of them, and React would compare them
// all each time the page draws. This way they are built only when the text
// changes.
export function BoldText({ text, className, label, placeholder, onCopied }: BoldTextProps) {
  const box = useRef<HTMLDivElement>(null);
  // The newest onCopied, so the copy listener below is not taken off and put
  // back every time the page draws.
  const copied = useRef(onCopied);
  useEffect(() => {
    copied.current = onCopied;
  });
  const [menu, setMenu] = useState<OpenMenu | null>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    const pieces = document.createDocumentFragment();
    for (const segment of boldSegments(text)) {
      if (segment.bold) {
        const bold = document.createElement('b');
        bold.textContent = segment.text;
        pieces.append(bold);
      } else {
        pieces.append(segment.text);
      }
    }
    element.replaceChildren(pieces);
  }, [text]);

  // The copy is caught on the whole page: where a copy event is sent depends
  // on the browser, and copyWithBold() itself checks that the selection is in
  // this view.
  useEffect(() => {
    function copy(event: ClipboardEvent) {
      if (box.current === null) return;
      const outcome = copyWithBold(event, box.current);
      if (outcome !== 'nothing') copied.current(outcome);
    }
    document.addEventListener('copy', copy);
    return () => {
      document.removeEventListener('copy', copy);
    };
  }, []);

  // Ctrl+A (Cmd+A on a Mac) selects the text of the view, as it does in a
  // text box. In a part of the page that is not a text box the browser would
  // select the whole page.
  function selectAll(event: KeyboardEvent<HTMLDivElement>) {
    const element = box.current;
    if (element === null || event.altKey || event.shiftKey) return;
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'a') return;
    event.preventDefault();
    element.ownerDocument.getSelection()?.selectAllChildren(element);
  }

  // A right click on a selected piece of the text. With nothing selected,
  // with only white space selected, with a selection that reaches outside the
  // view, or on a touch screen, the browser's own menu is left alone.
  function openMenu(event: MouseEvent<HTMLDivElement>) {
    const element = box.current;
    if (element === null || !pointerIsFine()) return;
    const selection = element.ownerDocument.getSelection();
    if (selection === null || selection.rangeCount !== 1 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) return;
    if (range.toString().trim() === '') return;
    event.preventDefault();
    setMenu({ at: { x: event.clientX, y: event.clientY }, range: range.cloneRange() });
  }

  // The menu's item takes the focus when it opens (the child's effect runs
  // first), and that can drop the selection, so it is put back after it.
  useEffect(() => {
    if (menu !== null && box.current !== null) putSelectionBack(box.current, menu.range);
  }, [menu]);

  // Closes the menu. When the keyboard was used on it, it goes back to the
  // text at once, before Tab does its usual work, and the selection with it.
  function closeMenu(keyboard: boolean) {
    setMenu(null);
    const element = box.current;
    if (!keyboard || element === null) return;
    element.focus();
    if (menu !== null) putSelectionBack(element, menu.range);
  }

  // The write to the clipboard is asked for here, inside the click, since a
  // browser allows it only while the click still counts. The text may have
  // been changed under the menu, which leaves the kept range empty.
  function pickFromMenu(keyboard: boolean) {
    const element = box.current;
    const kept = menu;
    closeMenu(keyboard);
    if (element === null || kept === null || kept.range.collapsed) return;
    void copyRange(kept.range, element).then((outcome: RangeCopyOutcome) => {
      copied.current(outcome);
    });
  }

  return (
    <>
      <div
        ref={box}
        className={className}
        role="textbox"
        aria-label={label}
        aria-readonly="true"
        aria-multiline="true"
        tabIndex={0}
        data-placeholder={placeholder}
        onKeyDown={selectAll}
        onContextMenu={openMenu}
      />
      {menu !== null && (
        <SelectionMenu
          label="Selection"
          items={MENU_ITEMS}
          at={menu.at}
          onPick={(_id, keyboard) => {
            pickFromMenu(keyboard);
          }}
          onClose={closeMenu}
        />
      )}
    </>
  );
}
