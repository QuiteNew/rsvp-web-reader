import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

import styles from './Dialog.module.css';

interface DialogProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  // A wider window, for Settings.
  readonly wide?: boolean;
  // The id of the text that says what the window is about, read out by a
  // screen reader after the title. For a window that is mostly a message.
  readonly describedBy?: string;
}

// The dialogs open now, the newest last. A dialog can open over another
// (Chunking over Settings), and Escape and Tab are for the one on top only.
const openDialogs: string[] = [];

// Where each open dialog gives the keyboard back when it closes, by the id of
// its title. A list, because the first choice can be gone by then: Add
// Transcript closes as the title window opens, and the button that opened
// the title window goes with it. Then the title window falls back to what
// opened Add Transcript.
const returnTargets = new Map<string, readonly HTMLElement[]>();

// What can take the keyboard inside a dialog. Hidden ones are left out, such
// as the file input behind "Import from a file".
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
  'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    // checkVisibility() also leaves out what CSS hides. The test browser
    // (jsdom) does not have it, and there everything counts as shown.
    (element) => !element.closest('[hidden]') && (element.checkVisibility?.() ?? true),
  );
}

// The element to give the keyboard back to, worked out as the dialog opens.
// Only one the keyboard was on: :focus-visible is how the browser marks a
// focus that came from the keyboard. After a click the app lets go of a
// button's focus so Space keeps pausing and playing
// (usePointerLetsGoOfFocus.ts), and handing the focus back to a clicked
// button would undo that. Safari's own <dialog> makes the same choice.
function whereToReturn(): readonly HTMLElement[] {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return [];
  const own = active.matches(':focus-visible') ? [active] : [];
  const outer = active.closest('[role="dialog"]')?.getAttribute('aria-labelledby');
  const fallbacks = outer == null ? [] : (returnTargets.get(outer) ?? []);
  return [...own, ...fallbacks];
}

// A small window over the page, like the desktop app's pop-up windows.
// Escape and a click beside it both close it. While it is open the keyboard
// stays in it: it moves in when the window opens, Tab and Shift+Tab go round
// inside it, and it goes back where it was when the window closes.
export function Dialog({ title, onClose, children, wide = false, describedBy }: DialogProps) {
  const titleId = useId();
  const windowRef = useRef<HTMLDivElement>(null);
  // Read once, while the window is drawn for the first time, so before
  // anything inside it takes the focus.
  const [returnTo] = useState(whereToReturn);

  // Layout effects, so this runs in the same moment the window appears and
  // goes. When one window replaces another, the old one gives the focus back
  // first and the new one takes it after, in that order.
  useLayoutEffect(() => {
    returnTargets.set(titleId, returnTo);
    const box = windowRef.current;
    // An input with autoFocus has the focus already. Otherwise the window
    // itself takes it, so a screen reader says its title, and the next Tab
    // goes to the first control in it.
    if (box !== null && !box.contains(document.activeElement)) box.focus();
    return () => {
      returnTargets.delete(titleId);
      returnTo.find((element) => element.isConnected)?.focus();
    };
  }, [titleId, returnTo]);

  // The newest onClose, read when a key comes. The window is put on the list
  // of open dialogs once, when it opens: if it were taken off and put back
  // each time onClose changed (an arrow function written in place is a new
  // one on every redraw), a window under another would land on top again.
  const closeRef = useRef(onClose);
  useLayoutEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    openDialogs.push(titleId);
    function onKey(event: KeyboardEvent) {
      if (openDialogs.at(-1) !== titleId) return;
      if (event.key === 'Escape') closeRef.current();
      if (event.key === 'Tab') keepTabInside(event);
    }
    function keepTabInside(event: KeyboardEvent) {
      const box = windowRef.current;
      if (box === null) return;
      const stops = focusables(box);
      const at = stops.indexOf(document.activeElement as HTMLElement);
      const first = stops[0];
      const last = stops.at(-1);
      // Only the two ends, and a focus that is on no control at all (the
      // window itself, or somewhere outside it), need help. Between them the
      // browser's own Tab order is right.
      if (event.shiftKey && (at <= 0 || first === undefined)) {
        event.preventDefault();
        (last ?? box).focus();
      } else if (!event.shiftKey && (at === -1 || at === stops.length - 1)) {
        event.preventDefault();
        (first ?? box).focus();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openDialogs.splice(openDialogs.indexOf(titleId), 1);
    };
  }, [titleId]);

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={windowRef}
        className={wide ? `${styles.window} ${styles.wide}` : styles.window}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        // So the window itself can take the focus as it opens, but is never
        // a stop on the way round with Tab.
        tabIndex={-1}
      >
        <div className={styles.titleBar}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  );
}

