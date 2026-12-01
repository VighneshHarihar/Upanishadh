// The Wheel's engine: pure, deterministic math that turns the teachings in ./canon.ts into numbers.
// No browser APIs here, so it is unit-tested directly (tests/wheel.test.ts).
import { KOSHAS, type Kosha, type Boon, type BranchId, SAVANA, type Activity, type Focus, type TimeQuality } from "./canon.ts";
export type { Activity, Focus, TimeQuality } from "./canon.ts";

// ── data model ─────────────────────────────────────────────────────────────────────────────────────
export type Sphere = "outer" | "inner";
export type Quality = "shreyas" | "preyas";

export interface Vow {
  id: string;
  title: string;
  kosha: Kosha;
  sphere: Sphere;
  /** Target days per week, 1–7. */
  cadence: number;
  minutes: number;
  /** The smallest act that keeps the thread (ChU 6.7.5). */
  ember: string;
  why?: string;
  keystone?: boolean;
  created: string;
  archived?: boolean;
  aimId?: string;
}
export interface Deed {
  id: string;
  day: string;
  /** ISO time the deed was logged, for the day ring. */
  at: string;
  title: string;
  kosha: Kosha;
  sphere: Sphere;
  quality: Quality;
  minutes: number;
  vowId?: string;
  /** Intended beforehand (a saṅkalpa or a vow) vs. done on impulse. */
  planned: boolean;
  ember?: boolean;
  vidya?: boolean;
  shraddha?: boolean;
  upanishad?: boolean;
  /** Set on deeds the wheel derives from a span of the thread (never stored): the span's id. */
  span?: string;
}
/**
 * A span of the thread (sūtra, BU 3.7.2): one stretch of continuous time spent on one thing. Spans never overlap:
 * switching ends one exactly where the next begins; stopping leaves the time until the next start untracked.
 * Only the last span may still be open (end = null).
 * Title, sheath and quality are a snapshot taken when the span began, so renaming an activity never rewrites history.
 */
export interface Span {
  id: string;
  /** ms since 1970 (UTC instant). */
  start: number;
  /** null while it is the one thing being done now. */
  end: number | null;
  title: string;
  kosha: Kosha;
  sphere: Sphere;
  quality: TimeQuality;
  activityId?: string;
  /** Doing a vow on the thread keeps it (an ember when shorter than half its minutes). */
  vowId?: string;
  intentionId?: string;
  /** Its measure in minutes, copied from the activity or vow. */
  target?: number;
  rest?: boolean;
  /** Its focus (lakṣya) when it began: the id, and the name as it was then. */
  focusId?: string;
  focus?: string;
  notes?: string;
  vidya?: boolean;
  shraddha?: boolean;
  upanishad?: boolean;
}
export interface Intention {
  id: string;
  day: string;
  title: string;
  kosha: Kosha;
  sphere: Sphere;
  deedId?: string;
}
export interface CheckIn {
  day: string;
  sattva: number;
  rajas: number;
  tamas: number;
  horses: number;
  reins: number;
  driver: number;
  sleep: number;
  /** Purity of intake (food, media, company), 1–5 (ChU 7.26.2). */
  ahara: number;
  damyata: boolean;
  datta: boolean;
  dayadhvam: boolean;
  witness: string;
}
export interface Aim {
  id: string;
  title: string;
  boon: Boon;
  kosha: Kosha;
  why: string;
  /** Target date (day key). */
  by: string;
  metric?: { unit: string; current: number; target: number; growth: number };
  created: string;
  done?: boolean;
}
export interface Review {
  week: string;
  at: string;
  notes: Partial<Record<Kosha, { learned: string; adjust: string }>>;
}
export interface Profile {
  birthYear?: number;
  lifespan: 100 | 116;
  onboarded: boolean;
}
/** When a record last changed on any device; `del` marks a deletion so it can travel to other devices too. */
export interface Stamp {
  at: number;
  del?: 1;
}
export interface WheelState {
  v: 1;
  profile: Profile;
  vows: Vow[];
  deeds: Deed[];
  intentions: Intention[];
  checkins: Record<string, CheckIn>;
  aims: Aim[];
  reviews: Review[];
  /** The activities a day's hours go to (kriyā), besides the vows. */
  activities: Activity[];
  /** Focus labels (lakṣya): what an activity is for. */
  focuses: Focus[];
  /** The thread: continuous spans of time, ordered by start. */
  spans: Span[];
  /** Change stamps per record key ("v:<id>", "d:<id>", "c:<day>", "profile", …), for merging across devices. */
  stamps?: Record<string, Stamp>;
}
export const EMPTY_STATE: WheelState = { v: 1, profile: { lifespan: 116, onboarded: false }, vows: [], deeds: [], intentions: [], checkins: {}, aims: [], reviews: [], activities: [], focuses: [], spans: [] };

// ── constants (see canon formulas) ──────────────────────────────────────────────────────────────────
export const TAU = 21; // impressions fade (days)
export const TAU_D = 180; // character settles (days)
export const SIGMA = 60; // level saturation
export const KAPPA = Math.LN2 / 7; // tapas half-life 7 days
export const EMBER_FLOOR = 100 / 16;
export const MULT = 1.2; // per vidyā / śraddhā / upaniṣad
export const FULL_MULT = MULT ** 3;
export const PREYAS_W = 0.6;

// ── dates (local day keys) ──────────────────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (k: string, n: number) => {
  const d = parseDay(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);
export function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}
/** Monday of the week containing k. */
export const weekStart = (k: string) => addDays(k, -((parseDay(k).getDay() + 6) % 7));
/** The instant of local midnight at the start of day k (DST-safe: the next day is its own midnight, not +24 h). */
export const dayStartMs = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};
export const dayOfMs = (ms: number) => dayKey(new Date(ms));

// ── deeds → potency (ChU 1.1.10) ────────────────────────────────────────────────────────────────────
export const multiplier = (d: Pick<Deed, "vidya" | "shraddha" | "upanishad">) => MULT ** ((d.vidya ? 1 : 0) + (d.shraddha ? 1 : 0) + (d.upanishad ? 1 : 0));
export const base = (minutes: number) => 1 + Math.log(1 + Math.max(0, minutes) / 15);
/** Signed potency: śreyas builds the sheath, preyas erodes it (KaU 1.2.1). */
export function potency(d: Deed): number {
  if (d.quality === "preyas") return -PREYAS_W * base(d.minutes);
  return (d.ember ? 0.5 : base(d.minutes)) * multiplier(d);
}

