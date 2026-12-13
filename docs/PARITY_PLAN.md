# Plan after 1.6.0: catching up with the desktop app

This is the working plan for what comes after the brief. The brief ended with
phase 7 and `v1.6.0`. The desktop app kept growing, and a few of its features
were left out of the web version on purpose. This file lists what is the same,
what is missing, and the order to build the rest in. It is updated at the end of
every step, and the log at the bottom says what changed and when.

Last updated: 2026-12-13, after phase 9, step 7 (the release notes).

Nothing here starts until the owner says so. As in the brief, one phase at a
time, and the owner confirms each one before the next starts.

## 1. Where we stand

Compared against the desktop at `197e18d` (version 4.4.0, 2026-12-08). The web
version was ported from `eccfc89` (version 4.1.1), and its icons come from
`33269d5` (version 4.2.0). Since 2026-12-08 (phase 8, step 1) all the golden
fixtures are made from `197e18d`.

- **The reading logic is the same.** The desktop has 33 modules in `core/`.
  29 are ported or have a web replacement, checked against fixtures and tests
  taken from the desktop's own code. The other 4 only make sense for a
  Tk window: `self_check`, `text_fit`, `wheel_scroll` and `window_placement`.
- **The saved data is the same.** All 47 settings, the transcript fields and the
  export file have the same names and defaults. Only the data folder path is
  left out, because a browser has no folder to choose.
- **The screens are mostly the same.** Of the 52 things compared in section 3,
  38 are done and behave as the desktop does, 7 are done with a
  difference that was chosen and is written down, 4 are missing, and 3 belong
  to a desktop window or a folder and are not for the web.
- **The site is not behind on logic since our pin.** In the 49 desktop commits
  since `eccfc89`, `core/` changed in two files: `app_info.py` (the version) and
  the new `wheel_scroll.py` (mouse wheel over a list in Tk, not for the web).
  Making the fixtures again found two small differences outside `core/`, three
  Settings notes and three unused colour names, and both were fixed.
  The rest is window layout for Tk, the Microsoft Store package, and a privacy
  policy page. Section 2 has the few that matter for the web.
- **The web version has things the desktop does not:** offline use and install as
  an app, phones, a note about flashing, a help page, an accessibility pass, a
  Licences window, a Content-Security-Policy, and a copy of the library that
  survives closing the page during a save. See section 5.

## 2. What the desktop changed since our pin

49 commits between `eccfc89` (4.1.1) and `197e18d` (4.4.0). Read from the
desktop repository, read-only.

| Desktop change                                                               | Matters for the web?                                                                         |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 4.2.0: Microsoft Store package, icons at Store sizes                         | No. The web icons were drawn from `33269d5` already                                          |
| A privacy policy page, linked from the README and the About dialog           | Partly. The web Help page has a privacy part. There is no page of its own to link to         |
| Third-party licence texts inside every build                                 | Done. The Licences window on the Data tab                                                    |
| 4.3.0: one-window labels and switches, smoother Settings scrolling           | No. Tk only                                                                                  |
| 4.4.0: dialogs sized to their content, long names cut with an ellipsis       | Done in phase 8. The speaker tag (R13) and bookmark names (C6). Space names were cut already |
| The speaker name tag kept inside the reading area                            | Done in phase 8, step 2, see R13                                                             |
| Context words kept clear of the guide marks on scaled displays               | Done. 1.6.0 fixed the same thing in pixels. Phase 8, step 4 added the test                   |
| Three Settings notes reworded (the Word size note, a full stop, a capital S) | Done in phase 8, step 1. The web follows the desktop's new words                             |
| Three unused colour names removed from the palettes                          | Done in phase 8, step 1                                                                      |
| Chunking and Speaker cues windows close on Apply                             | Done. The web closes both                                                                    |
| Test fixes for Windows handles, fonts and test order                         | No. Desktop test suite only                                                                  |

