import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import type { ChunkText, PeripheralContext } from '../core/reader';
import { FIT_SIDE_MARGIN_PX, fitRenderSize, requiredWidth } from '../core/fit';
import {
  GUIDE_MARK_HORIZONTAL_THICKNESS_PX,
  GUIDE_MARK_MIN_GAP_PX,
  PERIPHERAL_CONTEXT_TOP_MARGIN_PX,
  guideMarkLength,
  peripheralContextSize,
} from '../core/guideMarks';
import { wordSpacingEm } from '../core/letterSpacing';
import { clampPan, panFromFraction, scrollbarFractions } from '../core/scroll';
import {
  SPEAKER_TAG_CORNER_MARGIN_PX,
  SPEAKER_TAG_MIN_TOP_PX,
  SPEAKER_TAG_SIDE_MARGIN_PX,
  speakerTagRise,
  speakerTagSize,
} from '../core/speakerCueDisplay';
import { HorizontalScrollbar } from './HorizontalScrollbar';
import styles from './WordDisplay.module.css';

export interface GuideMarks {
  // Shown only while words are going by, as on the desktop.
  readonly visible: boolean;
  readonly horizontal: boolean;
  readonly thicknessPx: number;
  readonly lengthPercent: number;
  readonly color: string;
}

// The name of the speaker now reading, for Speaker cues. Above the word it
// is centred on the focus letter and slides with the flash. In the top right
// corner it holds still.
export interface SpeakerTag {
  readonly name: string;
  readonly position: 'above' | 'top_right';
  readonly color: string;
}

interface WordDisplayProps {
  // The text to show, split around its focus letter. null shows nothing.
  readonly chunk: ChunkText | null;
  // The Word size chosen for the transcript. The word is drawn smaller when
  // the widest chunk would not fit the row, never larger.
  readonly fontSize: number;
  // The longest chunks of the transcript, measured here to find the widest.
  // Pass the same list while the chunks are the same: it is measured again
  // whenever the list is a new one.
  readonly fitTexts: readonly ChunkText[];
  // The focus letter only, moved up (positive) or down (negative), in px.
  readonly offsetPx: number;
  readonly marks: GuideMarks;
  // The surrounding-words line and its dimmed colour. null shows none.
  readonly context: PeripheralContext | null;
  readonly contextColor: string;
  // How far the flash is slid sideways, in px, when even the smallest size
  // still leaves it wider than the row. Kept by the page, so the C key and a
  // new session can set it back to 0.
  readonly pan: number;
  readonly onPanChange: (pan: number) => void;
  // The room between letters, as a part of the word size (em), from the
  // letter spacing level. 0 is Off. The surrounding words are not spaced.
  readonly letterGap?: number;
  // The speaker name tag. null or left out shows none.
  readonly speakerTag?: SpeakerTag | null;
}

// The tag's line is this many times its font size, as for the word.
const TAG_LINE_HEIGHT = 1.2;

// The scrollbar along the bottom of the reading area and the centre button
// above it: 12 px of track, 6 px, and the 20 px button
// (HorizontalScrollbar.module.css and .centre in WordDisplay.module.css).
const SCROLL_AREA_PX = 38;

// How far one step of the scrollbar slides the flash (an arrow key or a
// wheel notch), as on the desktop. A click on the track moves a whole row.
const SCROLL_UNIT_PX = 24;

// The widest chunk's reach to the left and to the right of the focus
// letter's middle, for each px of font size.
interface Reaches {
  readonly left: number;
  readonly right: number;
}