interface NameDialogProps {
  readonly title: string;
  readonly label: string;
  readonly confirm: string;
  readonly onClose: () => void;
  // Returns a message when the name is refused, or null when it was taken.
  // `space` is the Space picked, or an empty string when the window does not
  // ask for one.
  readonly onSubmit: (name: string, space: string) => string | null;
  // The name to start with, such as an imported file's name.
  readonly initialValue?: string;
  // A word of caution under the name, such as for a very long file.
  readonly warning?: string;
  // Select the starting name, so typing replaces it. For renaming.
  readonly selectText?: boolean;
  // A second question under the name: which Space, as the desktop's New
  // Transcript window asks. The names to pick from, and the one to start on.
  readonly space?: { readonly names: readonly string[]; readonly initial: string };
}

// A dialog that asks for one name: a new Space, or a new transcript's title.
// A new transcript's also asks for the Space it goes in.
export function NameDialog({
  title,
  label,
  confirm,
  onClose,
  onSubmit,
  initialValue = '',
  warning,
  selectText = false,
  space,
}: NameDialogProps) {
  const inputId = useId();
  const spaceId = useId();
  return (
    <Dialog title={title} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const input = event.currentTarget.elements.namedItem('name') as HTMLInputElement;
          const picked = event.currentTarget.elements.namedItem('space');
          const problem = onSubmit(
            input.value,
            picked instanceof HTMLSelectElement ? picked.value : '',
          );
          if (problem === null) onClose();
          else input.setCustomValidity(problem);
          input.reportValidity();
        }}
      >
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
        <input
          id={inputId}
          name="name"
          className={styles.input}
          autoFocus
          autoComplete="off"
          defaultValue={initialValue}
          onFocus={
            selectText
              ? (event) => {
                  event.currentTarget.select();
                }
              : undefined
          }
          onInput={(event) => {
            event.currentTarget.setCustomValidity('');
          }}
        />
        {space !== undefined && (
          <>
            <label htmlFor={spaceId} className={`${styles.label} ${styles.second}`}>
              Space
            </label>
            <select id={spaceId} name="space" className={styles.input} defaultValue={space.initial}>
              {space.names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </>
        )}
        {warning !== undefined && <p className={styles.warning}>{warning}</p>}
        <div className={styles.buttons}>
          <button type="button" className={styles.action} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.action}>
            {confirm}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

interface MessageDialogProps {
  readonly title: string;
  readonly message: string;
  readonly onClose: () => void;
}

// A message and an OK button, like the desktop's MessageDialog. Line breaks
// in the message are kept, so a reason can stand in a paragraph of its own.
export function MessageDialog({ title, message, onClose }: MessageDialogProps) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className={styles.message}>{message}</p>
      <div className={`${styles.buttons} ${styles.alone}`}>
        <button type="button" className={styles.action} autoFocus onClick={onClose}>
          OK
        </button>
      </div>
    </Dialog>
  );
}

interface ConfirmDialogProps {
  readonly title: string;
  readonly message: string;
  // The text of the button that goes ahead, such as Delete.
  readonly confirm: string;
  readonly onConfirm: () => void;
  readonly onClose: () => void;
}

// Asks before something that cannot be taken back, like the desktop's
// ProfileConfirmDialog. Cancel has the focus, so Enter never goes ahead:
// the desktop leaves Enter out of these on purpose. Escape cancels.
export function ConfirmDialog({ title, message, confirm, onConfirm, onClose }: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className={styles.message}>{message}</p>
      <div className={styles.buttons}>
        <button type="button" className={styles.action} autoFocus onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirm}
        </button>
      </div>
    </Dialog>
  );
}