// ── the thread → deeds (BU 3.7.2, MaiU 6.15) ───────────────────────────────────────────────────────────
/** A span's piece inside one local day: [from, to). An open span runs to `now`. */
export interface Piece {
  span: Span;
  day: string;
  from: number;
  to: number;
  /** The span began on an earlier day / runs on into a later one. */
  fromBefore: boolean;
  intoAfter: boolean;
}
/** Every piece of the thread inside [lo, hi), split at local midnight. */
export function pieces(spans: Span[], lo: number, hi: number, now: number): Piece[] {
  const out: Piece[] = [];
  for (const sp of spans) {
    const end = sp.end ?? Math.max(sp.start, now);
    const a = Math.max(sp.start, lo);
    const b = Math.min(end, hi);
    // the open span is shown even in its first instant; a closed one needs length
    if (b < a || (b === a && (sp.end !== null || a !== sp.start))) continue;
    for (let day = dayOfMs(a); ; day = addDays(day, 1)) {
      const ds = dayStartMs(day);
      const de = dayStartMs(addDays(day, 1));
      if (ds >= b) break;
      const from = Math.max(a, ds);
      const to = Math.min(b, de);
      if (to > from || (to === from && sp.end === null && from === sp.start)) out.push({ span: sp, day, from, to, fromBefore: sp.start < ds, intoAfter: end > de });
    }
  }
  return out;
}
export const dayPieces = (spans: Span[], day: string, now: number) => pieces(spans, dayStartMs(day), dayStartMs(addDays(day, 1)), now);

/**
 * Spans of the good or the pleasant, seen as deeds: one per span per local day, its minutes the time spent.
 * A vow's span shorter than half the vow's minutes counts as its ember (ChU 6.7.5). Sustaining time is not a deed.
 */
export function spanDeeds(spans: Span[], now: number): Deed[] {
  const out: Deed[] = [];
  for (const p of pieces(spans, -Infinity, Infinity, now)) {
    const sp = p.span;
    if (sp.quality === "sustain") continue;
    const minutes = Math.round((p.to - p.from) / 60000);
    if (minutes < 1) continue;
    const ember = Boolean(sp.vowId && sp.target && minutes < sp.target / 2);
    out.push({
      id: `s:${sp.id}:${p.day}`, day: p.day, at: new Date(p.from).toISOString(), title: sp.title, kosha: sp.kosha, sphere: sp.sphere,
      quality: sp.quality, minutes, ...(sp.vowId ? { vowId: sp.vowId } : {}), planned: true, ...(ember ? { ember: true } : {}),
      ...(sp.vidya ? { vidya: true } : {}), ...(sp.shraddha ? { shraddha: true } : {}), ...(sp.upanishad ? { upanishad: true } : {}), span: sp.id,
    });
  }
  return out;
}
const derived = new WeakMap<WheelState, { minute: number; deeds: Deed[] }>();
/** Every deed: the moments you logged plus the good and pleasant spans of the thread (an open span counts up to now). */
export function deedsOf(s: WheelState, now: number = Date.now()): Deed[] {
  if (!s.spans?.length) return s.deeds;
  const minute = Math.floor(now / 60000);
  const c = derived.get(s);
  if (c && c.minute === minute) return c.deeds;
  const deeds = [...s.deeds, ...spanDeeds(s.spans, now)];
  derived.set(s, { minute, deeds });
  return deeds;
}
/** The one open span: what is being done now. */
export const activeSpan = (s: Pick<WheelState, "spans">): Span | null => {
  const last = s.spans?.[s.spans.length - 1];
  return last && last.end === null ? last : null;
};

/** Minutes of rest in the night that ends on the morning of `day`: spans marked rest between 6 pm and 2 pm (ChU 6.8.1). */
export function sleepMinutes(spans: Span[], day: string, now: number): number {
  const lo = dayStartMs(day) - 6 * 3600000;
  const hi = dayStartMs(day) + 14 * 3600000;
  let m = 0;
  for (const p of pieces(spans.filter((x) => x.rest), lo, hi, now)) m += (p.to - p.from) / 60000;
  return m;
}

/** Where the time went (MaiU 6.15): totals over [lo, hi), never past now. */
export interface LedgerRow {
  key: string;
  title: string;
  kosha: Kosha;
  quality: TimeQuality;
  minutes: number;
  target: number;
  spans: number;
}
export interface Ledger {
  lo: number;
  hi: number;
  /** Days in the window that the thread touched. */
  days: number;
  total: number;
  quality: Record<TimeQuality, number>;
  sheath: Record<Kosha, Record<TimeQuality, number>>;
  rows: LedgerRow[];
  /** Minutes per focus (key "" = no focus). */
  focus: Map<string, number>;
  /** Minutes in the window, after the thread began and before now, that no span holds (the thread was stopped). */
  untracked: number;
  /** Mean minutes of sleep per night that has any, and the number of such nights. */
  sleep: { mean: number | null; nights: number };
  /** Share of the good over the good and the pleasant, by time. */
  dhira: number | null;
}
export function ledger(s: Pick<WheelState, "spans" | "activities">, lo: number, hi: number, now: number): Ledger {
  const quality: Record<TimeQuality, number> = { shreyas: 0, preyas: 0, sustain: 0 };
  const sheath = Object.fromEntries(KOSHAS.map((k) => [k, { shreyas: 0, preyas: 0, sustain: 0 }])) as Record<Kosha, Record<TimeQuality, number>>;
  const rows = new Map<string, LedgerRow>();
  const days = new Set<string>();
  let total = 0;
  const acts = new Map((s.activities ?? []).map((a) => [a.id, a]));
  const spans = s.spans ?? [];
  const focus = new Map<string, number>();
  for (const p of pieces(spans, lo, Math.min(hi, now), now)) {
    const m = (p.to - p.from) / 60000;
    const sp = p.span;
    total += m;
    quality[sp.quality] += m;
    sheath[sp.kosha][sp.quality] += m;
    focus.set(sp.focusId ?? "", (focus.get(sp.focusId ?? "") ?? 0) + m);
    days.add(p.day);
    const key = sp.vowId ? `v:${sp.vowId}` : sp.activityId ? `k:${sp.activityId}` : `t:${sp.title}`;
    const a = sp.activityId ? acts.get(sp.activityId) : undefined;
    const row = rows.get(key) ?? { key, title: a?.title ?? sp.title, kosha: sp.kosha, quality: sp.quality, minutes: 0, target: a?.minutes ?? sp.target ?? 0, spans: 0 };
    row.minutes += m;
    row.spans++;
    rows.set(key, row);
  }
  let nights = 0;
  let slept = 0;
  const last = spans[spans.length - 1];
  const stillAsleep = Boolean(last && last.end === null && last.rest);
  for (const day of days) {
    // a night counts once it is over: past 2 pm, or you are up and doing something else
    if (stillAsleep && now < dayStartMs(day) + 14 * 3600000) continue;
    const m = sleepMinutes(spans, day, now);
    if (m > 0) { nights++; slept += m; }
  }
  const sp = quality.shreyas + quality.preyas;
  const from = Math.max(lo, spans[0]?.start ?? Infinity);
  const to = Math.min(hi, now);
  const untracked = to > from ? Math.max(0, (to - from) / 60000 - total) : 0;
  return {
    lo, hi, days: days.size, total, quality, sheath, focus, untracked,
    rows: [...rows.values()].sort((a, b) => b.minutes - a.minutes || a.title.localeCompare(b.title)),
    sleep: { mean: nights ? slept / nights : null, nights }, dhira: sp > 0 ? quality.shreyas / sp : null,
  };
}

