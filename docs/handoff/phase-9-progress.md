# Phase 9 progress: the library features whose data already exists

Where phase 9 stands, so the work can carry on after a break. The plan is in
[../PARITY_PLAN.md](../PARITY_PLAN.md), section 6. Phase 8 ended with `v1.6.1`,
tagged by the owner on 2026-12-09. The owner then said to go on with phase 9. It
ends with release 1.7.0.

| Step                                     | State                                  |
| ---------------------------------------- | -------------------------------------- |
| 1. Record the session stats              | Done, see Step 1                       |
| 2. T12, the sort button                  | Not started                            |
| 3. T9, rename a transcript               | Not started                            |
| 4. T10, move a transcript to a Space     | Not started                            |
| 5. S7, the Stats tab                     | Not started                            |
| 6. T1 and T15, the two small differences | Not started. The owner left them to me |

## What the desktop project has for these features

No design notes: sorting, stats, and renaming and moving transcripts never got
one. The owner pointed to the user guide and the code, and the desktop was read at
`197e18d` (read only, a scratch clone). Where each rule lives:

- Stats: `core/transcript_store.py` (`add_session_stats`, and
  `MIN_ACTIVE_SECONDS_TO_COUNT_AS_READ = 3`), `core/models.py`,
  `gui/components/reader_display.py` (`finalize_session`, the word and time
  counters), `gui/components/canvas.py` (who stops the reader), and
  `gui/components/settings_window.py` (`_build_stats_tab`).
- Sort: `core/transcript_sort.py`.
- Rename and move: `core/transcript_store.py` (`set_transcript_title`,
  `set_transcript_space`), `gui/components/transcript_list_body.py`,
  `gui/components/move_transcript_dialog.py`, and `gui/app.py`.

## Step 1, part 1: record the session stats (2026-12-09)

The first plan said the reader already records times read, words read and time
spent. Reading the code showed it does not. The engine builds the numbers and hands
them to `onSessionStats`, and the store has `addSessionStats` with the desktop's
rules, replayed from the desktop's own store tests. But `App.tsx` gave the engine
only `onNewSpeaker`, so nothing ever called the store. A probe made it plain: after
4.5 seconds of reading the position was 22 and the totals were 0, 0 and 0.

What the desktop does:

- A session is reported when it ends: Stop, opening another transcript (adding one
  opens it, so that too), deleting the open one, and closing the app. Pausing
  reports nothing, and paused time is not counted.
- The store adds the words and the rounded seconds every time. A read is counted
  only when the session had 3 active seconds or more.
- When the open transcript is deleted, the desktop clears its current transcript
  before it stops the reader, so that last report goes nowhere. The web reports and
  then deletes, which comes to the same.

What changed, in `src/ui/App.tsx` only:

- A ref holds the id of the transcript whose session the engine holds. The engine
  does not know it.
- `onSessionStats` adds the numbers to that transcript with `store.addSessionStats`.
- The engine reports from inside `load()` and `unload()`, before it takes the next
  session. So the id is set just after `load()` and cleared just after `unload()`,
  in the three places the page loads a session (opening a transcript, Start reading,
  the transcript that comes back after a reload) and in Stop. Setting it earlier
  would put a session on the wrong transcript.

How it was checked:

- 8 new unit tests in `src/ui/sessionStats.test.tsx`, on the real page with a fake
  clock: Stop adds one read, the words and the seconds; a session of 2 seconds is
  not a read but its words and time stay; two sessions add up; pausing reports
  nothing and paused time is not counted; opening another transcript, and adding
  one, report to the one that was read and not to the other; deleting the open
  transcript puts nothing on another; and a transcript that came back after a
  reload is read and reported like any other. The numbered words (`w1`, `w2`, ...)
  let the test read the words read off the screen. Before the change 6 of the 8
  failed, with every total at zero. The other 2 guard what could go wrong later.
- Broken on purpose, each put back: the id set before the old session is unloaded
  (2 failed, the ones about leaving a transcript), Start reading not setting the id
  (7 failed), the reload path not setting the id (1 failed), and Stop clearing the
  id before unloading (5 failed). A fifth break used a name that does not exist and
  proved nothing, so it was left out. A test that could not fail in any break (a
  session already reported is not reported again) was dropped, because leaving and
  coming back loads a fresh session. The double report risk comes with part 2, and
  is tested there.
- `npm run check`: 2,069 tests (2,061 and the 8), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 160
  passed. Not run: Firefox and WebKit (the owner's machine).

## Step 1, part 2: the page closing (2026-12-09)

A tab is closed or put away with no warning, and then the session that was running is
lost. The desktop reports it from its close handler (`flush_active_session_stats`).
The web has no such handler, so it reports from the same two places the page already
uses to save: `pagehide`, and the page becoming hidden, which is the only warning a
phone gives before it may drop a tab.

What changed:

- `src/ui/App.tsx`: when the page is hidden or goes away, the session being read is
  reported (`engine.finalizeSession()`) just before the library is written. The
  session is not ended. If the page is shown again, reading carries on, and the rest
  of the session is reported later.
- `src/core/library.ts`: `addSessionStats` has a fifth argument,
  `secondsAlreadyReported`, 0 when left out. A read is counted when the seconds
  already reported and the seconds now reach 3, and not before. With 0 it is the
  desktop's rule exactly, so the desktop's store fixtures still pass unchanged. The
  store (`contract.ts`, `libraryStore.ts`) passes it on.
- `src/ui/App.tsx` keeps the seconds already reported with the id of the transcript
  being read, one value that is replaced whenever a session is loaded or unloaded. A
  report with no words and no seconds, as when the page is hidden and then goes away,
  is left out, so nothing is saved for nothing.

Why not report only on `pagehide`, as the desktop does on close: on a phone a hidden
tab can be dropped with no `pagehide`, and the session would be lost without a trace.
The cost of reporting on hide is that a person who leaves the tab and comes back in
the middle of a session now has the totals move earlier than the desktop's would. The
count is still one read for the session, which is why the store rule needed the extra
argument. Without it, two reports of 4 seconds would have counted two reads, and two
reports of 2 seconds would have counted none.

How it was checked:

- 5 new unit tests in `src/core/sessionParts.test.ts` for the store rule (one report
  is the desktop's rule, 3 seconds is a read and 2.9 is not, two parts of 2 seconds
  are one read, a later part does not count again, parts that never reach 3 seconds
  are not a read), and 4 new tests in `src/ui/sessionStats.test.tsx` (the page going
  away reports the running session, hiding it reports too and a read is not counted
  twice on coming back, a session in two short parts is one read, a paused session is
  reported when the page is left). Before the change 5 of the 9 failed. The other 4
  guard the new rule and were checked by breaking it.
- Broken on purpose, each put back: the part reported without the seconds before it (2
  failed), the total of reported seconds never updated (2 failed), no report on
  `pagehide` (1 failed), no report on hide (2 failed), and the store counting a read in
  every part that reaches 3 seconds (4 failed). A sixth break, a new session starting
  with the old one's seconds, passes because a new session always starts from a cleared
  value, so it is the same code. The skip of an empty report changes no totals, so no
  test can see it.
- `npm run check`: 2,078 tests (2,069 and the 9), and a build.
- Google Chrome: the whole desktop suite and `e2e/phone.spec.ts` as a Pixel 7, 160
  passed. Not run: Firefox and WebKit (the owner's machine). Not tried: a real phone
  dropping a hidden tab, so how often `pagehide` is missed is not measured.

Written difference from the desktop: the totals can move when the page is hidden, not
only when a session ends. Settings will say so on the Stats tab.
