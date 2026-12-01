// The thread (sūtra, BU 3.7.2): time, one span after another. Spans never overlap and at most one is open (the last:
// what is being done now). Switching ends the last span at the very instant the next begins (end = next start). You
// may also stop: then the time until you begin again is untracked, a gap the watching bird kept (MuU 3.1.1).
// Every operation here is pure: it takes the spans and returns new spans, and throws ThreadError rather than ever
// returning an overlap. Retroactive edits (move a boundary, split, paint in a missed block, remove) keep the record
// true (TU 1.11: speak the truth, also about yesterday).
import { KOSHA, type Activity, type Focus, type Kosha } from "./canon.ts";
import type { Intention, Span, Vow } from "./engine.ts";

export class ThreadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThreadError";
  }
}

/** What a span records about the thing being done (a snapshot: later renames never rewrite it). */
export type Snap = Pick<Span, "title" | "kosha" | "sphere" | "quality"> & Partial<Pick<Span, "activityId" | "vowId" | "intentionId" | "target" | "rest" | "focusId" | "focus">>;

export const snapOfActivity = (a: Activity, focuses: Focus[] = []): Snap => {
  const f = a.focusId ? focuses.find((x) => x.id === a.focusId) : undefined;
  return {
    title: a.title, kosha: a.kosha, sphere: a.sphere, quality: a.quality, activityId: a.id, ...(a.minutes ? { target: a.minutes } : {}), ...(a.rest ? { rest: true } : {}),
    ...(f ? { focusId: f.id, focus: f.title } : {}),
  };
};
export const snapOfVow = (v: Vow): Snap => ({ title: v.title, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", vowId: v.id, ...(v.minutes ? { target: v.minutes } : {}) });
export const snapOfIntention = (i: Intention): Snap => ({ title: i.title, kosha: i.kosha, sphere: i.sphere, quality: "shreyas", intentionId: i.id });
/** Before anything is named: awake, unaccounted (ChronoLog's "Unspecified"). */
export const unnamed = (kosha: Kosha = "prana"): Snap => ({ title: "Awake, unnamed", kosha, sphere: KOSHA[kosha].sphere, quality: "sustain" });

const SNAP_KEYS = ["title", "kosha", "sphere", "quality", "activityId", "vowId", "intentionId", "target", "rest", "focusId", "focus"] as const;
/** Replace a span's snapshot, keeping its times, notes and multipliers. */
function withSnap(sp: Span, snap: Snap): Span {
  const out: Partial<Span> = { ...sp };
  for (const k of SNAP_KEYS) delete out[k];
  return { ...out, ...snap } as Span;
}
/** Same thing being done: the same vow, activity, or (for ad-hoc spans) the same title. */
export const sameThing = (sp: Span, snap: Snap) =>
  snap.vowId ? sp.vowId === snap.vowId : snap.activityId ? sp.activityId === snap.activityId && !sp.vowId : !sp.vowId && !sp.activityId && sp.title === snap.title && sp.intentionId === snap.intentionId;

const sorted = (spans: Span[]) => [...spans].sort((a, b) => a.start - b.start || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
const at = (spans: Span[], id: string) => {
  const i = spans.findIndex((s) => s.id === id);
  if (i < 0) throw new ThreadError("That span is no longer on the thread.");
  return i;
};
/** Two spans share a boundary (one was switched to the other). */
export const touching = (a: Span | undefined, b: Span | undefined) => Boolean(a && b && a.end !== null && a.end === b.start);

/** Throws unless the spans form a valid thread: ordered, no overlaps, every closed span has length, only the last open. */
export function assertThread(spans: Span[]) {
  for (let i = 0; i < spans.length; i++) {
    const s = spans[i];
    if (s.end !== null && !(s.end > s.start)) throw new ThreadError(`“${s.title}” would have no length.`);
    if (i < spans.length - 1) {
      if (s.end === null) throw new ThreadError("Only the last span can still be open.");
      if (s.end > spans[i + 1].start) throw new ThreadError("That would make two spans overlap.");
    }
  }
}
/** Kept for v2 callers: the thread's invariant is now “no overlaps”, gaps are honest untracked time. */
export const assertContinuity = assertThread;
const done = (spans: Span[]) => {
  const out = sorted(spans);
  assertThread(out);
  return out;
};

/**
 * Begin `snap` at `start` and keep it open: the core ritual, one tap. Whatever was being done ends at that instant.
 * If `start` is earlier than the current span began (“it actually began 30 minutes ago”), the thread from `start`
 * onwards is repainted. If the thread was stopped, it simply begins again (the time between stays untracked).
 * Switching to what is already being done changes nothing.
 */
export function switchTo(spans: Span[], snap: Snap, start: number, id: string, now: number): Span[] {
  if (start > now) throw new ThreadError("The thread cannot begin in the future.");
  const last = spans[spans.length - 1];
  if (last && last.end === null && sameThing(last, snap) && start >= last.start) return spans;
  const keep: Span[] = [];
  for (const s of spans) {
    if (s.start >= start) continue;
    keep.push(s.end === null || s.end > start ? { ...s, end: start } : s);
  }
  return done([...keep, { id, start, end: null, ...snap }]);
}

/** Stop: what is being done ends now, and nothing begins. The time until the next start stays untracked. */
export function stop(spans: Span[], when: number): Span[] {
  const last = spans[spans.length - 1];
  if (!last || last.end !== null) throw new ThreadError("Nothing is running.");
  if (when <= last.start) return done(spans.slice(0, -1)); // stopped the instant it began: it never was
  return done([...spans.slice(0, -1), { ...last, end: when }]);
}

/**
 * Paint a closed block [from, to) onto the thread (“I forgot: from 2 to 3:15 I was in a meeting”): into untracked
 * time, or over spans, which are trimmed, split or removed around it. Nothing else moves.
 */
export function paint(spans: Span[], snap: Snap, from: number, to: number, idGen: () => string, now: number): Span[] {
  if (!(to > from)) throw new ThreadError("The block needs an end after its start.");
  if (to > now) throw new ThreadError("A block that is not over yet: begin it on the thread instead.");
  const out: Span[] = [];
  for (const s of spans) {
    const end = s.end ?? Infinity;
    if (end <= from || s.start >= to) { out.push(s); continue; }
    const left = s.start < from;
    if (left) out.push({ ...s, end: from });
    if (end > to) out.push({ ...s, id: left ? idGen() : s.id, start: to });
  }
  out.push({ id: idGen(), start: from, end: to, ...snap });
  return done(out);
}

/** Move the shared boundary between a span and the next one it touches: both move together (ChronoLog's editor). */
export function moveBoundary(spans: Span[], leftId: string, to: number, now: number): Span[] {
  const i = at(spans, leftId);
  const left = spans[i];
  const right = spans[i + 1];
  if (!touching(left, right)) throw new ThreadError("These spans do not share a boundary.");
  if (!(to > left.start)) throw new ThreadError(`The boundary must stay after “${left.title}” begins.`);
  if (!(to < (right.end ?? now))) throw new ThreadError(right.end === null ? "The boundary must stay before now." : `The boundary must stay before “${right.title}” ends.`);
  const out = [...spans];
  out[i] = { ...left, end: to };
  out[i + 1] = { ...right, start: to };
  return done(out);
}
/**
 * Move a span's start. When it touches the previous span, their shared boundary moves (both change); after a gap it
 * moves alone, within the untracked time before it.
 */
export function moveStart(spans: Span[], id: string, to: number, now: number): Span[] {
  const i = at(spans, id);
  const s = spans[i];
  const prev = spans[i - 1];
  if (touching(prev, s)) return moveBoundary(spans, prev.id, to, now);
  if (prev && to < prev.end!) throw new ThreadError(`It cannot begin before “${prev.title}” ends.`);
  if (!(to < (s.end ?? now))) throw new ThreadError("A span must begin before it ends.");
  const out = [...spans];
  out[i] = { ...s, start: to };
  return done(out);
}
/** Move a span's end: a touching next span moves with it; before a gap it moves alone. The open span ends by stopping or switching. */
export function moveEnd(spans: Span[], id: string, to: number, now: number): Span[] {
  const i = at(spans, id);
  const s = spans[i];
  if (s.end === null) throw new ThreadError("This is what you are doing now: stop or switch to end it.");
  const next = spans[i + 1];
  if (touching(s, next)) return moveBoundary(spans, id, to, now);
  if (!(to > s.start)) throw new ThreadError("A span must end after it begins.");
  if (to > (next ? next.start : now)) throw new ThreadError(next ? `It cannot end after “${next.title}” begins.` : "It cannot end in the future.");
  const out = [...spans];
  out[i] = { ...s, end: to };
  return done(out);
}

/** Split a span at an instant; the second part keeps the snapshot or takes `snap`. An open span stays open in its second part. */
export function split(spans: Span[], id: string, when: number, newId: string, now: number, snap?: Snap): Span[] {
  const i = at(spans, id);
  const s = spans[i];
  if (!(when > s.start && when < (s.end ?? now))) throw new ThreadError("Split inside the span, between its start and its end.");
  const right: Span = snap ? withSnap({ ...s, id: newId, start: when }, snap) : { ...s, id: newId, start: when };
  if (snap) delete right.notes;
  const out = [...spans];
  out.splice(i, 1, { ...s, end: when }, right);
  return done(out);
}

/** Change what a span was (relabel), keeping its times. */
export function relabel(spans: Span[], id: string, snap: Snap): Span[] {
  const i = at(spans, id);
  const out = [...spans];
  out[i] = withSnap(spans[i], snap);
  return out;
}
/** Notes and the three multipliers of ChU 1.1.10. */
export function annotate(spans: Span[], id: string, patch: Partial<Pick<Span, "notes" | "vidya" | "shraddha" | "upanishad">>): Span[] {
  const i = at(spans, id);
  const out = [...spans];
  const next: Span = { ...spans[i], ...patch };
  for (const k of ["notes", "vidya", "shraddha", "upanishad"] as const) if (!next[k]) delete next[k];
  out[i] = next;
  return out;
}

/**
 * Remove a span. By default its time becomes untracked. With `merge`, the previous span it touches grows over that
 * time instead (and if the removed one was open, the previous one is now what is being done).
 */
export function remove(spans: Span[], id: string, merge = false): Span[] {
  const i = at(spans, id);
  const s = spans[i];
  const out = [...spans];
  if (merge) {
    if (!touching(spans[i - 1], s)) throw new ThreadError("There is no span just before it to take its time.");
    out[i - 1] = { ...out[i - 1], end: s.end };
  }
  out.splice(i, 1);
  return done(out);
}

/**
 * Make any set of spans a valid thread again, deterministically (used after merging two devices' edits): order by
 * start, end any span that runs into the next where the next begins, close every open span that is not the last,
 * and drop spans left with no length. Gaps (stopped time) are kept as they are.
 */
export function repair(spans: Span[]): Span[] {
  const s = sorted(spans);
  const out: Span[] = [];
  for (let i = 0; i < s.length; i++) {
    const next = s[i + 1];
    const own = s[i].end;
    const end = next && (own === null || own > next.start) ? next.start : own;
    if (end !== null && end <= s[i].start) continue;
    out.push(end === own ? s[i] : { ...s[i], end });
  }
  return out;
}

/** True when the spans already form a valid thread. */
export const isValid = (spans: Span[]) => {
  try {
    assertThread(spans);
    return true;
  } catch {
    return false;
  }
};
export const isContinuous = isValid;

/** Untracked stretches between spans, inside [lo, hi): when the thread was stopped. */
export function gaps(spans: Span[], lo: number, hi: number): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (let i = 0; i < spans.length - 1; i++) {
    const a = spans[i].end!;
    const b = spans[i + 1].start;
    const from = Math.max(a, lo), to = Math.min(b, hi);
    if (b > a && to > from) out.push({ from, to });
  }
  const last = spans[spans.length - 1];
  if (last && last.end !== null) {
    const from = Math.max(last.end, lo), to = hi;
    if (to > from) out.push({ from, to });
  }
  return out;
}

// ── export: the thread as CSV (one row per span), for spreadsheets ───────────────────────────────────────────────
const csvCell = (v: string | number | null | undefined) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const local = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
export function threadCsv(spans: Span[], now: number): string {
  const head = ["id", "start_local", "end_local", "start_utc", "end_utc", "minutes", "title", "sheath", "quality", "focus", "rest", "vow_id", "activity_id", "intention_id", "target_minutes", "notes", "active"];
  const rows = spans.map((s) => {
    const end = s.end ?? now;
    return [s.id, local(s.start), s.end === null ? "" : local(s.end), new Date(s.start).toISOString(), s.end === null ? "" : new Date(s.end).toISOString(),
      Math.max(0, Math.round((end - s.start) / 600) / 100), s.title, KOSHA[s.kosha].en, s.quality, s.focus, s.rest ? 1 : 0, s.vowId, s.activityId, s.intentionId, s.target, s.notes, s.end === null ? 1 : 0];
  });
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
