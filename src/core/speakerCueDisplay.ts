// The numbers and rules behind the speaker name tag and the flash when a new
// speaker starts, taken from the desktop's gui/components/reader_display.py.
// That file draws with tkinter and cannot be run here, so these were copied
// from the code and checked by hand, not by a fixture, as in guideMarks.ts.
// The drawing itself is in src/ui/WordDisplay.tsx. FlashGap is the web app's
// own, and not on the desktop.
import { blendColors } from './colors';
import { GUIDE_MARK_MIN_GAP_PX, PERIPHERAL_CONTEXT_DIM } from './guideMarks';
import { pyRound } from './pythonText';
import { UNNAMED_SPEAKER } from './speakers';

/** The tag's text is this share of the word's font size. */
export const SPEAKER_TAG_SIZE_RATIO = 0.5;

/** Room between the bottom of the tag and the highest point a guide mark reaches, px. */
export const SPEAKER_TAG_BOTTOM_MARGIN_PX = 8;

/** The least room the tag keeps from the top of the reading area, px. */
export const SPEAKER_TAG_MIN_TOP_PX = 4;

/** How far the tag sits in from the top and right edges in the corner, px. */
export const SPEAKER_TAG_CORNER_MARGIN_PX = 12;

/**
 * How far the tag keeps from the left and right edges of the reading area, px.
 * A name too long to fit between the two margins is cut with an ellipsis. This
 * came with desktop 4.4.0 (SPEAKER_TAG_SIDE_MARGIN_PX in reader_display.py).
 * The desktop cuts the name in code. The page does it with CSS, in the tag's
 * box, which is the area's width less this margin on each side.
 */
export const SPEAKER_TAG_SIDE_MARGIN_PX = 12;

/** How long a new speaker's flash lasts, about a third of a second. */
export const SPEAKER_FLASH_MS = 330;

/** How far the background moves toward the highlight colour during the flash: 0 none, 1 all the way. */
export const SPEAKER_FLASH_WARMTH = 0.18;

/**
 * The least time from the start of one flash to the start of the next, ms.
 * Not on the desktop, which flashes at every new speaker. There, short turns
 * at 1,000 words a minute gave three flashes in one second in the Light
 * colours, measured in the browser: the most the accessibility guidelines
 * allow for a flash that size (WCAG 2.3.1, three flashes or below
 * threshold). The web app flashes at most once a second instead, the
 * owner's choice in phase 7. The name tag and the chime still follow every
 * new speaker.
 */
export const MIN_FLASH_GAP_MS = 1000;

/**
 * Says whether a flash may start now: not if one started less than
 * MIN_FLASH_GAP_MS ago. Only a flash that is let through counts as the last
 * one. A clock that went back lets it through, as ChimeGap does.
 */
export class FlashGap {
  private lastMs: number | null = null;

  allow(nowMs: number): boolean {
    if (this.lastMs !== null) {
      const since = nowMs - this.lastMs;
      if (since >= 0 && since < MIN_FLASH_GAP_MS) return false;
    }
    this.lastMs = nowMs;
    return true;
  }
}

/** The tag's font size, never under 8 px, as for the surrounding words. */
export function speakerTagSize(fontSize: number): number {
  return Math.max(8, pyRound(fontSize * SPEAKER_TAG_SIZE_RATIO));
}

/**
 * The name to show in the tag, or null for no tag: when the tag is switched
 * off, before the first speaker or once reading is finished (no current
 * speaker), and for a ">>" change, which has no name to show.
 */
export function speakerTagName(speaker: string | null, enabled: boolean): string | null {
  if (!enabled || speaker === null || speaker === UNNAMED_SPEAKER) return null;
  return speaker;
}

/**
 * How far above the middle of the focus letter the bottom of the tag sits,
 * in px, when it is above the word: past the letter's top half, the gap and
 * the length of a guide mark (whether or not the marks are showing, so the
 * tag never jumps), then the margin. The focus letter's own offset moves it
 * too, as it moves the marks.
 */
export function speakerTagRise(halfPx: number, offsetPx: number, markLengthPx: number): number {
  return halfPx + GUIDE_MARK_MIN_GAP_PX + offsetPx + markLengthPx + SPEAKER_TAG_BOTTOM_MARGIN_PX;
}

/**
 * The tag's colour: the font colour dimmed toward the background like the
 * surrounding words, or the highlight colour while a new speaker flashes. A
 * colour that cannot be blended (a saved file edited by hand) gives the
 * plain font colour, as the surrounding words do.
 */
export function speakerTagColor(
  font: string,
  background: string,
  highlight: string,
  flashing: boolean,
): string {
  if (flashing) return highlight;
  try {
    return blendColors(font, background, PERIPHERAL_CONTEXT_DIM);
  } catch {
    return font;
  }
}

/**
 * The reading background during a flash, moved a little toward the
 * highlight colour. A colour that cannot be blended gives the background
 * unchanged, so a flash never shows a wrong colour.
 */
export function flashBackground(background: string, highlight: string): string {
  try {
    return blendColors(background, highlight, SPEAKER_FLASH_WARMTH);
  } catch {
    return background;
  }
}
