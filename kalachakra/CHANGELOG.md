# Changelog

All notable changes to Kālacakra. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
version follows [Semantic Versioning](https://semver.org/).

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