## 3. Feature comparison

How to read the State column:

- **Done**: the web has it and behaves as the desktop does, or better.
- **Differs**: the web has it, with a difference that was chosen and is written
  down.
- **Check**: probably there, but nobody has proved it against the desktop yet.
- **Missing**: the web does not have it.
- **Not for the web**: it belongs to a desktop window or a folder on disk.

### Reading

| #   | Feature                                                                              | State   | Note                                                                                       |
| --- | ------------------------------------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------ |
| R1  | Words flashed one at a time, the highlighted letter fixed on one spot                | Done    | Checked against the desktop's fixtures                                                     |
| R2  | Speed from 100 to 1000 WPM, Up and Down keys                                         | Done    |                                                                                            |
| R3  | Pauses at punctuation, slowing down for long words, ease in, rewind on resume        | Done    |                                                                                            |
| R4  | Guide marks: length, thickness, colour, horizontal lines, vertical offset            | Done    |                                                                                            |
| R5  | The line of surrounding words                                                        | Done    |                                                                                            |
| R6  | Chunking, fixed and adaptive, the quick Group control and the Configure window       | Done    |                                                                                            |
| R7  | Auto-fit, the scrollbar for wide flashes, the centre button and the C key            | Done    |                                                                                            |
| R8  | Letter spacing, four levels                                                          | Done    |                                                                                            |
| R9  | OpenDyslexic font for the whole page                                                 | Done    | Applies when Apply is pressed. The desktop needs a restart                                 |
| R10 | Speaker cues: the name tag and the flash                                             | Done    | The flash is left out when the browser asks for less motion                                |
| R11 | Speaker cues: the chimes                                                             | Done    | Plays in any browser with Web Audio. The desktop plays them on Windows only                |
| R12 | Speaker cues: the window with each transcript's speakers (rename, switch off, merge) | Differs | Apply closes the window, the owner's call. The desktop keeps it open                       |
| R13 | A long speaker name cut with an ellipsis so it stays inside the reading area         | Done    | Phase 8, step 2. The tag keeps 12 px from both sides and a long name ends with an ellipsis |

### Reader controls

| #   | Feature                                                                      | State   | Note                                                               |
| --- | ---------------------------------------------------------------------------- | ------- | ------------------------------------------------------------------ |
| C1  | Play, pause, restart, stop                                                   | Done    |                                                                    |
| C2  | Skip back and forward, with the buttons and the arrow keys, pause after skip | Done    |                                                                    |
| C3  | Progress slider, word X of Y, time left, percent read                        | Done    |                                                                    |
| C4  | Pause after using the slider                                                 | Done    |                                                                    |
| C5  | Bookmarks: B key, ticks under the slider, the list, jump, rename, delete     | Differs | Rename is a pencil button. The desktop uses a double click         |
| C6  | A long bookmark name cut with an ellipsis, the position kept whole after it  | Done    | Phase 8, step 3. With little room the position goes under the name |
| C7  | Word size buttons and the size of the step                                   | Done    |                                                                    |
| C8  | Keyboard shortcuts: Space, arrows, Up and Down, R, B, C, Esc                 | Done    | The F key is C9                                                    |
| C9  | Focus mode: hide the sidebar and the page, leave only the words (F key)      | Missing | Main window only on the desktop                                    |
| C10 | The detached window: a transcript in its own window, reading on its own      | Missing | "Not now" in the decisions table                                   |
| C11 | Read just a selection: right-click, Play or Detach                           | Missing | A phone has no right-click, so it needs another way in             |

### Transcripts and Spaces

