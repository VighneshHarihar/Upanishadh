# Changelog

All notable changes to Kālacakra. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
version follows [Semantic Versioning](https://semver.org/).

## [2.1.0] - 2026-12-01

Stop and start, focus labels, a calmer wheel, and a design pass for small phones.

### Added

- **Stop and Start.** Stop the thread from the banner or the switcher; start again from the header pill or the
  banner. The time between is honestly *untracked*: not counted for you or against you (the watching bird, MuU 3.1.1).
  Spans still never overlap, and switching still ends one span at the instant the next begins.
- **Untracked time is visible and fillable**: hatched in the day strip, a dashed "Untracked" row in the day's thread
  with *Fill in*, a grey part of the day dial, and an "Untracked" total in Where the time went.
- **Focus labels (lakṣya, MuU 2.2.4).** ChronoLog's six focuses (Relaxation, Fun, Creative Expressions, Career, Friends &
  Family, Health) return as labels you can rename, recolour, archive and add to. Each activity has at most one focus,
  and every span keeps the focus it had when it began. The switcher can group by sheath or by focus; Where the time
  went can be read by either.
- Removing a span now leaves its time untracked, or gives it to the span just before ("Give its time to …").

### Changed

- **The wheel, redesigned**: one cycle at a time (Day · Moon · Year · Life) on a single ring; the selected segment is
  read below the dial instead of inside it; four small cycle rings show how far through each cycle now is; the
  projection is a switch on the Year lens. The five crowded rings, curved labels and the hub radar are gone.
- **Today, reordered**: what you are doing now; today's practice; today's thread; the charioteer's reading (two items,
  more on request); wholeness; the indices and the pipeline behind a disclosure; the evening check-in as a compact card
  that opens when you need it.
- Practice rows give the title the full width (two lines) and put *Begin* and *Ember only* on their own line, so
  nothing collapses to "M…" on a 320-pt screen; the saṅkalpa field stacks on small phones.
- Design system: a flat, translucent tab bar (no raised centre button, per Apple's HIG), quieter citation chips,
  44-pt touch targets on touch screens, iOS-style segmented controls and switches, two-column stats on phones.
- Database schema version 4: a `focuses` table, `activities.focus_id`, and `spans.focus_id` / `spans.focus`. Version 3
  files gain the columns in place, and the `thread` view shows the focus.
- The codex: *Sūtra* now covers stopping (MuU 3.1.1), and *Lakṣya · apramatta* covers focuses (MuU 2.2.3–2.2.4).
- 42 tests.

## [2.0.0] - 2026-12-01

The thread: continuous 24-hour time, folded into the wheel. (It carries forward the ChronoLog time tracker: its
continuity invariant, one-tap switching, retroactive editor, targets, analytics and export, now as part of Kālacakra.)

### Added

- **The thread (sūtra, BU 3.7.2).** One open span at a time; switching ends the last span at the instant the next begins,
  so every minute since the thread began belongs to exactly one span. Every edit is checked for gaps and overlaps.
- **Switching from anywhere.** A live "now" pill in the header, a Switch button on Today, and a `#switch` home-screen
  shortcut. The switcher offers your vows, today's saṅkalpa, recent activities and every activity by sheath, finds by
  text, creates a new activity from what you type, and can start "5 to 60 minutes ago".
- **The now banner** on Today: live elapsed time, sheath and quality, the activity's measure with progress and its
  completion time, and which vow it keeps.
- **Today's thread** and **the thread of any day** (Past → Day): a 24-hour strip and the day's spans, each one editable:
  change what it was, move its start or end (the neighbour moves with it), split it, add notes and the knowledge, faith
  and attention multipliers, or remove it. "Paint in a missed block" for anything forgotten.
- **Where the time went** (Past): day, week, month or year; hours per sheath; good, sustaining and pleasant time;
  Dhīra by time; average sleep; each activity against its measure.
- **Activities (kriyā)** on the Vows & activities screen: the default day across all five sheaths, each good, sustaining
  or pleasant, with a measure in minutes and an optional rest flag; add, edit and archive.
- **Time is a deed.** Spans of the good or the pleasant enter the engine as deeds of their minutes (split at midnight), so
  they move sheath levels, vow heat and mastery, the indices, insights and the Monte Carlo branches. A vow done on the
  thread is kept (its ember when under half its minutes); a saṅkalpa begun on the thread is kept by it.
- **Sleep, measured.** Rest spans give the night's sleep; the evening check-in is filled from it.
- **The measure's alert**, as a notification while the app is in the background (Settings → The measure's alert).
- **Export the thread as CSV**, one row per span.
- **Six new companions** in the codex (27–32: Sūtra, Kālaḥ pacati, Annaṃ na nindyāt, Svapiti, Apramatta, Satyaṃ vada),
  with their passages bundled (BU 3.7.2, MuU 2.2.5, MaiU 6.14–15, TU 3.7, TU 3.9, ChU 6.8.1, BU 4.3.19, MaU 5, MuU 2.2.4,
  TU 1.11).
- **Thread-aware guidance**: begin the thread, short sleep, pleasant hours this week, a pleasant span far past its
  measure. The AI Sārathi reads the thread and has a new task, *Where my time goes*.
- The sample life now lives its last ten days on the thread.
- 13 new tests (39 in all) for continuity, editing, repair after sync, spans as deeds, the ledger and the database.

### Changed

- Database schema version 3: new `activities` and `spans` tables and a `thread` view. Version 1 and 2 files open and
  are upgraded in place.
- Sync merges spans and activities record by record and repairs the thread deterministically, so devices converge.
- The day ring of the wheel shows the thread as its inner band.
- "Vows" is now "Vows & activities"; "The 26 flows" is now "The 32 flows".

## [1.0.0]

- The Wheel of Becoming: vows across five sheaths, deeds, intentions, the evening check-in, aims, the weekly Bhṛgu
  review, the time wheel, Monte Carlo branches, the AI Sārathi, on-device SQLite, export and import, and end-to-end
  encrypted sync.