export type KoshaVec = Record<Kosha, number>;
export const zeroVec = (): KoshaVec => ({ anna: 0, prana: 0, manas: 0, vijnana: 0, ananda: 0 });

/** Deeds grouped by day. */
export function byDay(deeds: Deed[]): Map<string, Deed[]> {
  const m = new Map<string, Deed[]>();
  for (const d of deeds) {
    const a = m.get(d.day);
    if (a) a.push(d);
    else m.set(d.day, [d]);
  }
  return m;
}

export const firstDay = (s: WheelState, today: string) => {
  let f = today;
  for (const d of deedsOf(s)) if (d.day < f) f = d.day;
  for (const v of s.vows) if (v.created < f) f = v.created;
  for (const k of Object.keys(s.checkins)) if (k < f) f = k;
  return f;
};

// ── becoming: levels per sheath over time (BU 4.4.5) ────────────────────────────────────────────────
export interface LevelPoint {
  day: string;
  level: KoshaVec;
  purnata: number;
  /** Day's signed potency per sheath. */
  p: KoshaVec;
  shreyas: number;
  preyas: number;
}
export const levelOf = (s: number, d: number) => 100 * (1 - Math.exp(-(Math.max(0, s) + Math.max(0, d)) / SIGMA));
/** Geometric mean of the five sheaths (TU 2): neglecting one pulls the whole down. */
export const purnata = (l: KoshaVec) => Math.exp(KOSHAS.reduce((a, k) => a + Math.log(l[k] + 1), 0) / KOSHAS.length) - 1;

export interface Trace {
  points: LevelPoint[];
  S: KoshaVec;
  D: KoshaVec;
}
export function trace(s: WheelState, today: string): Trace {
  const from = firstDay(s, today);
  const days = byDay(deedsOf(s));
  const S = zeroVec();
  const D = zeroVec();
  const decay = Math.exp(-1 / TAU);
  const points: LevelPoint[] = [];
  for (const day of dayRange(from, today)) {
    const p = zeroVec();
    let shreyas = 0;
    let preyas = 0;
    for (const d of days.get(day) ?? []) {
      const x = potency(d);
      p[d.kosha] += x;
      if (x >= 0) shreyas += x;
      else preyas += -x;
    }
    const level = zeroVec();
    for (const k of KOSHAS) {
      S[k] = Math.max(0, S[k] * decay + p[k]);
      D[k] = Math.max(0, D[k] + (S[k] - D[k]) / TAU_D);
      level[k] = levelOf(S[k], D[k]);
    }
    points.push({ day, level, purnata: purnata(level), p, shreyas, preyas });
  }
  return { points, S: { ...S }, D: { ...D } };
}

// ── tapas: heat, ember, mastery (PU 1.2, ChU 6.7, PU 6.6) ───────────────────────────────────────────
export interface VowStat {
  vow: Vow;
  heat: number;
  heatSeries: number[];
  mastery: number;
  kala: number;
  streak: number;
  keptToday: boolean;
  kept28: number;
  /** Bayesian daily probability of keeping it (Beta(1,1) prior … smoothed). */
  pHat: number;
  avgMinutes: number;
  avgMult: number;
  fatigue: boolean;
  lit: boolean;
}
export function vowStats(s: WheelState, vow: Vow, today: string): VowStat {
  const kept = new Map<string, Deed>();
  const mins: number[] = [];
  const mults: number[] = [];
  for (const d of deedsOf(s))
    if (d.vowId === vow.id && d.quality === "shreyas") {
      const prev = kept.get(d.day);
      if (!prev || (prev.ember && !d.ember)) kept.set(d.day, d);
      if (!d.ember) mins.push(d.minutes);
      mults.push(multiplier(d));
    }
  const from = vow.created < today ? vow.created : today;
  const pTarget = Math.min(1, Math.max(1, vow.cadence) / 7);
  const a = Math.exp(-KAPPA);
  const mDecay = Math.exp(-Math.LN2 / 120);
  let heat = 0;
  let n = 0;
  let lit = false;
  const heatSeries: number[] = [];
  for (const day of dayRange(from, today)) {
    const d = kept.get(day);
    const done = d ? (d.ember ? 0.5 : 1) : 0;
    if (done) lit = true;
    heat = Math.min(100, heat * a + (1 - a) * 100 * (done / pTarget));
    if (lit) heat = Math.max(heat, EMBER_FLOOR);
    n = n * mDecay + done;
    heatSeries.push(heat);
  }
  // streak (an ember keeps it), counting back from today; today not yet kept does not break it
  let streak = 0;
  for (let k = kept.has(today) ? today : addDays(today, -1); kept.has(k); k = addDays(k, -1)) streak++;
  const span = Math.min(28, daysBetween(from, today) + 1);
  let kept28 = 0;
  for (let i = 0; i < span; i++) if (kept.has(addDays(today, -i))) kept28++;
  const pHat = Math.min(1, (kept28 + 0.5) / (span + 1));
  const mastery = 1 - Math.exp(-n / 30);
  const L = heatSeries.length;
  const weekly = [L - 1, L - 8, L - 15, L - 22].map((i) => heatSeries[i] ?? 0);
  const fatigue = vow.minutes > 45 && L > 22 && weekly[0] < weekly[1] && weekly[1] < weekly[2] && weekly[2] < weekly[3];
  return {
    vow, heat, heatSeries, mastery, kala: Math.min(16, Math.ceil(16 * mastery)), streak, keptToday: kept.has(today), kept28, pHat,
    avgMinutes: mins.length ? mins.reduce((x, y) => x + y, 0) / mins.length : vow.minutes,
    avgMult: mults.length ? mults.reduce((x, y) => x + y, 0) / mults.length : MULT,
    fatigue, lit,
  };
}