| #   | Feature                                                                     | State   | Note                                                                                                             |
| --- | --------------------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| T1  | Create a blank transcript                                                   | Differs | The new transcript opens as text to edit. On the desktop it only appears in the list, in its Space.              |
| T2  | Add from a file: text, subtitles, Markdown, web pages, Word, PDF            | Done    | Read in the browser, nothing uploaded                                                                            |
| T3  | The messages for files that cannot be read, the warning for very large ones | Done    |                                                                                                                  |
| T4  | Edit the text, Start reading, carry on from where reading stopped           | Done    |                                                                                                                  |
| T5  | Normalize with its undo, and the split-long-paragraphs setting              | Done    |                                                                                                                  |
| T6  | Bold word starts in the text box, and Ctrl+C that carries the bold          | Done    | The text box is read only while it is on. No limit on long lines                                                 |
| T7  | Right-click on a selection: Copy with bold                                  | Missing | Small. The keyboard copy already carries the bold                                                                |
| T8  | Delete a transcript, after a confirmation                                   | Done    |                                                                                                                  |
| T9  | Rename a transcript                                                         | Done    | A pencil button beside the title as well as the double click, which a phone does not have                        |
| T10 | Move a transcript to another Space                                          | Differs | A button on the row, and a right click that opens the window at once (the desktop has a one item menu first)     |
| T11 | Search transcripts by title                                                 | Done    |                                                                                                                  |
| T12 | Sort: six orders, remembered                                                | Done    | A button beside the search box opens a menu of the six orders. One order for all Spaces, saved                   |
| T13 | The open transcript marked in the list                                      | Done    |                                                                                                                  |
| T14 | Reopen the last transcript at launch, paused on the same word               | Done    |                                                                                                                  |
| T15 | Spaces: create, switch, rename, delete                                      | Differs | The X of a Space that cannot be deleted is greyed out, its reason is in the hover text, not in a message window. |
| T16 | A transcript's own font, highlight and background colours                   | Done    |                                                                                                                  |
| T17 | Position, drafts and pauses saved automatically                             | Done    |                                                                                                                  |

### Settings and data

| #   | Feature                                                                          | State           | Note                                                                                                                                          |
| --- | -------------------------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | The Defaults tab, every control                                                  | Done            |                                                                                                                                               |
| S2  | Search in settings, Reset to Original Defaults                                   | Done            |                                                                                                                                               |
| S3  | Appearance: theme, font, letter spacing                                          | Done            |                                                                                                                                               |
| S4  | Reading profiles: save, apply, update, rename, delete                            | Done            |                                                                                                                                               |
| S5  | Export and import, Replace and Add, in the desktop's file format                 | Done            | Reading a desktop export is tested against the desktop's code. Opening a web export in the real desktop app has not been tried                |
| S6  | An unreadable save is kept aside before anything is saved over it                | Done            |                                                                                                                                               |
| S7  | The Stats tab: times read, words read, time spent, for each transcript           | Differs         | The last tab of Settings, read only. Its note also says the totals can move when the page is hidden or closed, since the web reports then too |
| S8  | The Layout tab: window size, sidebar width, bottom band height, free-form resize | Not for the web | Window size is the browser's. Sidebar width and band height could be a drag handle, see question 3                                            |
| S9  | Choosing the data folder                                                         | Not for the web | A browser keeps its own storage. Export and import cover moving data                                                                          |
| S10 | The window's size and place remembered                                           | Not for the web |                                                                                                                                               |
| S11 | The About dialog: icon, name, version, licence, project link, privacy link       | Differs         | The version and the Licences are on the Data tab. Privacy is a part of the Help page. There is no dialog                                      |

## 4. Before announcing the site

The site is already public: `v1.0.0` was tagged on 2026-11-18 and the page has
been reachable since. What is undecided is announcing it, so
this list is about that, and it is the owner's call which items are needed. None
of it needs new code.

Things nobody has checked yet, from STATUS.md and the progress notes:

1. **A real iPhone.** Safari's sound, its silent switch, the separate data of an
   installed app, and the icon on the home screen. Only emulated phones and an
   Android phone have been tried.
2. **A real screen reader.** NVDA, JAWS, VoiceOver or TalkBack. The automated
   check (axe) passes on every screen, but it cannot judge whether the page makes
   sense when read out.