// The flashing word. The focus letter sits in the middle column of a grid
// whose two outer columns are always the same width, so the letter stays
// on one spot however long the word is. The eye never has to move.
//
// The guide marks are two short bars above and below that letter, and
// optionally two long ticks across the outer ends of the bars. They keep a
// fixed gap from the letter's edge, and follow it when it is moved up or
// down. They are drawn here and not on the desktop's canvas, so they are
// plain elements that the style sheet places.
//
// Letter spacing goes on the text before and after the focus letter, never
// on the focus letter itself, which keeps the focus column exactly as wide as
// the letter, so the letter stays on its spot. Where the desktop adds a gap
// next to the focus letter, the page adds it as padding (see the gapStart
// and gapEnd classes), and word-spacing keeps the gap between the words of a
// chunk at the desktop's width (wordSpacingEm in core/letterSpacing.ts).
//
// This is not a live region on purpose. A screen reader must not be made
// to read words out one by one at reading speed.
export function WordDisplay({
  chunk,
  fontSize: chosenSize,
  fitTexts,
  offsetPx,
  marks,
  context,
  contextColor,
  pan,
  onPanChange,
  letterGap = 0,
  speakerTag = null,
}: WordDisplayProps) {
  const display = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);
  // How far the widest chunk reaches each side, for each px of font size,
  // and the width of the row. Both are measured on the page, so they start
  // unknown.
  const [reaches, setReaches] = useState<Reaches | null>(null);
  const [rowWidth, setRowWidth] = useState(0);
  // Counts up when the page's fonts have loaded, to measure again: the first
  // measure may have been taken in the stand-in font.
  const [fontsLoaded, setFontsLoaded] = useState(0);
  // The width of the word font's own space, in em. Needed for the gap
  // between the words of a chunk once letters are spaced.
  const [spaceEm, setSpaceEm] = useState(0);
  const wordGap = wordSpacingEm(letterGap, spaceEm);

  // Find the widest of the candidate chunks, in real pixels, at the chosen
  // size. The ruler is an unseen span with the word's own font. It measures
  // the text spaced as it is drawn, so the fit is right for what is seen.
  useLayoutEffect(() => {
    const span = ruler.current;
    if (span === null) return;
    const width = (text: string): number => {
      span.textContent = text;
      return span.getBoundingClientRect().width;
    };
    // The plain space first, with no spacing.
    span.style.letterSpacing = '0';
    span.style.wordSpacing = '0';
    const space = chosenSize > 0 ? width(' ') / chosenSize : 0;
    setSpaceEm(space);
    const gapPx = letterGap * chosenSize;
    span.style.letterSpacing = `${gapPx}px`;
    span.style.wordSpacing = `${wordSpacingEm(letterGap, space) * chosenSize}px`;
    // Spaced text as drawn: the before text ends with a letter gap of its own
    // (letter-spacing puts one after its last character), plus the padding of
    // gapEnd after a space. The after text gets a gap in front (gapStart) and
    // one after its last character, which takes no room on screen, so the two
    // cancel. The focus letter is never spaced.
    const spaced = (text: string, extra: number): number => (text === '' ? 0 : width(text) + extra);
    let widest = 0;
    let found: Reaches | null = null;
    for (const text of fitTexts) {
      const before = spaced(text.before, text.before.endsWith(' ') ? gapPx : 0);
      const after = spaced(text.after, 0);
      span.style.letterSpacing = '0';
      const focus = width(text.focus);
      span.style.letterSpacing = `${gapPx}px`;
      const required = requiredWidth(before, focus, after);
      if (required > widest) {
        widest = required;
        found = { left: before + focus / 2, right: after + focus / 2 };
      }
    }
    span.textContent = '';
    setReaches(
      found !== null && chosenSize > 0
        ? { left: found.left / chosenSize, right: found.right / chosenSize }
        : null,
    );
  }, [fitTexts, chosenSize, fontsLoaded, letterGap]);

  // Follow the width of the row, and notice when the fonts arrive.
  useEffect(() => {
    const element = display.current;
    if (element === null) return undefined;
    setRowWidth(element.clientWidth);
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            setRowWidth(element.clientWidth);
          });
    observer?.observe(element);
    let live = true;
    const measureAgain = () => {
      if (live) setFontsLoaded((count) => count + 1);
    };
    void document.fonts?.ready.then(measureAgain);
    // A font that was not needed before, OpenDyslexic once it is switched
    // on, is fetched when the text first uses it, and measured again then.
    document.fonts?.addEventListener('loadingdone', measureAgain);
    // The width of the text depends on the font set (see useFontSet), so a
    // new set is measured again. A set loaded before sends no loading event,
    // which is why the change itself is watched too. WebKit also sends no
    // loadingdone for the first switch-on, so the new font is asked for by
    // name and measured again when it has arrived.
    const fontSetWatch = new MutationObserver(() => {
      measureAgain();
      const style = getComputedStyle(element);
      void document.fonts
        ?.load(`${style.fontWeight} 16px ${style.fontFamily}`)
        .then(measureAgain, measureAgain);
    });
    fontSetWatch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-font'],
    });
    return () => {
      live = false;
      observer?.disconnect();
      fontSetWatch.disconnect();
      document.fonts?.removeEventListener('loadingdone', measureAgain);
    };
  }, []);

  // Everything below is drawn at the fitted size: the word, and the guide
  // marks and the surrounding words, which are sized from it.
  const requiredPerSize = reaches === null ? null : 2 * Math.max(reaches.left, reaches.right);
  const fontSize = fitRenderSize(chosenSize, requiredPerSize, rowWidth);

  // What still spills past each side at that size, as the desktop's
  // _pan_overflows() works it out. Both are 0 when the widest chunk fits,
  // and then there is no scrollbar.
  const usable = rowWidth - 2 * FIT_SIDE_MARGIN_PX;
  const half = usable / 2;
  const overflowLeft =
    usable > 1 && reaches !== null ? Math.max(0, reaches.left * fontSize - half) : 0;
  const overflowRight =
    usable > 1 && reaches !== null ? Math.max(0, reaches.right * fontSize - half) : 0;
  const scrolls = overflowLeft + overflowRight > 0;
  const shownPan = scrolls ? clampPan(pan, overflowLeft, overflowRight) : 0;
  // When nothing spills any more, the pan goes back to the centre, so it does
  // not come back by itself later.
  useEffect(() => {
    if (!scrolls && pan !== 0) onPanChange(0);
  }, [scrolls, pan, onPanChange]);
  const [first, last] = scrollbarFractions(usable, overflowLeft, overflowRight, shownPan);

  const hasFocus = (chunk?.focus ?? '') !== '';
  // The room the display needs above and below its own line: the guide
  // marks with their ticks, the speaker tag, the surrounding words and the
  // scrollbar are drawn there, outside the line. The reading area usually
  // has plenty. On a narrow screen it is only as tall as what is in it, so
  // the display takes this room as margins there (WordDisplay.module.css)
  // and nothing is drawn over the word. Worked out whether or not each part
  // is showing, so the page does not jump when the marks come and go.
  const markLength = guideMarkLength(fontSize, marks.lengthPercent);
  const markReach = GUIDE_MARK_MIN_GAP_PX + Math.abs(offsetPx) + markLength;
  const below =
    markReach +
    PERIPHERAL_CONTEXT_TOP_MARGIN_PX +
    TAG_LINE_HEIGHT * peripheralContextSize(fontSize) +
    SCROLL_AREA_PX;
  let above = markReach + GUIDE_MARK_HORIZONTAL_THICKNESS_PX;
  if (speakerTag != null) {
    const tagLine = TAG_LINE_HEIGHT * speakerTagSize(fontSize);
    const halfLine = 0.6 * fontSize;
    const tagNeeds =
      speakerTag.position === 'top_right'
        ? above + SPEAKER_TAG_CORNER_MARGIN_PX + tagLine
        : speakerTagRise(hasFocus ? halfLine : 0, offsetPx, markLength) + tagLine - halfLine;
    above = Math.max(above, tagNeeds);
  }
  const room = Math.ceil(Math.max(above, below));
  const style = {
    '--size': `${fontSize}px`,
    '--offset': `${offsetPx}px`,
    // Half the word's line, in px. Not 0.6em: the surrounding words use it
    // too, and there em is their own, smaller size, which drew the line
    // over the lower marks instead of 8 px under them.
    '--half': hasFocus ? `${0.6 * fontSize}px` : '0px',
    '--mark-thickness': `${marks.thicknessPx}px`,
    '--mark-length': `${markLength}px`,
    '--mark-color': marks.color,
    '--context-size': `${peripheralContextSize(fontSize)}px`,
    '--context-color': contextColor,
    '--pan': `${shownPan}px`,
    '--letter-gap': `${letterGap}em`,
    '--word-gap': `${wordGap}em`,
    '--room': `${room}px`,
  } as CSSProperties;
  // The tag above the word sits over the highest point a guide mark can
  // reach, worked out in px from the fitted size, so that CSS can keep it
  // inside the reading area as the desktop does. A name too wide for the room
  // between the side margins is cut with an ellipsis (the .speakerTag rule). The reading area centres
  // this display, so its middle is the middle of the focus letter.
  let tagStyle: CSSProperties | undefined;
  if (speakerTag !== null) {
    const tagSize = speakerTagSize(fontSize);
    const rise = speakerTagRise(hasFocus ? 0.6 * fontSize : 0, offsetPx, markLength);
    const tagTop = rise + TAG_LINE_HEIGHT * tagSize;
    tagStyle =
      speakerTag.position === 'top_right'
        ? {
            fontSize: `${tagSize}px`,
            color: speakerTag.color,
            top: `${SPEAKER_TAG_CORNER_MARGIN_PX}px`,
            right: `${SPEAKER_TAG_CORNER_MARGIN_PX}px`,
            maxWidth: `calc(100% - ${2 * SPEAKER_TAG_SIDE_MARGIN_PX}px)`,
          }
        : {
            fontSize: `${tagSize}px`,
            color: speakerTag.color,
            left: `${SPEAKER_TAG_SIDE_MARGIN_PX}px`,
            right: `${SPEAKER_TAG_SIDE_MARGIN_PX}px`,
            textAlign: 'center',
            top: `max(${SPEAKER_TAG_MIN_TOP_PX}px, 50% - ${tagTop}px)`,
            transform: `translateX(${shownPan}px)`,
          };
  }
  const before = chunk?.before ?? '';
  const after = chunk?.after ?? '';
  return (
    <>
      <div className={styles.display} style={style} ref={display}>
        <span
          ref={ruler}
          className={styles.ruler}
          style={{ fontSize: `${chosenSize}px` }}
          aria-hidden="true"
        />
        <div className={styles.row} data-testid="word">
          <span className={`${styles.before} ${before.endsWith(' ') ? styles.gapEnd : ''}`}>
            {before}
          </span>
          <span className={styles.focus}>{chunk?.focus ?? ''}</span>
          <span className={`${styles.after} ${after !== '' ? styles.gapStart : ''}`}>{after}</span>
        </div>
        {context?.current != null && (
          <div className={styles.context} data-testid="context" aria-hidden="true">
            <span className={styles.contextBefore}>{context.before.join(' ')}</span>
            <span>{context.current}</span>
            <span className={styles.contextAfter}>{context.after.join(' ')}</span>
          </div>
        )}
        {/* The marks show the fixed centre point, so they are hidden while the
          flash is slid away from it, as on the desktop. */}
        {marks.visible && shownPan === 0 && (
          <div className={styles.marks} data-testid="guide-marks" aria-hidden="true">
            <span className={`${styles.mark} ${styles.above}`} />
            <span className={`${styles.mark} ${styles.below}`} />
            {marks.horizontal && (
              <>
                <span className={`${styles.tick} ${styles.tickAbove}`} />
                <span className={`${styles.tick} ${styles.tickBelow}`} />
              </>
            )}
          </div>
        )}
      </div>
      {speakerTag !== null && (
        <div
          className={styles.speakerTag}
          style={tagStyle}
          data-testid="speaker-tag"
          data-position={speakerTag.position}
          aria-hidden="true"
        >
          {speakerTag.name}
        </div>
      )}
      {scrolls && (
        <div className={styles.scrollArea}>
          <button
            type="button"
            className={styles.centre}
            aria-label="Centre the flash"
            title="Centre the flash (C)"
            onClick={() => {
              onPanChange(0);
            }}
          >
            <CrosshairIcon />
          </button>
          <HorizontalScrollbar
            label="Slide the flash sideways"
            first={first}
            last={last}
            onMoveTo={(fraction) => {
              onPanChange(panFromFraction(fraction, usable, overflowLeft, overflowRight));
            }}
            onScroll={(amount, what) => {
              const step = what === 'pages' ? usable : SCROLL_UNIT_PX;
              onPanChange(clampPan(shownPan - amount * step, overflowLeft, overflowRight));
            }}
          />
        </div>
      )}
    </>
  );
}

// The centre button's crosshair: a ring with a dot and four short arms.
function CrosshairIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <circle cx="6" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="6" cy="6" r="1" fill="currentColor" />
      <path d="M6 0v2.5M6 9.5V12M0 6h2.5M9.5 6H12" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
