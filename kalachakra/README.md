# Kālacakra · The Wheel of Becoming

**A practical potential tracker built on the Upanishads, as an installable, offline-first web app (PWA).**

*As one acts, so one becomes* (Bṛhadāraṇyaka 4.4.5). Kālacakra turns that teaching into a daily practice: keep small vows across the five sheaths of a person, log what you actually do, see what you are becoming, and simulate where each path leads. Every mechanism is traced to a passage of the thirteen Principal Upanishads; the passages ship inside the app, in Devanāgarī, IAST and translation.

- **Phone-first app.** Bottom tab bar (Today · Past · **Wheel** · Future · Sārathi), bottom sheets, safe areas for notches, haptics, light and dark themes; a side rail on tablets and desktops.
- **Installable and offline.** Add it to your home screen from Chrome, Edge or Safari. Once loaded, everything except the AI works with no network.
- **Private.** No account and no server. Your data stays in this browser (`localStorage`), with JSON export and import.
- **Any AI, your own key.** Claude (through the official Anthropic SDK), OpenAI, Gemini, Groq, OpenRouter, Ollama, or any OpenAI-compatible endpoint. The key is stored on the device and sent straight to that provider.

## The screens

| Tab | Teaching | What it does |
| --- | --- | --- |
| **Today** (prāṇa) | ChU 7.15 · BU 4.4.5 | Wholeness and the five sheaths, today's vows and intentions, deed logging with the knowledge, faith and attention multiplier (ChU 1.1.10), the evening check-in (guṇas, the chariot, sleep, intake, the three Da's, the witness), the pipeline of becoming, and rule-based advice. |
| **Past** (smṛti) | ChU 7.13 | Sheath levels over time, the good-vs-pleasant heatmap, heat and mastery (16 kalās) of each vow, your personal correlations (ChU 7.26.2), guṇa trail, witness journal, the weekly Bhṛgu review. |
| **Wheel** (kālacakra) | PU 1.9–13 · ChU 3.16 | The time wheel: today's 24 hours, the real lunar fortnight, the sun's northern and southern courses, a life of three pressings (24 + 44 + 48 = 116 years), with the five sheaths at the hub. Switch Past · Now · Future. |
| **Future** (āśā) | PU 1.9–10 · ChU 5.10 · ChU 6.12 | Monte Carlo branches (ascent, return, drift) from 1 month to 5 years, your own what-if branch, each sheath's ceiling, aims as three boons with compounding ETAs, your life span. |
| **Sārathi** (AI) | KaU 1.3.3 | Read my wheel · turn an aim into vows (one tap to import) · śreyas or preyas? · narrate my branches · Bhṛgu weekly review · ask freely. Answers cite only passages the app ships. |

The menu (⋯) holds **Vows**, **The 26 flows** (every teaching with its verses and formula) and **Settings**.

## Run it

```bash
cd kalachakra
npm install
npm run dev        # http://localhost:5180
npm test           # the engine's math, 14 tests
npm run build      # type-check + production build into dist/ (with the service worker)
npm run preview    # serve dist/ at http://localhost:5181 to try install and offline
```

## Deploy

`dist/` is a static site; any static host works. Serve it over HTTPS (required for install and offline).

- **Vercel:** import the repository, set *Root Directory* to `kalachakra`; the Vite preset is detected (build `npm run build`, output `dist`).
- **Netlify:** base directory `kalachakra`, build command `npm run build`, publish directory `kalachakra/dist`.
- **GitHub Pages or any sub-path:** build with the path as `BASE`, e.g. `BASE=/Upanishadh/ npm run build`, and publish `dist/`.

## How it is built

```
src/lib/canon.ts     the 16 flows + 10 companions: teaching → verse ids → mechanism → formula
src/lib/engine.ts    pure math (levels, heat, indices, correlations, moon and sun, Monte Carlo branches)
src/lib/sample.ts    a deterministic 84-day sample life
src/lib/store.ts     local-first state (localStorage), export/import
src/lib/ai.ts        Claude via @anthropic-ai/sdk (streaming, server-side refusal fallback); others via
                     OpenAI-style streaming. Loaded on first use only.
src/lib/coach.ts     the Sārathi's prompts, grounded in the canon and the bundled verses
src/data/verses.json the cited passages, built from the UpaSārathi corpus by `npm run verses`
```

Change the canon, then run `npm run verses` (reads `../data/corpus`) to refresh the bundled passages. `npm run icons` re-renders the PNG icons from the SVGs in `public/icons` (uses the Playwright browser).

Translations are from the UpaSārathi corpus; each passage names its translator. Kālacakra measures actions, never a person's worth or the Self (Muṇḍaka 1.2.12), and is not medical or psychological advice.