3. **Export and import with the real desktop app, in both directions, by hand.**
   The site promises the same file format. Reading a desktop export is tested
   against the desktop's code, but a web export has never been opened in the
   desktop app, and this is the one claim a user can test in a minute.
4. **The French patent note for bold word starts** (FR1755215). The desktop's
   design note says its status was never checked, and it has not been checked
   here either. The owner should read it before a public announcement. This is
   not legal advice and the assistant cannot give any.
5. **The chime in real Safari.** The tests cover the samples and the silence
   without Web Audio, not the sound.
6. **Install and the offline reload in Chrome on a computer, by hand.** The
   browser tests cover the offline part.
7. **The eye and ear checks next to the desktop app:** the chimes, the speaker
   tag, the Profiles tab, and the font.
8. **On GitHub:** close Dependabot's pull request #1, switch on Dependabot alerts,
   and keep an eye on the CI e2e job's time. Its limit was raised from 15 to 25 minutes
   on 2026-12-13, because the browser tests alone took about 12 minutes.

Smaller things the desktop's 4.4.0 work showed:

- A privacy page of its own, so there is something to link to. Not needed to
  announce, since Help covers it.

## 5. What the web version has that the desktop does not

Not counted in section 3.

- Offline use after the first visit, and installing as an app with its own window
  and icon.
- A page that fits a phone, with everything working by touch.
- A note about flashing and seizures before reading starts, with Do not show
  again.
- A Help page with the usage guide and the questions, offline too.
- An accessibility pass: windows keep the focus inside and give it back, button
  colours with enough contrast, a note for screen readers, axe on every screen.
- A Licences window with every licence in full.
- A Content-Security-Policy in every page.
- A copy of the library kept in local storage, so closing the page during a save
  loses nothing.
- Chimes in every browser, not only on Windows.

## 6. The plan

Four phases, in this order. Each ends with a release, and the owner confirms
each one before the next starts. The order is by size and risk: first what costs
little and needs no decisions, then the features whose data already exists, then
the reading windows, which are the biggest.

### Phase 8: catch up with 4.4.0, small fixes (release 1.6.1)

Nothing new for the user. It proves the port still matches the desktop and fixes
what the 4.4.0 work showed.

1. **Re-pin to `197e18d`. Done on 2026-12-08.** Made the golden fixtures again
   from the desktop's current code, with Python 3.13, twice, and compared them
   with the ones in the repository. 28 of 30 files differed only in the commit and
   version they record. Two had real differences, three Settings notes and three
   unused colour names, both ported. Details in
   [handoff/phase-8-progress.md](handoff/phase-8-progress.md).
2. **R13, the speaker tag. Done on 2026-12-08.** The tag did run past the reading
   area: 50 of 108 combinations of name, font, window width and Word size. It now
   keeps 12 pixels from both sides and a long name ends with an ellipsis. Details
   in [handoff/phase-8-progress.md](handoff/phase-8-progress.md).
3. **C6, bookmark names and Space names. Done on 2026-12-08.** Space names were
   already cut with an ellipsis, in the list and under the transcripts. A long
   bookmark name was not safe on a narrow screen: the position was clipped and
   the name left with no room. With little room, the position now goes under the
   name.
   Details in [handoff/phase-8-progress.md](handoff/phase-8-progress.md).
4. **The surrounding words when the mark length changes. Done on 2026-12-08.**
   They already move with the marks while paused, at 100%, 150% and 200% display
   scale. Three tests hold it. Nothing in the app changed.
5. **The sideways scroll, the help page and the notes, then release 1.6.1. Done on
   2026-12-09.** In a window 721 to 726 px wide the reading page scrolled sideways
   by up to 6 px, because the toolbar row needed 727 px. The position slider may
   now shrink to 6rem, and two tests go through every width from 721 to 800 px. The
   help page needed nothing more. The version is 1.6.1 in the three places, bumped
   last. Details in [handoff/phase-8-progress.md](handoff/phase-8-progress.md).

