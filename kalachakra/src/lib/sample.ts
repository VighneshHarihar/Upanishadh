// A deterministic sample wheel: 84 days of a plausible life, so a first visit shows every view alive. The last ten
// days are also lived on the thread (continuous time): the timed vows are done as spans there rather than ticked.
import { DEFAULT_ACTIVITIES, DEFAULT_FOCUSES, type Kosha } from "./canon.ts";
import { addDays, dayStartMs, rng, sleepMinutes, type CheckIn, type Deed, type Span, type Vow, type WheelState, type Aim, type Intention } from "./engine.ts";
import { snapOfActivity, snapOfVow, type Snap } from "./thread.ts";

/** Vows that take time: on thread days they are spans, not ticks. */
const TIMED = new Set(["v-move", "v-breath", "v-journal", "v-deep", "v-read", "v-sit"]);
const THREAD_DAYS = 10;

/** `now` bounds today's part of the thread (default: 6:30 pm of `today`, so the sample is deterministic). */
export function sampleState(today: string, seed = 108, now: number = dayStartMs(today) + 18.5 * 3600000): WheelState {
  const r = rng(seed);
  const start = addDays(today, -83);
  const vows: Vow[] = [
    { id: "v-sleep", title: "Asleep by 11 pm", kosha: "anna", sphere: "outer", cadence: 6, minutes: 0, ember: "Screens off by 11", created: start, keystone: true },
    { id: "v-move", title: "Move for 30 minutes", kosha: "anna", sphere: "outer", cadence: 4, minutes: 30, ember: "Ten squats", created: start },
    { id: "v-breath", title: "Ten minutes of breathwork", kosha: "prana", sphere: "outer", cadence: 7, minutes: 10, ember: "Three slow breaths", created: addDays(start, 10) },
    { id: "v-journal", title: "Evening journal", kosha: "manas", sphere: "inner", cadence: 5, minutes: 10, ember: "One line", created: start },
    { id: "v-deep", title: "Deep work, 90 minutes", kosha: "vijnana", sphere: "outer", cadence: 5, minutes: 90, ember: "Ten focused minutes", created: start, aimId: "a-craft" },
    { id: "v-read", title: "Read 20 pages", kosha: "vijnana", sphere: "inner", cadence: 6, minutes: 30, ember: "Read one page", created: addDays(start, 20) },
    { id: "v-sit", title: "Meditate 15 minutes", kosha: "ananda", sphere: "inner", cadence: 7, minutes: 15, ember: "One minute of silence", created: addDays(start, 30), aimId: "a-still" },
  ];
  const aims: Aim[] = [
    { id: "a-craft", title: "Ship my own product", boon: "fire", kosha: "vijnana", why: "To make something useful with my own hands", by: addDays(today, 200), metric: { unit: "users", current: 40, target: 1000, growth: 0.08 }, created: start },
    { id: "a-home", title: "Be fully present at home", boon: "peace", kosha: "manas", why: "My people deserve my attention, not my leftovers", by: addDays(today, 120), created: start },
    { id: "a-still", title: "A mind that can sit still", boon: "truth", kosha: "ananda", why: "To know what I am beneath the noise", by: addDays(today, 365), created: addDays(start, 30) },
  ];
  // Each vow's underlying adherence drifts: a dip in weeks 5–6 (a hard fortnight), then recovery.
  const baseP: Record<string, number> = { "v-sleep": 0.7, "v-move": 0.5, "v-breath": 0.75, "v-journal": 0.6, "v-deep": 0.65, "v-read": 0.7, "v-sit": 0.6 };
  const deeds: Deed[] = [];
  const checkins: Record<string, CheckIn> = {};
  const intentions: Intention[] = [];
  let id = 0;
  const nid = () => `d${++id}`;
  for (let i = 0; i < 84; i++) {
    const day = addDays(start, i);
    const dip = i >= 28 && i < 42 ? 0.45 : 1;
    const growth = 1 + Math.min(0.25, i / 300);
    let good = 0;
    let bad = 0;
    for (const [vi, v] of vows.entries()) {
      if (v.created > day) continue;
      if (i === 83 && vi > 2) continue; // today is only partly lived
      const p = Math.min(0.97, baseP[v.id] * dip * growth);
      const roll = r();
      if (roll < p) {
        const full = r() < 0.86;
        const k = r();
        if (i >= 84 - THREAD_DAYS && TIMED.has(v.id)) { r(); good++; continue; } // lived on the thread instead
        deeds.push({
          id: nid(), day, at: `${day}T${String(i === 83 ? 6 + Math.floor(r() * 3) : 6 + Math.floor(r() * 15)).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}:00`,
          title: full ? v.title : v.ember, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", minutes: full ? Math.round(v.minutes * (0.8 + r() * 0.5)) : 0,
          vowId: v.id, planned: true, ember: !full, vidya: k < 0.7, shraddha: k < 0.55, upanishad: r() < 0.45,
        });
        good++;
      } else if (dip < 1 && r() < 0.35) {
        deeds.push({ id: nid(), day, at: `${day}T${String(9 + Math.floor(r() * 13)).padStart(2, "0")}:10:00`, title: v.ember, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", minutes: 0, vowId: v.id, planned: true, ember: true });
        good++;
      }
    }
    // unplanned deeds and pleasant indulgences
    const past = i < 83;
    if (r() < 0.25 && past) deeds.push({ id: nid(), day, at: `${day}T18:30:00`, title: pick(r, ["Helped a colleague", "Cooked for family", "Long walk with a friend", "Called my mother"]), kosha: pick(r, ["manas", "ananda", "anna"] as Kosha[]), sphere: "inner", quality: "shreyas", minutes: 30, planned: false, shraddha: true });
    const pPre = i >= 28 && i < 42 ? 0.75 : i >= 77 ? 0.4 : 0.32 - Math.min(0.12, i / 500);
    if (r() < pPre && past && i < 84 - THREAD_DAYS) {
      deeds.push({ id: nid(), day, at: `${day}T${String(20 + Math.floor(r() * 3))}:40:00`, title: pick(r, ["Doom-scrolled", "Late-night series binge", "Junk food", "Skipped workout for the couch"]), kosha: pick(r, ["manas", "anna", "prana"] as Kosha[]), sphere: "outer", quality: "preyas", minutes: 30 + Math.floor(r() * 60), planned: false });
      bad++;
    }
    if (r() < 0.3) {
      const k: Kosha = pick(r, ["manas", "vijnana", "anna"] as Kosha[]);
      intentions.push({ id: `i${i}`, day, title: pick(r, ["Clear the inbox to zero", "Plan the week", "Write the proposal draft", "Fix the bike"]), kosha: k, sphere: "outer", deedId: r() < 0.6 * dip + 0.2 && past ? `x${i}` : undefined });
    }
    if (r() < 0.82 && past) {
      const sleep = Math.round((6 + r() * 2.2 + (dip < 1 ? -0.8 : 0)) * 2) / 2;
      const ahara = Math.max(1, Math.min(5, Math.round(3 + (good - bad * 1.5) / 3 + (r() - 0.5) * 1.4)));
      // clarity tomorrow will follow intake and sleep: we set today's sattva from yesterday's inputs
      const prev = checkins[addDays(day, -1)];
      const sattva = Math.max(8, Math.min(85, 30 + (prev ? (prev.ahara - 3) * 9 + (prev.sleep - 7) * 7 : 0) + good * 3 - bad * 6 + (r() - 0.5) * 18));
      const tamas = Math.max(5, Math.min(70, 30 - (sleep - 7) * 10 + bad * 8 - good * 2 + (r() - 0.5) * 14));
      const rajas = Math.max(5, 100 - sattva - tamas);
      const t = sattva + rajas + tamas;
      const rate = (x: number) => Math.max(1, Math.min(5, Math.round(x)));
      checkins[day] = {
        day, sattva: (100 * sattva) / t, rajas: (100 * rajas) / t, tamas: (100 * tamas) / t,
        horses: rate(2.4 + good / 5 - bad * 1.2 + (r() - 0.5) * 1.4), reins: rate(2.6 + good / 6 - bad + (r() - 0.5) * 1.4), driver: rate(2.9 + good / 7 - bad * 0.6 + (r() - 0.5) * 1.2),
        sleep, ahara, damyata: bad === 0 || r() < 0.3, datta: r() < 0.45, dayadhvam: r() < 0.6,
        witness: r() < 0.4 ? pick(r, ["Noticed the urge to check the phone and let it pass.", "Irritated in the meeting; watched it rise and fall.", "Felt light after the walk.", "Tired, but the ember kept the thread.", "The mind ran ahead to tomorrow all day.", "Quiet joy while cooking."]) : "",
      };
    }
  }
  // resolve sample intention links into real deeds
  for (const it of intentions)
    if (it.deedId) {
      const d: Deed = { id: nid(), day: it.day, at: `${it.day}T15:00:00`, title: it.title, kosha: it.kosha, sphere: it.sphere, quality: "shreyas", minutes: 45, planned: true, vidya: true };
      deeds.push(d);
      it.deedId = d.id;
    }
  const spans = sampleThread(today, vows, seed, now);
  for (const day of Object.keys(checkins)) {
    if (day < addDays(today, -THREAD_DAYS + 1)) continue;
    const m = sleepMinutes(spans, day, now);
    if (m > 0) checkins[day] = { ...checkins[day], sleep: Math.round((m / 60) * 2) / 2 };
  }
  return { v: 1, profile: { birthYear: new Date().getFullYear() - 31, lifespan: 116, onboarded: true }, vows, deeds, intentions, checkins, aims, reviews: [], activities: DEFAULT_ACTIVITIES.map((a) => ({ ...a })), focuses: DEFAULT_FOCUSES.map((f) => ({ ...f })), spans };
}

/** Ten days of continuous time, from 11 pm the night before, up to `now` (the last span stays open). */
function sampleThread(today: string, vows: Vow[], seed: number, now: number): Span[] {
  const r = rng(seed + 1);
  const A = new Map(DEFAULT_ACTIVITIES.map((a) => [a.id, snapOfActivity(a, DEFAULT_FOCUSES)]));
  const V = new Map(vows.map((v) => [v.id, snapOfVow(v)]));
  const a = (id: string) => A.get(id)!;
  const spans: Span[] = [];
  const first = addDays(today, -THREAD_DAYS + 1);
  let t = dayStartMs(first) - 60 * 60000;
  let n = 0;
  let open = false;
  const put = (snap: Snap, minutes: number, extra: Partial<Span> = {}) => {
    if (open) return;
    const end = t + Math.round(minutes) * 60000;
    if (end >= now) {
      spans.push({ id: `s${++n}`, start: t, end: null, ...snap, ...extra });
      open = true;
      return;
    }
    spans.push({ id: `s${++n}`, start: t, end, ...snap, ...extra });
    t = end;
  };
  const between = (lo: number, hi: number) => lo + r() * (hi - lo);
  const vow = (id: string, p: number, mins: number) => {
    if (r() < p) put(V.get(id)!, mins * between(0.85, 1.2), r() < 0.5 ? { vidya: true, shraddha: r() < 0.6, upanishad: r() < 0.5 } : {});
  };
  for (let i = 0; i < THREAD_DAYS && !open; i++) {
    const day = addDays(first, i);
    const weekend = [0, 6].includes(new Date(dayStartMs(day) + 12 * 3600000).getDay());
    const wake = Math.max(dayStartMs(day) + between(6.1, weekend ? 8 : 7) * 3600000, t + 5 * 3600000);
    put(a("k-sleep"), (wake - t) / 60000);
    vow("v-breath", 0.85, 10);
    put(a("k-eat"), between(20, 35));
    if (!weekend) {
      put(a("k-errands"), between(25, 40));
      if (r() < 0.75) vow("v-deep", 1, 90);
      else put(a("k-meet"), between(40, 70));
      put(a("k-meet"), between(30, 60));
      put(a("k-code"), between(60, 120));
      if (r() < 0.3) put(a("k-social"), between(15, 35));
      put(a("k-eat"), between(30, 45));
      put(a("k-code"), between(70, 120));
      put(a(r() < 0.5 ? "k-ideas" : "k-repos"), between(30, 50));
      put(a("k-meet"), between(20, 40));
      put(a("k-errands"), between(25, 45));
    } else {
      put(a("k-chores"), between(40, 80));
      put(a(r() < 0.5 ? "k-motion" : "k-art"), between(60, 150));
      put(a("k-eat"), between(40, 60));
      put(a("k-friends"), between(90, 180));
      // a phone-free afternoon: the thread was stopped, and those hours stay untracked
      if (!open && r() < 0.7) t = Math.min(t + Math.round(between(60, 150)) * 60000, now - 60000);
      put(a("k-play"), between(30, 70));
    }
    if (r() < 0.6) vow("v-move", 1, 30);
    else put(a("k-chores"), between(15, 30));
    put(a("k-family"), between(50, 100));
    put(a("k-eat"), between(30, 45));
    vow("v-read", 0.7, 30);
    if (r() < 0.65) put(a(r() < 0.5 ? "k-tv" : "k-social"), between(30, 110));
    // the evening, until bed somewhere between 10:30 and 11:30 pm
    const bed = dayStartMs(day) + between(22.5, 23.5) * 3600000;
    while (!open && t < bed - 25 * 60000) put(a(pickOf(r, ["k-family", "k-readfun", "k-tv", "k-chores", "k-social", "k-call", "k-play"])), Math.min((bed - t) / 60000, between(30, 90)));
    vow("v-journal", 0.6, 10);
    vow("v-sit", 0.65, 15);
  }
  if (!open) put(a("k-sleep"), 24 * 60);
  return spans;
}
const pickOf = <T,>(r: () => number, xs: T[]): T => xs[Math.floor(r() * xs.length)];
function pick<T>(r: () => number, xs: T[]): T {
  return xs[Math.floor(r() * xs.length)];
}