// ── indices for one day ─────────────────────────────────────────────────────────────────────────────
export interface Indices {
  purnata: number;
  level: KoshaVec;
  /** KaU 1.3: null until there is something to follow through on. */
  sarathi: number | null;
  followThrough: number | null;
  chariot: number | null;
  /** KaU 1.2.2 */
  dhira: number | null;
  /** IU 11 */
  balance: number | null;
  outer: number;
  inner: number;
  /** ChU 7.21 */
  nishtha: number;
  heat: number | null;
  funnel: { aims: number; intended: number; done: number; impulse: number; preyas: number };
}
const within = (day: string, today: string, n: number) => day <= today && daysBetween(day, today) < n;

export function indices(s: WheelState, today: string, tr: Trace = trace(s, today)): Indices {
  const last = tr.points[tr.points.length - 1];
  const level = last?.level ?? zeroVec();
  const vows = s.vows.filter((v) => !v.archived);
  const recent = deedsOf(s).filter((d) => within(d.day, today, 7));

  // follow-through: vow-days kept (capped at cadence) + intentions done, over what was intended
  let intended = 0;
  let done = 0;
  for (const v of vows) {
    const activeDays = Math.min(7, daysBetween(v.created, today) + 1);
    if (activeDays <= 0) continue;
    const expect = (Math.min(7, v.cadence) * activeDays) / 7;
    const kept = new Set(recent.filter((d) => d.vowId === v.id && d.quality === "shreyas").map((d) => d.day)).size;
    intended += expect;
    done += Math.min(kept, expect);
  }
  const ints = s.intentions.filter((i) => within(i.day, today, 7));
  intended += ints.length;
  done += ints.filter((i) => i.deedId).length;
  const followThrough = intended > 0 ? Math.min(1, done / intended) : null;

  const cis = Object.values(s.checkins).filter((c) => within(c.day, today, 7));
  const chariot = cis.length ? (cis.reduce((a, c) => a + (c.horses + c.reins + c.driver) / 3, 0) / cis.length - 1) / 4 : null;
  const sarathi = followThrough === null ? null : 100 * Math.pow(followThrough, chariot === null ? 1 : 0.6) * (chariot === null ? 1 : Math.pow(Math.max(0.01, chariot), 0.4));

  let sh = 0;
  let pr = 0;
  for (const d of recent) {
    const x = potency(d);
    if (x >= 0) sh += x;
    else pr += -x;
  }
  const dhira = sh + pr > 0 ? sh / (sh + pr) : null;

  let O = 0;
  let I = 0;
  for (const d of deedsOf(s))
    if (within(d.day, today, 14) && d.quality === "shreyas") {
      if (d.sphere === "outer") O += potency(d);
      else I += potency(d);
    }
  const balance = O + I > 0 ? (2 * O * I) / (O * O + I * I) : null;

  const span = Math.min(21, daysBetween(firstDay(s, today), today) + 1);
  const good = new Set(deedsOf(s).filter((d) => within(d.day, today, span) && d.quality === "shreyas").map((d) => d.day)).size;
  const nishtha = span > 0 ? good / span : 0;

  const stats = vows.map((v) => vowStats(s, v, today));
  const heat = stats.length ? stats.reduce((a, x) => a + x.heat, 0) / stats.length : null;

  const funnel = {
    aims: s.aims.filter((a) => !a.done).length,
    intended: Math.round(intended),
    done: Math.round(done),
    impulse: recent.filter((d) => !d.planned && d.quality === "shreyas").length,
    preyas: recent.filter((d) => d.quality === "preyas").length,
  };
  return { purnata: last?.purnata ?? 0, level, sarathi, followThrough, chariot, dhira, balance, outer: O, inner: I, nishtha, heat, funnel };
}

// ── statistics ──────────────────────────────────────────────────────────────────────────────────────
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  let mx = 0, my = 0;
  for (let i = 0; i < n; i++) { mx += xs[i]; my += ys[i]; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx, b = ys[i] - my;
    sxy += a * b; sxx += a * a; syy += b * b;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}
export interface Insight {
  id: string;
  label: string;
  r: number;
  n: number;
}
/** Personal correlations with next-day clarity (sattva), ChU 7.26.2. */
export function insights(s: WheelState, today: string): Insight[] {
  const days = byDay(deedsOf(s));
  const vars: { id: string; label: string; get: (c: CheckIn, day: string) => number }[] = [
    { id: "ahara", label: "Pure intake today → clarity tomorrow", get: (c) => c.ahara },
    { id: "sleep", label: "Hours of sleep → clarity next day", get: (c) => c.sleep },
    { id: "shreyas", label: "Good deeds today → clarity tomorrow", get: (_c, d) => (days.get(d) ?? []).reduce((a, x) => a + Math.max(0, potency(x)), 0) },
    { id: "preyas", label: "Pleasant indulgence today → clarity tomorrow", get: (_c, d) => (days.get(d) ?? []).reduce((a, x) => a + Math.max(0, -potency(x)), 0) },
    { id: "reins", label: "Steady reins (mind) → clarity tomorrow", get: (c) => c.reins },
  ];
  const out: Insight[] = [];
  for (const v of vars) {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const c of Object.values(s.checkins)) {
      const next = s.checkins[addDays(c.day, 1)];
      if (!next || next.day > today) continue;
      xs.push(v.get(c, c.day));
      ys.push(next.sattva);
    }
    const r = xs.length >= 7 ? pearson(xs, ys) : null;
    if (r !== null) out.push({ id: v.id, label: v.label, r, n: xs.length });
  }
  return out.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
}