What I need from the owner: the Firefox and WebKit runs of the browser tests, and
the tag, as in RELEASING.md.

### Phase 9: the library features whose data already exists (release 1.7.0)

Read on 2026-12-09 against the desktop code at `197e18d`. The desktop project
has no design notes for these features: they are small, and the owner pointed to
the user guide (`docs/usage.md`, "Finding transcripts", "Renaming, moving, and
deleting" and "Stats") and to the code (`core/transcript_sort.py`,
`core/transcript_store.py`, `core/models.py`,
`gui/components/transcript_list_body.py`, `gui/components/move_transcript_dialog.py`,
`gui/components/settings_window.py` and the tests for them). The exact rules are
read from the code, not guessed.

The first plan said the reader already records the stats. That was wrong: the
engine reports a session (`onSessionStats`) and the store has `addSessionStats`,
but nothing connected the two, so the web has never recorded a read. That is the
new first step.

1. **Record the session stats.** The desktop reports a session when it ends: Stop,
   opening another transcript (which includes adding one), deleting the open one,
   and closing the app. Pausing reports nothing. A read counts from 3 active
   seconds, and the words and seconds are added whatever the length.
   - Part 1, **done on 2026-12-09**: Stop, opening or adding a transcript, and
     the transcript that came back after a reload.
   - Part 2, **done on 2026-12-09**: the page closing. A browser tab is closed or
     put away with no warning, so the running session is reported when the page
     is hidden and when it goes away. A session reported in parts counts as one
     read.
2. **T12, sort.** **Done on 2026-12-10.** The six orders and the saved choice were
   already there. This was only a button and a menu. Ties keep their order, also in
   the reverse orders. The menu needed its own keyboard rule, so the reading keys
   stay out of it. See handoff/phase-9-progress.md.
3. **T9, rename a transcript.** **Done on 2026-12-10.** A pencil button and the
   desktop's double click, in a box that has the title's size. See
   handoff/phase-9-progress.md. The original plan: the desktop does it with a double click on the
   title. On a phone there is no double click, so the web can use a pencil button
   like the bookmarks. `setTitle` is already in `src/core/library.ts`.
4. **T10, move a transcript to another Space.** **Done on 2026-12-10.** A button
   on the row, and a right click or the menu key, open a Move window with the other
   Spaces, or the "No other spaces" message. A moved transcript that is open stays
   open. See handoff/phase-9-progress.md. The original plan: the desktop does it from a right
   click on the row, "Move to Space...", and tells you to create another Space
   first when you only have one. `setSpace` is already in `src/core/library.ts`.
   A long Space name in the list ends with an ellipsis, as on the desktop.
5. **S7, the Stats tab.** **Done on 2026-12-11.** One card per transcript across
   all Spaces, by time spent and then title, with a note on when the numbers
   update. The text and the order are checked against the desktop's own
   `_build_stats_tab`, run with stand-in widgets. The note also says the totals
   can move when the page is hidden or closed. See handoff/phase-9-progress.md.
   The original plan: one card per transcript across all Spaces, by time spent
   and then title, with the note that the numbers update when a session ends and
   not while paused.
6. **T1 and T15, the two small differences.** Ask for the Space when a transcript
   is added, and a confirmation when an empty Space is deleted? The owner left
   both to me. Decided: build both, in three small commits, all done. 6a, the Space
   deletion window. 6b, a click away from a Space rename keeping the new name. 6c, the
   Space in the title window. See handoff/phase-9-progress.md.
7. **The notes, then release 1.7.0. Notes done on 2026-12-13.** STATUS has a Version
   1.7.0 section, a phase 9 row and five decisions. The README has the new features, five
   Settings tabs and the new files. RELEASING and the help page needed nothing more. The
   version goes to 1.7.0 in the three places in a commit of its own, bumped last.

