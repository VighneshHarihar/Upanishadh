# Kālacakra · The Wheel of Becoming

**A practical potential tracker built on the Upanishads, as an installable, offline-first web app (PWA).**

*As one acts, so one becomes* (Bṛhadāraṇyaka 4.4.5). Kālacakra turns that teaching into a daily practice: keep small vows across the five sheaths of a person, string every hour of your day on one unbroken thread, see what you are becoming, and simulate where each path leads. Every mechanism is traced to a passage of the thirteen Principal Upanishads; the passages ship inside the app, in Devanāgarī, IAST and translation.

- **The thread (v2): continuous time.** One tap on the header pill, or two from anywhere, switches what you are doing; the last thing ends at the very instant the next begins, so spans never overlap (*sūtra*, BU 3.7.2). Stop whenever you like: the time until you start again stays honestly untracked (MuU 3.1.1). Each activity can carry one focus label of your own (*lakṣya*, MuU 2.2.4). Time on a vow keeps it, time on the good builds its sheath, the pleasant erodes it, and sleep, meals and chores are *sustaining*: counted, never judged (TU 3.7).
- **Phone-first app.** Bottom tab bar (Today · Past · **Wheel** · Future · Sārathi), bottom sheets, safe areas for notches, haptics, light and dark themes; a side rail on tablets and desktops.
- **Installable and offline.** Add it to your home screen from Chrome, Edge or Safari. Once loaded, everything except the AI works with no network.
- **Your data is a SQLite database.** Everything lives in a real SQLite database on the device (sql.js, kept in IndexedDB). *Export database* gives you that `.sqlite` file (through the share sheet on phones: Files, Drive, WhatsApp, email); *Import database* restores it on any device, and everything is back. No account and no server.
- **Sync phone and laptop, end-to-end encrypted.** Settings → *Sync across devices*: one device makes a 26-character sync code, you choose a passphrase, and every other device joins with both (or scans a QR code). The wheel is encrypted on the device (AES-256-GCM, key from PBKDF2 with 600,000 rounds) before it leaves; the server stores only ciphertext it cannot read. Edits are merged record by record (newest change wins, deletions travel too), so nothing made on one device overwrites another.
- **Any AI, your own key.** Claude (through the official Anthropic SDK), OpenAI, Gemini, Groq, OpenRouter, Ollama, or any OpenAI-compatible endpoint. The key is stored on the device and sent straight to that provider.

## The screens