// ── guṇas (MaiU 5.5) ───────────────────────────────────────────────────────────────────────────────
export function normalizeGuna(sattva: number, rajas: number, tamas: number) {
  const t = Math.max(1e-9, sattva + rajas + tamas);
  return { sattva: (100 * sattva) / t, rajas: (100 * rajas) / t, tamas: (100 * tamas) / t };
}
export function gunaAdvice(c: Pick<CheckIn, "sattva" | "rajas" | "tamas">): { dominant: "sattva" | "rajas" | "tamas"; text: string } {
  const dominant = c.tamas >= c.rajas && c.tamas >= c.sattva ? "tamas" : c.rajas >= c.sattva ? "rajas" : "sattva";
  const text = {
    tamas: "Tamas is heavy today. The text's order is that inertia, impelled, becomes drive: do one small physical thing now, such as a walk, a cold splash or the ember of a vow.",
    rajas: "Rajas is high: drive and restlessness. Impelled, drive becomes clarity: slow down, single-task, breathe, and finish one thing before starting another.",
    sattva: "Sattva leads: a clear mind. Clarity, impelled, flows as essence (rasa): use it for your deepest work, for creation, or to give.",
  }[dominant];
  return { dominant, text };
}

// ── cycles of time (PU 1.9–13, ChU 3.16) ───────────────────────────────────────────────────────────
export const SYNODIC = 29.530588853;
/** Moon age in days from a known new moon (2000-01-06 18:14 UTC). */
export function moon(date: Date) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const age = (((jd - 2451550.26) % SYNODIC) + SYNODIC) % SYNODIC;
  const tithi = Math.min(30, Math.floor(age / (SYNODIC / 30)) + 1);
  const paksha = tithi <= 15 ? "shukla" : "krishna";
  const illum = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
  return { age, tithi, paksha: paksha as "shukla" | "krishna", illum, frac: age / SYNODIC };
}
/** Position in the solar year from the December solstice; first half is the northern course (uttarāyaṇa). */
export function solar(date: Date) {
  const y = date.getMonth() === 11 && date.getDate() >= 21 ? date.getFullYear() : date.getFullYear() - 1;
  const start = new Date(y, 11, 21, 12);
  const end = new Date(y + 1, 11, 21, 12);
  const frac = (date.getTime() - start.getTime()) / (end.getTime() - start.getTime());
  return { frac, ayana: (frac < 0.5 ? "uttara" : "dakshina") as "uttara" | "dakshina" };
}
export function life(profile: Profile, date: Date) {
  if (!profile.birthYear) return null;
  const age = date.getFullYear() - profile.birthYear + (date.getMonth() + 0.5) / 12 - 0.5;
  const span = profile.lifespan;
  const savana = SAVANA.find((s) => age >= s.from && age < s.to) ?? SAVANA[SAVANA.length - 1];
  const weeksLived = Math.max(0, Math.round(age * 52.18));
  const weeksLeft = Math.max(0, Math.round((span - age) * 52.18));
  return { age, span, savana, weeksLived, weeksLeft, frac: Math.min(1, Math.max(0, age / span)) };
}

// ── branches: Monte Carlo of possible futures (PU 1.9–10, ChU 5.10) ────────────────────────────────
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export interface WhatIf {
  kosha: Kosha;
  minutes: number;
  cadence: number;
  /** Cut in pleasant indulgence, 0–1. */
  cutPreyas: number;
  title: string;
}
export interface SimVow {
  id: string;
  kosha: Kosha;
  pHat: number;
  pTarget: number;
  pot: number;
  mult: number;
  keystone: boolean;
}
export interface SimInput {
  S: KoshaVec;
  D: KoshaVec;
  vows: SimVow[];
  /** Mean daily potency from deeds outside vows (good) and pleasant indulgence, per sheath. */
  extra: KoshaVec;
  preyas: KoshaVec;
}
export function simInput(s: WheelState, today: string, tr: Trace = trace(s, today)): SimInput {
  const vows = s.vows.filter((v) => !v.archived).map((v) => {
    const st = vowStats(s, v, today);
    return { id: v.id, kosha: v.kosha, pHat: st.pHat, pTarget: Math.min(1, v.cadence / 7), pot: base(st.avgMinutes), mult: st.avgMult, keystone: Boolean(v.keystone) };
  });
  const extra = zeroVec();
  const preyas = zeroVec();
  const span = Math.max(1, Math.min(28, daysBetween(firstDay(s, today), today) + 1));
  for (const d of deedsOf(s))
    if (within(d.day, today, span)) {
      const x = potency(d);
      if (x < 0) preyas[d.kosha] += -x / span;
      else if (!d.vowId) extra[d.kosha] += x / span;
    }
  return { S: { ...tr.S }, D: { ...tr.D }, vows, extra, preyas };
}