What I need from the owner: nothing more for this phase. The design notes do not
exist, and the code is read.

### Phase 10: reading modes (release 1.8.0, and 1.9.0 for the detached window)

1. **C9, focus mode.** Hide the sidebar and the header, leave the words, F to
   toggle. The browser's own full screen is an option and a decision.
2. **C11, read a selection.** Play only the selected text, with chunking and the
   speakers of the whole transcript, and never changing the saved position or the
   stats. It needs a way in that works on a phone.
3. **T7, Copy with bold from a right-click menu.** Small, and does not need to
   wait for the others.
4. **C10, the detached window.** The hardest, and the least useful on a phone.
   Research first, as in phase 5: opening a second window of the site that reads
   on its own and keeps its settings in step, or the browser's Picture in Picture
   window, which not every browser has. Look up current support, test it
   offline and as an installed app, and then the owner decides. It may end as
   "not for the web", which is a fine answer.

What I need from the owner: the design notes on focus mode, the detached window
and selection reading, when each one starts.

### Phase 11: the Layout tab (only if wanted)

Sidebar width and the bottom band's height as drag handles, saved in the same
settings the desktop has. Window size and free-form resize do not apply to a
page. Skipping it is a reasonable choice.

### After that: keeping up with the desktop

At the start of every phase, run `git log` from the pinned commit to the desktop's
latest and read what changed in `core/` and `gui/`. Anything that changes what the
user sees becomes a new row in section 3. The desktop's own roadmap has one item
open, "Upgrading the test suite 3.0", which changes nothing for users.

## 7. Questions for the owner

1. **What does "live" mean to you?** The site is reachable now. If you mean
   announcing it, which items in section 4 do you want done first? My view: 3
   (the export in both directions) and 4 (the patent note) are the two that touch
   a promise or a risk, and the rest are about confidence. That is a view, not
   a rule.
2. **Which "Missing" rows do you want at all?** Section 3 lists 8 missing and 3
   that are not for the web. Phase 11 and the detached window are the two I
   would drop first.
3. **The Layout tab.** Is a draggable sidebar width and band height worth a
   phase, or is the Layout tab "not for the web"?
4. **Two differences to keep or close:** closed in phase 9, step 6. The title window
   asks for the Space (T1), and an empty Space asks before it is deleted (T15). What
   is left of each is in its row.
5. **The detached window:** yes, no, or decide after the research in phase 10?

## 8. How this file is kept

- It is updated at the end of every step: a row changes state, a decision is
  written down, and the log below gets a line.
- A row only becomes Done after something was run, and the note says what.
- STATUS.md stays the record of what each release has. This file is the plan, and
  it links nothing it does not have to.

## 9. Log

- 2026-12-13: the CI e2e job's time limit went from 15 to 25 minutes in `ci.yml`. The
  run of release 1.7.0 took 12 minutes 19 seconds for the browser tests. The release
  workflow has no limit of its own, so it is unchanged.

- 2026-12-13: phase 9, step 7, the notes for release 1.7.0. STATUS.md has a Version
  1.7.0 section, the phase 9 row and five decisions, and the phase 8 row says Done.
  The README lists sorting, renaming, moving, the Space question, the stats and the
  Stats tab, and its file tree has `transcriptStats.ts`, `StatsTab.tsx`, `PopupMenu.tsx`
  and `MoveTranscriptDialog.tsx`. The same commit turns off the job summary Vitest writes
  on GitHub, which has an emoji for each result that cannot be changed. Checked with
  `npm run check`. The version bump is the next commit.

