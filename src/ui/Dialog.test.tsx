// The keyboard in a dialog: it moves in when the window opens, Tab goes round
// inside it, and it goes back to where it was when the window closes.
//
// The test browser (jsdom) does not move the focus on Tab by itself, so these
// check the two ends, where the dialog moves it. It also counts every focus
// as one from the keyboard, so the case of a window opened with a click is in
// e2e/focus.spec.ts, in real browsers.
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, test } from 'vitest';

import { Dialog, NameDialog } from './Dialog';

function tab(shift = false): void {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', shiftKey: shift });
}

// A page with one button that opens a dialog with three controls, and a
// hidden file input that Tab must skip.
function Page({ autoFocusMiddle = false }: { autoFocusMiddle?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button">Behind</button>
      {open && (
        <Dialog title="Things" onClose={() => setOpen(false)}>
          <button type="button">One</button>
          <input aria-label="Two" autoFocus={autoFocusMiddle} />
          <input type="file" hidden aria-label="Hidden" />
          <button type="button">Three</button>
        </Dialog>
      )}
    </>
  );
}

function openWithKeyboard(): void {
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
}

describe('Dialog and the keyboard', () => {
  test('the window takes the focus when nothing in it does, and says its name', () => {
    render(<Page />);
    openWithKeyboard();
    const dialog = screen.getByRole('dialog', { name: 'Things' });
    expect(dialog).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: 'Things' })).toBeInTheDocument();
  });

  test('a control with autoFocus keeps the focus', () => {
    render(<Page autoFocusMiddle />);
    openWithKeyboard();
    expect(screen.getByRole('textbox', { name: 'Two' })).toHaveFocus();
  });

  test('Tab from the window goes to its first control, the Close button', () => {
    render(<Page />);
    openWithKeyboard();
    tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  test('Tab from the last control goes round to the first', () => {
    render(<Page />);
    openWithKeyboard();
    screen.getByRole('button', { name: 'Three' }).focus();
    tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  test('Shift+Tab from the first control goes round to the last, past the hidden input', () => {
    render(<Page />);
    openWithKeyboard();
    screen.getByRole('button', { name: 'Close' }).focus();
    tab(true);
    expect(screen.getByRole('button', { name: 'Three' })).toHaveFocus();
  });

  test('a focus that got outside the window is brought back in', () => {
    render(<Page />);
    openWithKeyboard();
    screen.getByRole('button', { name: 'Behind' }).focus();
    tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  test('Tab in the middle is left to the browser', () => {
    render(<Page />);
    openWithKeyboard();
    const two = screen.getByRole('textbox', { name: 'Two' });
    two.focus();
    tab();
    expect(two).toHaveFocus();
  });

  test('closing gives the focus back to the button that opened it', () => {
    render(<Page />);
    openWithKeyboard();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
  });
});

// Two windows, one over the other, as Chunking opens over Settings.
function Stacked() {
  const [outer, setOuter] = useState(false);
  const [inner, setInner] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOuter(true)}>
        Settings
      </button>
      {outer && (
        <Dialog title="Outer" onClose={() => setOuter(false)}>
          <button type="button" onClick={() => setInner(true)}>
            Configure
          </button>
          {inner && (
            <Dialog title="Inner" onClose={() => setInner(false)}>
              <button type="button">Inner one</button>
            </Dialog>
          )}
        </Dialog>
      )}
    </>
  );
}

describe('a window over another', () => {
  test('Tab and Escape are for the top one, and each gives the focus back', () => {
    render(<Stacked />);
    const settings = screen.getByRole('button', { name: 'Settings' });
    settings.focus();
    fireEvent.click(settings);
    const configure = screen.getByRole('button', { name: 'Configure' });
    configure.focus();
    fireEvent.click(configure);
    expect(screen.getByRole('dialog', { name: 'Inner' })).toHaveFocus();

    // From the inner window, Tab goes round the inner one only.
    screen.getByRole('button', { name: 'Inner one' }).focus();
    tab();
    expect(
      screen.getAllByRole('button', { name: 'Close' }).at(-1),
      'the inner Close button',
    ).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Outer' })).toBeInTheDocument();
    expect(configure).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settings).toHaveFocus();
  });
});

// One window that closes as the next opens, as Add Transcript does when
// Blank transcript is pressed and the title window takes its place.
function Replaced() {
  const [step, setStep] = useState<'none' | 'choice' | 'title'>('none');
  return (
    <>
      <button type="button" onClick={() => setStep('choice')}>
        Add transcript
      </button>
      {step === 'choice' && (
        <Dialog title="Add Transcript" onClose={() => setStep('none')}>
          <button type="button" onClick={() => setStep('title')}>
            Blank transcript
          </button>
        </Dialog>
      )}
      {step === 'title' && (
        <NameDialog
          title="New Transcript"
          label="Transcript title"
          confirm="Create"
          onClose={() => setStep('none')}
          onSubmit={() => null}
        />
      )}
    </>
  );
}

describe('a window that takes the place of another', () => {
  test('the new one has the focus, and closing it goes back to the first opener', () => {
    render(<Replaced />);
    const add = screen.getByRole('button', { name: 'Add transcript' });
    add.focus();
    fireEvent.click(add);
    const blank = screen.getByRole('button', { name: 'Blank transcript' });
    blank.focus();
    fireEvent.click(blank);

    expect(screen.getByRole('textbox', { name: 'Transcript title' })).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(add).toHaveFocus();
  });
});