export interface Band {
  t: number;
  p10: number;
  p50: number;
  p90: number;
}
export interface BranchResult {
  id: BranchId;
  bands: Band[];
  /** Median level per sheath at the horizon. */
  end: KoshaVec;
  endPurnata: number;
}
function pAt(branch: BranchId, v: SimVow, t: number) {
  if (branch === "uttara") return v.pHat + (Math.max(v.pTarget, v.pHat) - v.pHat) * (1 - Math.exp(-t / 66));
  if (branch === "tritiya") return v.pHat * (0.3 + 0.7 * Math.exp(-t / 120));
  return v.pHat;
}
export function simulate(input: SimInput, branch: BranchId, horizon: number, opts: { runs?: number; seed?: number; whatIf?: WhatIf } = {}): BranchResult {
  const runs = opts.runs ?? (horizon > 400 ? 120 : 300);
  const rand = rng(opts.seed ?? 7);
  const step = horizon <= 120 ? 1 : horizon <= 400 ? 3 : 7;
  const samples = Math.floor(horizon / step) + 1;
  const pur: Float64Array[] = Array.from({ length: samples }, () => new Float64Array(runs));
  const endLv: Record<Kosha, Float64Array> = { anna: new Float64Array(runs), prana: new Float64Array(runs), manas: new Float64Array(runs), vijnana: new Float64Array(runs), ananda: new Float64Array(runs) };
  const decay = Math.exp(-1 / TAU);
  const w = opts.whatIf;
  const vows: SimVow[] = [...input.vows];
  if (branch === "custom" && w) vows.push({ id: "__whatif", kosha: w.kosha, pHat: 0, pTarget: Math.min(1, w.cadence / 7), pot: base(w.minutes), mult: MULT, keystone: false });
  const ks = vows.find((v) => v.keystone);
  for (let r = 0; r < runs; r++) {
    const S = { ...input.S };
    const D = { ...input.D };
    for (let t = 0; t <= horizon; t++) {
      if (t > 0) {
        const p = zeroVec();
        let keyDone = false;
        if (ks) {
          keyDone = rand() < Math.min(1, pAt(branch, ks, t));
          if (keyDone) p[ks.kosha] += ks.pot * (branch === "uttara" ? ks.mult + (FULL_MULT - ks.mult) * (1 - Math.exp(-t / 66)) : ks.mult);
        }
        for (const v of vows) {
          if (v === ks) continue;
          let pr = v.id === "__whatif" ? v.pTarget * (0.5 + 0.5 * (1 - Math.exp(-t / 21))) : pAt(branch, v, t);
          if (keyDone) pr *= 1.1;
          if (rand() < Math.min(1, pr)) p[v.kosha] += v.pot * (branch === "uttara" ? v.mult + (FULL_MULT - v.mult) * (1 - Math.exp(-t / 66)) : v.mult);
        }
        const preyasF = branch === "uttara" ? Math.exp(-t / 90) : branch === "tritiya" ? Math.min(1.6, 1 + t / 300) : branch === "custom" && w ? 1 - w.cutPreyas : 1;
        const extraF = branch === "tritiya" ? 0.3 + 0.7 * Math.exp(-t / 120) : 1;
        for (const k of KOSHAS) {
          // daily noise on the background deeds: ±50%
          const noise = 0.5 + rand();
          p[k] += input.extra[k] * extraF * noise - input.preyas[k] * preyasF * noise;
          S[k] = Math.max(0, S[k] * decay + p[k]);
          D[k] = Math.max(0, D[k] + (S[k] - D[k]) / TAU_D);
        }
      }
      if (t % step === 0) {
        const lv = zeroVec();
        for (const k of KOSHAS) lv[k] = levelOf(S[k], D[k]);
        pur[t / step][r] = purnata(lv);
        if (t + step > horizon) for (const k of KOSHAS) endLv[k][r] = lv[k];
      }
    }
  }
  const q = (a: Float64Array, f: number) => {
    const s = Array.from(a).sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.floor(f * (s.length - 1)))];
  };
  const bands = pur.map((a, i) => ({ t: i * step, p10: q(a, 0.1), p50: q(a, 0.5), p90: q(a, 0.9) }));
  const end = zeroVec();
  for (const k of KOSHAS) end[k] = q(endLv[k], 0.5);
  return { id: branch, bands, end, endPurnata: bands[bands.length - 1].p50 };
}

/** The banyan in the seed (ChU 6.12.2): where each sheath converges, and how long to 90% of it. */
export function ceilings(input: SimInput, branch: "uttara" | "dakshina" = "uttara") {
  const out = {} as Record<Kosha, { now: number; ceiling: number; days90: number | null }>;
  for (const k of KOSHAS) {
    let E = input.extra[k] - input.preyas[k] * (branch === "uttara" ? 0 : 1);
    for (const v of input.vows) if (v.kosha === k) E += (branch === "uttara" ? Math.max(v.pTarget, v.pHat) * FULL_MULT : v.pHat * v.mult) * v.pot;
    const Sstar = Math.max(0, E) / (1 - Math.exp(-1 / TAU));
    const ceiling = levelOf(Sstar, Sstar);
    const now = levelOf(input.S[k], input.D[k]);
    // deterministic iteration of the mean dynamics
    let S = input.S[k];
    let D = input.D[k];
    let days90: number | null = null;
    const decay = Math.exp(-1 / TAU);
    if (now >= 0.9 * ceiling) days90 = 0;
    else
      for (let t = 1; t <= 3650; t++) {
        S = Math.max(0, S * decay + Math.max(0, E));
        D = D + (S - D) / TAU_D;
        if (levelOf(S, D) >= 0.9 * ceiling) { days90 = t; break; }
      }
    out[k] = { now, ceiling, days90 };
  }
  return out;
}

/** Satyakāma's herd (ChU 4.4.5): periods to reach a target by compounding growth g per week. */
export function weeksToTarget(current: number, target: number, growth: number): number | null {
  if (current <= 0 || target <= current) return target <= current ? 0 : null;
  if (growth <= 0) return null;
  return Math.log(target / current) / Math.log(1 + growth);
}