- 2026-12-11: phase 9, step 6c done. The title window of a blank transcript and of a
  file import asks for a Space too, a drop-down list that starts on the Space you are in,
  as the desktop's New Transcript window does. The transcript goes into the Space that was
  picked and the page stays in the Space it was in. It still opens as text to edit, which
  the desktop does not do, so T1 stays "Differs" for that. The owner chose this over
  switching to the picked Space or not opening it. 14 page tests (11 failed before the
  code) and 8 browser tests (5 failed before the code), 14 deliberate breaks,
  `npm run check`, Chrome desktop and phone. Not run: Firefox, WebKit, a real phone, a
  screen reader.

- 2026-12-11: phase 9, step 6b done. Renaming a Space now follows the desktop: Enter and
  a click away both keep the new name, and Escape gives up only the rename, so the Select
  Space window stays open (before, a click away dropped the name and Escape closed the
  window). The keyboard goes back to that Space's pencil after Enter or Escape. 13 page
  tests (5 failed before the code, plus 2 more for the keyboard) and 7 browser tests (3
  failed before the code), 11 deliberate breaks, `npm run check`, Chrome desktop and phone.
  T15 stays "Differs" only for the greyed X. Not run: Firefox, WebKit, a real phone, a
  screen reader.

- 2026-12-11: phase 9, step 6a done. Deleting a Space asks first, in a Space deletion
  window with the desktop's words and keys (Cancel has the keyboard, Enter does not
  delete, Escape cancels, Delete closes the list too). Found in the browser: closing
  the question and the list in the same draw lost the keyboard, so the list closes in
  the draw after. 8 page tests and 6 browser tests (all failed before the code), 9
  deliberate breaks, `npm run check`, Chrome desktop and phone. T15 stays "Differs"
  until 6b. Not run: Firefox, WebKit, a real phone, a screen reader.

- 2026-12-11: phase 9, step 5 done. Settings has a fifth tab, Stats: one card for
  each transcript of every Space, the most time first, with times read, words read
  and time spent, and a note on when the totals update. The text of a card and the
  order are checked against 321 cases from the desktop's own `_build_stats_tab`. The
  note says the totals can also move when the page is hidden or closed, which is a
  written difference. Run: 16 core tests and 10 page tests (they failed before the
  code), 10 browser tests, the Stats tab added to the axe tour and the phone tests, 18
  deliberate breaks, `npm run check`, Chrome desktop and phone, screenshots. The
  owner's run found that the panel could not be scrolled by keyboard on a short phone
  screen (iPhone SE, WebKit); it now takes the focus. Not run: a real phone, a screen
  reader.

- 2026-12-11: the Select Space window has enough contrast. Every Space name is in the
  ink colour. The current Space is told apart by the heading font, a larger size and
  the tint of the current transcript, as the desktop does with its fonts and sizes. The
  Move window uses the same names. Run: 3 new browser tests (all 3 failed on the old
  code), 4 deliberate breaks, `npm run check`, Chrome, screenshots in Light and Dark.
  Not run: Firefox, WebKit, a real phone, a screen reader.

- 2026-12-10: phase 9, step 4 done. A transcript can be moved to another Space from a
  button on its row, a right click or the menu key. The window offers every Space but
  its own, or says there is no other one. A moved transcript that is open stays open
  and keeps reading, so the page now finds the open transcript in the whole library
  and not only in the current Space. Run: 21 new unit tests (20 failed before the
  code), 11 new browser tests, 10 deliberate breaks of the code and 5 of the layout,
  `npm run check`, Chrome desktop and phone, screenshots. Found here and fixed on
  2026-12-11: the names of the Spaces that are not the current one in the Select Space
  window had a contrast of 2.1 to 1. Not run: Firefox, WebKit, a real phone, a screen reader.

- 2026-12-10: phase 9, step 3 done. A transcript can be renamed from the list, with a
  pencil button or a double click on the title. Enter or leaving the box saves, Escape
  gives up, an empty or unchanged title is not saved, and the trimming is Python's
  `strip()`. Run: 30 new unit tests (24 failed at the first run, before the code),
  10 new browser tests, 13 deliberate breaks of the code and 5 of the layout, `npm run check`, Chrome desktop and phone, screenshots. Not run:
  Firefox, WebKit, a real phone, a screen reader.