| Tab | Teaching | What it does |
| --- | --- | --- |
| **Today** (prāṇa) | ChU 7.15 · BU 4.4.5 · BU 3.7.2 | What you are doing now (live, with its measure), the one-tap switch, today's thread, wholeness and the five sheaths, today's vows and intentions, deed logging with the knowledge, faith and attention multiplier (ChU 1.1.10), the evening check-in (guṇas, the chariot, sleep, intake, the three Da's, the witness), the pipeline of becoming, and rule-based advice. |
| **Past** (smṛti) | ChU 7.13 · MaiU 6.15 | Where the time went (day, week, month, year: hours per sheath, the good / sustaining / pleasant, each activity against its measure, sleep), the thread of any day with its editor, sheath levels over time, the good-vs-pleasant heatmap, heat and mastery (16 kalās) of each vow, your personal correlations (ChU 7.26.2), guṇa trail, witness journal, the weekly Bhṛgu review. |
| **Wheel** (kālacakra) | PU 1.9–13 · ChU 3.16 | The time wheel, one cycle at a time (Day · Moon · Year · Life): today's thread on a 24-hour dial, the real lunar fortnight, the sun's northern and southern courses, a life of three pressings (24 + 44 + 48 = 116 years), with the five sheaths at the hub. Switch Past · Now · Future. |
| **Future** (āśā) | PU 1.9–10 · ChU 5.10 · ChU 6.12 | Monte Carlo branches (ascent, return, drift) from 1 month to 5 years, your own what-if branch, each sheath's ceiling, aims as three boons with compounding ETAs, your life span. |
| **Sārathi** (AI) | KaU 1.3.3 | Read my wheel · turn an aim into vows (one tap to import) · śreyas or preyas? · narrate my branches · Bhṛgu weekly review · ask freely. Answers cite only passages the app ships. |

The menu (⋯) holds **Vows & activities** (your vows, and every activity your day goes to), **The 32 flows** (every teaching with its verses and formula) and **Settings**.

## The thread (new in 2.0)

Version 2 folds a continuous 24-hour time tracker into the wheel. It is not a second app inside the first: every span of time *is* a deed the wheel already understands, so your hours move your sheaths, heat your vows, shift your Dhīra and your branches, and fill the day ring.

| What | How it works | Teaching |
| --- | --- | --- |
| **Continuity** | `end(spanₙ) ≤ start(spanₙ₊₁)`: equal when you switch, a gap when you stop. At most one open span, and it is the last. Every edit is checked; one that would make spans overlap is refused with a reason. | BU 3.7.2, MuU 2.2.5 |
| **Stop and start** | Stop from the banner or the switcher; Start from the header pill. Untracked time shows hatched on the day strip and as a dashed row you can *Fill in*. | MuU 3.1.1 |
| **Focus labels** | ChronoLog's six focuses as editable labels (add, rename, recolour, archive); one per activity; each span keeps its focus. Group the switcher and read the ledger by sheath or by focus. | MuU 2.2.3–2.2.4 |
| **Switch** | The header pill on every screen, the Switch button, or the home-screen shortcut (`#switch`). Pick a vow, today's saṅkalpa, a recent activity or any activity by sheath; or type a new one. “It began 5 / 10 / 15 / 30 / 60 min ago” repaints the thread from then. | BU 3.7.2 |
| **Time is a deed** | A span of the good or the pleasant counts as a deed of its minutes in its sheath, split at local midnight. A vow done on the thread is kept; under half its minutes it is its ember. A saṅkalpa begun on the thread is kept by it. | MaiU 6.15, ChU 6.7.5 |
| **Three qualities of time** | Good (śreyas), sustaining (sleep, meals, chores: no potency either way), pleasant (preyas). | KaU 1.2.1, TU 3.7 |
| **Sleep** | Activities marked *rest* are measured as the night (6 pm to 2 pm); the evening check-in is filled from them. | ChU 6.8.1, BU 4.3.19 |
| **Measures** | Every activity can carry a measure in minutes: live progress and “complete at …” while it runs, an alert at the mark (as a notification in the background; a web app cannot wake itself once the phone has closed it), and actual against measure in the ledger. | MuU 2.2.4 |
| **Mending the past** | Move a boundary (touching neighbours move together), split a span, fill in untracked time or paint over a block, relabel, add notes and the three multipliers, or remove a span (its time becomes untracked, or goes to the span before). | TU 1.11, ChU 7.13 |
| **Where the time went** | Day / week / month / year: hours per sheath, the three qualities, Dhīra by time, sleep, and each activity against its measure. Export the thread as CSV. | MaiU 6.15 |
| **Activities** | The default day covers all five sheaths (sleep, meals, work, family, play, screens…); add, edit, give a measure, mark as rest, or archive. Spans keep a snapshot of what they were, so renaming never rewrites history. | |

Sync merges spans record by record like everything else; when two devices switched while apart, the thread is made continuous again the same way on every device, so they converge. The AI Sārathi reads the thread too, and has a new task: *Where my time goes*.

## Run it

```bash
cd kalachakra
npm install
npm run dev        # http://localhost:5180
npm test           # the engine, the thread, the SQLite round trip, sync merge, encryption and relay: 42 tests
npm run build      # type-check + production build into dist/ (with the service worker)
npm run preview    # serve dist/ at http://localhost:5181 to try install and offline
```

## Deploy

`dist/` is a static site; any static host works over HTTPS (required for install and offline). The config for both hosts is already in the repository.

**Vercel** (`kalachakra/vercel.json`)

1. On [vercel.com/new](https://vercel.com/new), import `VighneshHarihar/Upanishadh`.
2. Set **Root Directory** to `kalachakra`. Framework, build command and output are read from `vercel.json`.
3. Deploy. You get `https://<project>.vercel.app`; open it on your phone and install.

Or in one step: [Deploy with Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FVighneshHarihar%2FUpanishadh&root-directory=kalachakra&project-name=kalachakra)

**Netlify** (`netlify.toml` at the repository root points at `kalachakra/`)

1. On [app.netlify.com](https://app.netlify.com/start), import `VighneshHarihar/Upanishadh`. Base directory, build command and publish directory come from `netlify.toml`.
2. Deploy. You get `https://<site>.netlify.app`.

Or with the CLI from this folder: `npx vercel --prod`, or `npx netlify-cli deploy --prod --dir dist` after `npm run build`.

Both hosts deploy the repository's production branch (usually `main`), so merge this work there first, or pick the branch in the host's project settings.

**GitHub Pages or any sub-path:** build with the path as `BASE`, e.g. `BASE=/Upanishadh/ npm run build`, and publish `dist/`.

**Live deployment:** https://kalachakra-eta.vercel.app is the Vercel project `kalachakra`, connected to this repository with Root Directory `kalachakra`. Pushes to the repository's production branch deploy to production automatically; pushes to other branches create preview deployments.

**Sync needs a Vercel Blob store** connected to the project (it provides `BLOB_READ_WRITE_TOKEN`): `npx vercel blob create-store kalachakra-sync --access private`. Without one the app still works; only sync is unavailable. On other hosts, implement `SyncStorage` in `src/server/` for your storage.

## The database file

The export is an ordinary SQLite 3 file. Open it in [DB Browser for SQLite](https://sqlitebrowser.org), the `sqlite3` shell, Python or Datasette:

| Table | One row per |
| --- | --- |
| `vows` | practice: sheath, inner/outer, cadence, minutes, ember, keystone, linked aim |
| `deeds` | thing done: day, time, sheath, good (`shreyas`) or pleasant (`preyas`), minutes, vow, the knowledge/faith/attention flags |
| `intentions` | saṅkalpa set for a day, and the deed that kept it |
| `checkins` | evening check-in: guṇas, the chariot, sleep, intake, the three Da's, the witness line |
| `aims` | aim: boon, sheath, target date, optional number and weekly growth |
| `reviews` | weekly Bhṛgu review note, per sheath |
| `activities` | activity of the day: sheath, quality (`shreyas` · `sustain` · `preyas`), measure in minutes, rest, order, archived, focus |
| `focuses` | focus label (lakṣya): name, colour, order, archived |
| `spans` | span of the thread: start and end (UTC ms; end is NULL for the one open span), snapshot of title, sheath, quality and focus, linked vow, activity or saṅkalpa, notes, multipliers |
| `profile`, `meta` | birth year and span; app id and schema version (4) |

`daily_summary` is a ready-made view (good deeds, pleasant deeds, minutes and vows kept per day), and `thread` lists the spans with readable UTC times and minutes. Your AI key is never written to the file. Version 1 to 3 database files and older `.json` backups still open.

## How it is built

```
src/lib/canon.ts     the 16 flows + 16 companions: teaching → verse ids → mechanism → formula; the default activities
src/lib/engine.ts    pure math (levels, heat, indices, correlations, moon and sun, Monte Carlo branches; spans → deeds,
                     the time ledger, sleep)
src/lib/thread.ts    the thread's continuity: switch, paint, move a boundary, split, remove, repair (pure, unit-tested)
src/lib/alerts.ts    the measure's alert
src/lib/sample.ts    a deterministic 84-day sample life
src/lib/store.ts     in-memory state for the UI, saved through persist.ts after every change
src/lib/db.ts        the SQLite schema and state <-> table mapping (pure, unit-tested)
src/lib/persist.ts   sql.js (SQLite in WebAssembly) + IndexedDB, export/import of the .sqlite file
src/lib/ai.ts        Claude via @anthropic-ai/sdk (streaming, server-side refusal fallback); others via
                     OpenAI-style streaming. Loaded on first use only.
src/lib/sync*.ts     sync: the record-by-record merge, the encryption, and the client (auto-sync, retries)
src/server/          the sync relay (sync-core.ts, unit-tested) and its Vercel Blob storage
api/sync.ts          the Vercel Function serving /api/sync
src/lib/coach.ts     the Sārathi's prompts, grounded in the canon and the bundled verses
src/data/verses.json the cited passages, built from the UpaSārathi corpus by `npm run verses`
```

Change the canon, then run `npm run verses` (reads `../data/corpus`) to refresh the bundled passages. `npm run icons` re-renders the PNG icons from the SVGs in `public/icons` (uses the Playwright browser).

Translations are from the UpaSārathi corpus; each passage names its translator. Kālacakra measures actions, never a person's worth or the Self (Muṇḍaka 1.2.12), and is not medical or psychological advice.