// ── the offline charioteer: rule-based guidance with its source ────────────────────────────────────
export interface Advice {
  id: string;
  text: string;
  ref: string;
  weight: number;
}
export function advise(s: WheelState, today: string, ix: Indices = indices(s, today)): Advice[] {
  const out: Advice[] = [];
  const vows = s.vows.filter((v) => !v.archived);
  const stats = vows.map((v) => vowStats(s, v, today));
  const todayInt = s.intentions.filter((i) => i.day === today);
  const todayDeeds = deedsOf(s).filter((d) => d.day === today);
  if (!vows.length) out.push({ id: "start", text: "Begin with one vow in the sheath you neglect most. A wheel turns from the hub outwards.", ref: "ChU_7.15.1", weight: 10 });
  if (vows.length && !todayInt.length && !todayDeeds.length) out.push({ id: "arise", text: "Arise, awake: set today's saṅkalpa before the day sets it for you. Pick your keystone first.", ref: "KaU_1.3.14", weight: 6 });
  const key = stats.find((x) => x.vow.keystone);
  if (key && !key.keptToday) out.push({ id: "keystone", text: `Keep your one vow first: “${key.vow.title}”. Even its ember (“${key.vow.ember}”) keeps the breath of the practice going.`, ref: "BU_1.5.23", weight: 7 });
  const cold = stats.filter((x) => x.lit && x.heat < 30 && !x.keptToday).sort((a, b) => a.heat - b.heat)[0];
  if (cold) out.push({ id: "ember", text: `“${cold.vow.title}” has cooled to ${Math.round(cold.heat)}°. Don't restart big: do the ember today (“${cold.vow.ember}”). One firefly-sized ember is enough to blaze again.`, ref: "ChU_6.7.5", weight: 8 });
  const fat = stats.find((x) => x.fatigue);
  if (fat) out.push({ id: "fatigue", text: `“${fat.vow.title}” has lost heat three weeks running at ${fat.vow.minutes} min. Fatigue takes whatever does not breathe: halve it until it is effortless again.`, ref: "BU_1.5.21", weight: 7 });
  if (deedsOf(s).length >= 5) {
    const lv = ix.level;
    const sorted = [...KOSHAS].sort((a, b) => lv[a] - lv[b]);
    const lo = sorted[0], hi = sorted[sorted.length - 1];
    if (lv[hi] - lv[lo] > 30) out.push({ id: "kosha", text: `Your ${KOSHA_NAME[lo]} sheath (${Math.round(lv[lo])}) lags far behind ${KOSHA_NAME[hi]} (${Math.round(lv[hi])}). Wholeness is a product, not a sum: one deed for ${KOSHA_NAME[lo]} lifts you more than another for ${KOSHA_NAME[hi]}.`, ref: "TU_2.2", weight: 6 });
  }
  if (ix.balance !== null && ix.balance < 0.6) {
    const lack = ix.outer > ix.inner ? "inner (vidyā): reflection, meditation, meaning" : "outer (avidyā): work, body, the world";
    out.push({ id: "balance", text: `You are leaning to one side. Add something ${lack}. Both together cross over.`, ref: "IU_11", weight: 5 });
  }
  if (ix.dhira !== null && ix.dhira < 0.65) out.push({ id: "dhira", text: `Only ${Math.round(ix.dhira * 100)}% of this week's potency was the good; the pleasant took the rest. Name one pleasant thing you will replace tomorrow, and with what.`, ref: "KaU_1.2.2", weight: 6 });
  if (ix.followThrough !== null && ix.followThrough < 0.5) out.push({ id: "reins", text: `You kept ${Math.round(ix.followThrough * 100)}% of what you intended this week. Shorten the reins: fewer intentions, kept fully, train the horses better than many dropped.`, ref: "KaU_1.3.6", weight: 6 });
  const ci = s.checkins[today] ?? s.checkins[addDays(today, -1)];
  if (ci) {
    const g = gunaAdvice(ci);
    out.push({ id: "guna", text: g.text, ref: "MaiU_5.5", weight: 4 });
  }
  const week = Object.values(s.checkins).filter((c) => within(c.day, today, 7));
  if (week.length >= 3) {
    const tally = { damyata: 0, datta: 0, dayadhvam: 0 };
    for (const c of week) { if (c.damyata) tally.damyata++; if (c.datta) tally.datta++; if (c.dayadhvam) tally.dayadhvam++; }
    const low = (Object.keys(tally) as (keyof typeof tally)[]).sort((a, b) => tally[a] - tally[b])[0];
    if (tally[low] <= week.length / 3) out.push({ id: "da", text: `Of the thunder's three Da's, “${{ damyata: "dāmyata, restrain", datta: "datta, give", dayadhvam: "dayadhvam, be compassionate" }[low]}” is the one you kept least this week.`, ref: "BU_5.2.3", weight: 3 });
  }
  const unstrung = s.aims.find((a) => !a.done && !vows.some((v) => v.aimId === a.id));
  if (unstrung) out.push({ id: "bow", text: `Your aim “${unstrung.title}” has no vow serving it: an arrow without a bow. Link or create one practice for it.`, ref: "MuU_2.2.3", weight: 5 });
  const ins = insights(s, today)[0];
  if (ins && Math.abs(ins.r) >= 0.4) out.push({ id: "insight", text: `From your own ${ins.n} days: ${ins.label.toLowerCase()} (r = ${ins.r.toFixed(2)}). ${ins.r > 0 ? "Protect it." : "Watch it."}`, ref: "ChU_7.26.2", weight: 5 });
  if (ix.nishtha >= 0.8 && deedsOf(s).length > 20) out.push({ id: "nishtha", text: `Steadfast: you acted for the good on ${Math.round(ix.nishtha * 21)} of the last 21 days. Steadiness was made by those actions, not before them.`, ref: "ChU_7.21.1", weight: 3 });
  // the thread of time (BU 3.7.2, MaiU 6.15, ChU 6.8.1)
  const spans = s.spans ?? [];
  if (vows.length && !spans.length) out.push({ id: "thread", text: "Begin the thread: tell the wheel what you are doing right now. From then on every hour is strung on it, and switching is one tap.", ref: "BU_3.7.2", weight: 4 });
  if (spans.length) {
    const now = Math.min(Date.now(), dayStartMs(addDays(today, 1)));
    const slept = sleepMinutes(spans, today, now);
    const trackedNight = spans[0].start <= dayStartMs(today) - 6 * 3600000;
    const asleep = Boolean(activeSpan(s)?.rest);
    if (trackedNight && !asleep && slept > 0 && slept < 6 * 60) out.push({ id: "sleep", text: `Last night's thread holds only ${(slept / 60).toFixed(1)} h of sleep. The tired hawk folds its wings and flies to its nest: guard tonight's rest before adding any vow.`, ref: "BU_4.3.19", weight: 7 });
    const wk = ledger(s, dayStartMs(addDays(today, -6)), dayStartMs(addDays(today, 1)), now);
    const perDay = wk.days ? wk.quality.preyas / wk.days : 0;
    if (wk.days >= 3 && perDay >= 120) {
      const top = wk.rows.find((r) => r.quality === "preyas");
      out.push({ id: "preyas-time", text: `Time cooks all beings: about ${(perDay / 60).toFixed(1)} h a day this week went to the pleasant${top ? `, most of it to “${top.title}”` : ""}. Give one of those hours to a vow, and begin it on the thread when the urge comes.`, ref: "MaiU_6.15", weight: 6 });
    }
    const act = activeSpan(s);
    if (act?.target && act.quality === "preyas" && Date.now() - act.start > 2 * act.target * 60000) out.push({ id: "overrun", text: `“${act.title}” has run past twice its measure. The arrow is hit only by one who is not careless: switch now.`, ref: "MuU_2.2.4", weight: 8 });
  }
  return out.sort((a, b) => b.weight - a.weight);
}
const KOSHA_NAME: Record<Kosha, string> = { anna: "Body", prana: "Energy", manas: "Mind", vijnana: "Intellect", ananda: "Bliss" };