- 2026-12-10: phase 9, step 2 done. The sidebar has the sort button and its menu of
  six orders, saved for all Spaces, with a new menu component the move menu can
  reuse. The reading shortcuts stay out of an open menu. Run: 45 new unit tests (40
  failed before the change), 6 new browser tests, 15 deliberate breaks of the logic
  and 4 of the page and layout, `npm run check`, the whole Chrome suite and the
  phone tests as a Pixel 7 in Chrome, screenshots in both themes and on the phone.
  Not run: Firefox, WebKit, a real phone, a screen reader.

- 2026-12-09: phase 9, step 1 done. The page hidden or closed now reports the
  running session, and a session reported in parts counts as one read: the store
  rule takes the seconds already reported, 0 when left out, which is the desktop's
  rule. Run: 9 new unit tests (5 failed before the change), five deliberate breaks
  that mattered, `npm run check`, the whole Chrome suite and the phone tests as a
  Pixel 7 in Chrome. Not run: Firefox, WebKit, a real phone dropping a hidden tab.

- 2026-12-09: phase 9, step 1, first part done. The web never recorded a read: the
  engine reported sessions and nothing listened. Stop, opening or adding a
  transcript, and a transcript that came back after a reload now add the session
  to the right transcript. Run: the desktop's rules read from the code, 8 new unit
  tests (6 failed before the change), four deliberate breaks, `npm run check`, the
  whole Chrome suite and the phone tests as a Pixel 7 in Chrome. Not run:
  Firefox, WebKit. See handoff/phase-9-progress.md.

- 2026-12-09: phase 8, step 5 done. The reading page no longer scrolls sideways at
  721 to 726 px, and release 1.6.1 is prepared. Run: a sweep of widths, fonts and
  time left, 2 new browser tests (both failed before the change, and again with the
  old CSS put back), `npm run check`, the whole Chrome suite, and the phone tests
  as a Pixel 7 in Chrome. Not run: Firefox, WebKit, the Release workflow.

- 2026-12-08: phase 8, step 4 done. The surrounding words already follow a new
  mark length while paused. Run: 3 new browser tests at three display scales,
  four deliberate breaks, `npm run check`, the whole Chrome suite, and the phone
  tests as a Pixel 7 in Chrome. Not run: Firefox, WebKit.

- 2026-12-08: phase 8, step 3 done. Long Space names were fine. Long bookmark
  names were not on narrow screens, and with little room the position now goes
  under the name. Run: a sweep of names, both fonts and seven widths, 10 new
  browser tests (6 failed before the change), eight deliberate breaks,
  `npm run check`, the whole Chrome suite, and the phone tests as a Pixel 7 in
  Chrome. Not run: Firefox, WebKit.

- 2026-12-08: phase 8, step 2 done. The speaker tag ran past the reading area for
  long names. It is kept 12 px in from both sides now and cut with an ellipsis.
  Run: a sweep of 108 combinations, 11 new browser tests (9 failed before the
  change), three deliberate breaks, `npm run check`, the whole Chrome suite, and
  the phone tests as a Pixel 7 in Chrome. Not run: Firefox, WebKit.

- 2026-12-08: phase 8 started. Step 1 done: the fixtures are made from `197e18d`,
  and the web follows the desktop on three Settings notes and three colour names.
  Run: the fixture script twice, `npm run check`, 23 browser tests in Chrome. Not
  run: Firefox, WebKit. See handoff/phase-8-progress.md.
- 2026-12-08: written, after the owner called phase 7 done. Read the desktop at
  `197e18d` (4.4.0) against the web version at `3790a2c` (1.6.0). The comparison
  is from the desktop's README, its usage guide and its code, and from the web
  app's code and notes. Not run: the desktop app itself, and the web app against
  it. Rows marked Check were not tested.
