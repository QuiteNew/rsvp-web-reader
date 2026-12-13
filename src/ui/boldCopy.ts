// Copying out of the bold view, with the bold. While the look is on, a copy
// of a selection in the view puts two things on the clipboard: the plain text,
// for everything that only knows text, and HTML with the bold word starts,
// for Word, an email and the like. Ported from the desktop's copy with bold,
// which does the same on Ctrl+C while the look is on.
//
// As on the desktop, the pieces are read off the page as they are shown, from
// where the bold starts and stops, so no position has to be worked out by
// hand. And as there, if they ever did not add up to exactly the selected
// text, the browser's own copy is left to happen instead.

import { htmlFragment, piecesText, type Piece } from '../core/richCopy';

/**
 * The selected text as pieces, plain or bold, in reading order. The range
 * must lie inside `view`, the element that holds the text and its <b>s.
 */
export function selectedPieces(range: Range, view: Element): Piece[] {
  // A selection that starts and ends in one bold piece copies as a bare text,
  // with no <b> around it, so whether it sat in one is asked first.
  const insideBold = boldAround(range.commonAncestorContainer, view);
  const walker = document.createTreeWalker(range.cloneContents(), NodeFilter.SHOW_TEXT);
  const pieces: Piece[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    if (text === '') continue;
    pieces.push({ text, bold: insideBold || node.parentNode?.nodeName === 'B' });
  }
  return pieces;
}

function boldAround(node: Node, view: Element): boolean {
  for (let at: Node | null = node; at !== null && at !== view; at = at.parentNode) {
    if (at.nodeName === 'B') return true;
  }
  return false;
}

// What the page says after a copy, as the desktop's feedback label does.
export const COPIED_WITH_BOLD = 'Copied with bold';
export const COPIED_PLAIN = 'Copied without bold';
// Said when a click on Copy with bold could put nothing on the clipboard.
export const COPY_FAILED = 'Could not copy';

/**
 * What a copy came to:
 * - bold: the text and its bold are on the clipboard.
 * - plain: the copy touched the view but the browser's own copy goes ahead,
 *   so the words are copied without the bold.
 * - nothing: the copy had nothing to do with the view.
 */
export type CopyOutcome = 'bold' | 'plain' | 'nothing';

export interface BoldPayload {
  readonly plain: string;
  readonly html: string;
}

/**
 * What a selection puts on the clipboard: its plain text and the same text
 * as HTML with the bold. Null when the pieces do not add up to exactly the
 * selected text, as on the desktop, where a plain copy is then safer than a
 * wrong rich one.
 */
export function boldPayload(range: Range, view: Element): BoldPayload | null {
  const pieces = selectedPieces(range, view);
  const plain = range.toString();
  if (piecesText(pieces) !== plain) return null;
  return { plain, html: htmlFragment(pieces) };
}

/**
 * Handles a copy for the bold view. Says what it came to. When the outcome is
 * plain (a selection that reaches outside the view, no clipboard, pieces that
 * do not add up), the browser's own copy goes ahead.
 */
export function copyWithBold(event: ClipboardEvent, view: Element): CopyOutcome {
  const selection = view.ownerDocument.getSelection();
  if (selection === null || selection.isCollapsed) return 'nothing';
  const ranges = Array.from({ length: selection.rangeCount }, (_, at) => selection.getRangeAt(at));
  if (!ranges.some((range) => range.intersectsNode(view))) return 'nothing';
  if (ranges.length !== 1) return 'plain';
  const range = ranges[0]!;
  // A selection that also takes in text outside the view is copied the
  // ordinary way, so that the rest of it is not lost.
  if (!view.contains(range.startContainer) || !view.contains(range.endContainer)) return 'plain';
  const clipboard = event.clipboardData;
  if (clipboard === null) return 'plain';
  const payload = boldPayload(range, view);
  if (payload === null) return 'plain';
  clipboard.setData('text/plain', payload.plain);
  clipboard.setData('text/html', payload.html);
  event.preventDefault();
  return 'bold';
}

/**
 * What copying a selection from a click came to: the bold went along, only
 * the words did, or nothing could be put on the clipboard.
 */
export type RangeCopyOutcome = 'bold' | 'plain' | 'failed';

/**
 * Copies a selection that was kept as a range, for a click on a menu. A click
 * is not a copy event, so this uses the Clipboard API, which takes the HTML
 * and the plain text as one item. It asks for the write first and awaits
 * afterwards, because a browser allows the write only while the click still
 * counts as the person's action. A clipboard that refuses the HTML is given
 * the plain text. One that refuses that too is a failure, said so, and not a
 * copy.
 */
export function copyRange(range: Range, view: Element): Promise<RangeCopyOutcome> {
  const clipboard: Clipboard | undefined = navigator.clipboard;
  if (clipboard === undefined) return Promise.resolve('failed');
  const payload = boldPayload(range, view);
  const plain = payload?.plain ?? range.toString();
  const plainOnly = (): Promise<RangeCopyOutcome> =>
    clipboard.writeText(plain).then(
      () => 'plain',
      () => 'failed',
    );
  if (payload === null || typeof ClipboardItem === 'undefined') return plainOnly();
  const item = new ClipboardItem({
    'text/plain': new Blob([payload.plain], { type: 'text/plain' }),
    'text/html': new Blob([payload.html], { type: 'text/html' }),
  });
  return clipboard.write([item]).then(() => 'bold', plainOnly);
}