/** A compact text summary of the state for the AI charioteer. */
export function summarize(s: WheelState, today: string): string {
  const tr = trace(s, today);
  const ix = indices(s, today, tr);
  const lines: string[] = [];
  const f = (x: number | null, p = true) => (x === null ? "n/a" : p ? `${Math.round(x * 100)}%` : `${Math.round(x)}`);
  lines.push(`Today: ${today}. Wholeness (Pūrṇatā) ${Math.round(ix.purnata)}/100.`);
  lines.push(`Sheath levels: ${KOSHAS.map((k) => `${KOSHA_NAME[k]} ${Math.round(ix.level[k])}`).join(", ")}.`);
  lines.push(`Sārathi (follow-through × chariot) ${f(ix.sarathi, false)}; follow-through ${f(ix.followThrough)}; Dhīra (share of the good) ${f(ix.dhira)}; inner/outer balance ${ix.balance === null ? "n/a" : ix.balance.toFixed(2)}; steadfastness ${f(ix.nishtha)}.`);
  lines.push(`Funnel this week: ${ix.funnel.aims} open aims → ${ix.funnel.intended} intended → ${ix.funnel.done} done; ${ix.funnel.impulse} unplanned good deeds; ${ix.funnel.preyas} pleasant indulgences.`);
  const vows = s.vows.filter((v) => !v.archived);
  if (vows.length) {
    lines.push("Vows:");
    for (const v of vows) {
      const st = vowStats(s, v, today);
      lines.push(`- ${v.keystone ? "[keystone] " : ""}${v.title} (${KOSHA_NAME[v.kosha]}, ${v.cadence}/wk, ${v.minutes} min; ember: ${v.ember}) heat ${Math.round(st.heat)}, mastery ${st.kala}/16, streak ${st.streak}, kept ${st.kept28}/28d${st.fatigue ? ", FATIGUE" : ""}`);
    }
  }
  if (s.aims.length) {
    lines.push("Aims:");
    for (const a of s.aims.filter((x) => !x.done)) lines.push(`- [${a.boon}] ${a.title} by ${a.by}${a.metric ? ` (${a.metric.current} → ${a.metric.target} ${a.metric.unit})` : ""}: ${a.why}`);
  }
  const cis = Object.values(s.checkins).filter((c) => within(c.day, today, 7)).sort((a, b) => a.day.localeCompare(b.day));
  if (cis.length) {
    lines.push("Recent check-ins (sattva/rajas/tamas, horses/reins/driver 1-5, sleep h, intake 1-5, witness):");
    for (const c of cis) lines.push(`- ${c.day}: ${Math.round(c.sattva)}/${Math.round(c.rajas)}/${Math.round(c.tamas)}, ${c.horses}/${c.reins}/${c.driver}, ${c.sleep}h, intake ${c.ahara}${c.witness ? `, “${c.witness.slice(0, 160)}”` : ""}`);
  }
  const recent = s.deeds.filter((d) => within(d.day, today, 3)).slice(-20);
  if (recent.length) {
    lines.push("Moments logged (deeds outside the thread), last 3 days:");
    for (const d of recent) lines.push(`- ${d.day} ${d.quality === "preyas" ? "(pleasant) " : ""}${d.title} [${KOSHA_NAME[d.kosha]}${d.minutes ? `, ${d.minutes} min` : ""}${d.ember ? ", ember" : ""}]`);
  }
  const ins = insights(s, today).filter((i) => Math.abs(i.r) >= 0.3);
  if (ins.length) lines.push(`Personal correlations: ${ins.map((i) => `${i.label} r=${i.r.toFixed(2)} (n=${i.n})`).join("; ")}.`);
  const lf = life(s.profile, parseDay(today));
  if (lf) lines.push(`Life: age ${Math.floor(lf.age)}, in the ${lf.savana.en} (${lf.savana.iast}); about ${lf.weeksLeft} weeks remain of a ${lf.span}-year span.`);
  lines.push(...threadSummary(s, today));
  return lines.join("\n");
}

const hrs = (m: number) => `${(m / 60).toFixed(1)} h`;
/** The thread, for the AI charioteer: what is being done now, today's hours, and the last 7 days. */
export function threadSummary(s: WheelState, today: string, now: number = Date.now()): string[] {
  const spans = s.spans ?? [];
  if (!spans.length) return ["The thread (continuous time log): not begun yet."];
  const lines: string[] = ["The thread (continuous time log; every minute belongs to one span; good / sustaining / pleasant):"];
  const end = Math.min(now, dayStartMs(addDays(today, 1)));
  const act = activeSpan(s);
  if (act && dayOfMs(now) === today) lines.push(`- Now: “${act.title}” (${KOSHA_NAME[act.kosha]}, ${act.quality}${act.focus ? `, focus ${act.focus}` : ""}) for ${Math.round((now - act.start) / 60000)} min${act.target ? ` of a ${act.target}-min measure` : ""}.`);
  else if (!act && spans.at(-1)?.end) lines.push(`- The thread is stopped (untracked) since ${new Date(spans.at(-1)!.end!).toISOString()}.`);
  const day = ledger(s, dayStartMs(today), end, now);
  if (day.total > 0) lines.push(`- Today so far: ${hrs(day.total)} accounted (good ${hrs(day.quality.shreyas)}, sustaining ${hrs(day.quality.sustain)}, pleasant ${hrs(day.quality.preyas)}); ${KOSHAS.filter((k) => Object.values(day.sheath[k]).some((x) => x > 0)).map((k) => `${KOSHA_NAME[k]} ${hrs(day.sheath[k].shreyas + day.sheath[k].sustain + day.sheath[k].preyas)}`).join(", ")}.`);
  const wk = ledger(s, dayStartMs(addDays(today, -6)), end, now);
  if (wk.days) {
    lines.push(`- Last 7 days, per day: good ${hrs(wk.quality.shreyas / wk.days)}, sustaining ${hrs(wk.quality.sustain / wk.days)}, pleasant ${hrs(wk.quality.preyas / wk.days)}; Dhīra by time ${wk.dhira === null ? "n/a" : `${Math.round(wk.dhira * 100)}%`}; sleep ${wk.sleep.mean === null ? "not tracked" : `${hrs(wk.sleep.mean)} a night`}.`);
    if (wk.untracked > 60) lines.push(`- Untracked (thread stopped): ${hrs(wk.untracked / wk.days)} a day.`);
    lines.push(`- Top activities (7 days, per day vs measure): ${wk.rows.slice(0, 8).map((r) => `${r.title} ${Math.round(r.minutes / wk.days)} min${r.target ? `/${r.target}` : ""} (${r.quality})`).join("; ")}.`);
  }
  return lines;
}
