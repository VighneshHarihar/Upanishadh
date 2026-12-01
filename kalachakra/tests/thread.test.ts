// The thread (v2): continuous time, as ChronoLog kept it, woven into the wheel. Every edit keeps
// end(N) == start(N+1) with at most one open span, and every span of the good or the pleasant is a deed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { assertContinuity, gaps, isContinuous, moveBoundary, moveEnd, moveStart, paint, relabel, remove, repair, split, stop, switchTo, threadCsv, ThreadError, snapOfActivity, snapOfVow, type Snap } from "../src/lib/thread.ts";
import { DEFAULT_ACTIVITIES, DEFAULT_FOCUSES, ALL_REFS, COMPANIONS, TIME_QUALITY } from "../src/lib/canon.ts";
import { EMPTY_STATE, addDays, dayPieces, dayStartMs, deedsOf, indices, ledger, sleepMinutes, spanDeeds, threadSummary, trace, vowStats, type Span, type Vow, type WheelState } from "../src/lib/engine.ts";
import { merge, stampChanges } from "../src/lib/sync-merge.ts";
import { sampleState } from "../src/lib/sample.ts";

const T = "2026-11-29";
const H = 3600000;
const M = 60000;
const day0 = dayStartMs(T);
const act = (id: string): Snap => snapOfActivity(DEFAULT_ACTIVITIES.find((a) => a.id === id)!, DEFAULT_FOCUSES);
let n = 0;
const id = () => `x${++n}`;

/** A morning: sleep from 11 pm, then breakfast at 7, deep work from 7:30, still going at `now`. */
function morning(now = day0 + 9 * H): Span[] {
  let s: Span[] = [];
  s = switchTo(s, act("k-sleep"), day0 - 1 * H, "sleep", now);
  s = switchTo(s, act("k-eat"), day0 + 7 * H, "eat", now);
  s = switchTo(s, act("k-deep"), day0 + 7.5 * H, "deep", now);
  return s;
}

test("BU 3.7.2: switching ends the last span at the very instant the next begins; one open span", () => {
  const s = morning();
  assertContinuity(s);
  assert.deepEqual(s.map((x) => [x.id, x.end]), [["sleep", day0 + 7 * H], ["eat", day0 + 7.5 * H], ["deep", null]]);
  assert.equal(s.filter((x) => x.end === null).length, 1);
  // switching to what is already being done changes nothing (ChronoLog's no-op)
  assert.equal(switchTo(s, act("k-deep"), day0 + 8 * H, "again", day0 + 9 * H), s);
  // the future is not on the thread yet
  assert.throws(() => switchTo(s, act("k-run"), day0 + 10 * H, "late", day0 + 9 * H), ThreadError);
});

test("“it began 30 minutes ago”, even before the current span began, never leaves a gap", () => {
  const now = day0 + 9 * H;
  const s = switchTo(morning(now), act("k-run"), day0 + 7.25 * H, "run", now);
  assertContinuity(s);
  assert.deepEqual(s.map((x) => x.id), ["sleep", "eat", "run"]);
  assert.equal(s[1].end, day0 + 7.25 * H);
});

test("moving a boundary moves both neighbours; it cannot swallow a span or reach past now", () => {
  const now = day0 + 9 * H;
  const s = moveBoundary(morning(now), "eat", day0 + 7.75 * H, now);
  assertContinuity(s);
  assert.equal(s[1].end, s[2].start);
  assert.equal(s[2].start, day0 + 7.75 * H);
  assert.throws(() => moveBoundary(morning(now), "eat", day0 + 6 * H, now), /after/);
  assert.throws(() => moveBoundary(morning(now), "eat", now + M, now), /before now/);
  assert.throws(() => moveEnd(morning(now), "deep", now, now), /switch/);
  // the first span may begin earlier; a middle span's start is its neighbour's end
  const earlier = moveStart(morning(now), "sleep", day0 - 2 * H, now);
  assert.equal(earlier[0].start, day0 - 2 * H);
  const ms = moveStart(morning(now), "deep", day0 + 7.4 * H, now);
  assert.equal(ms[1].end, day0 + 7.4 * H);
});

test("split and paint keep every minute accounted for (TU 1.11)", () => {
  const now = day0 + 9 * H;
  const sp = split(morning(now), "deep", day0 + 8 * H, "deep2", now, act("k-meet"));
  assertContinuity(sp);
  assert.deepEqual(sp.map((x) => x.id), ["sleep", "eat", "deep", "deep2"]);
  assert.equal(sp[3].end, null, "the open span stays open in its second part");
  assert.equal(sp[3].title, "Meetings / Administrative Tasks");
  // paint a forgotten call over the end of sleep and the start of breakfast
  const p = paint(morning(now), act("k-call"), day0 + 6.5 * H, day0 + 7.2 * H, id, now);
  assertContinuity(p);
  assert.deepEqual(p.map((x) => x.title), ["Sleep", "Catching up / Phone Call", "Meal Prep / Eating", "Deep Focused Work"]);
  // paint inside one span: it splits in three, the open one keeps going
  const inside = paint(morning(now), act("k-social"), day0 + 8 * H, day0 + 8.5 * H, id, now);
  assertContinuity(inside);
  assert.deepEqual(inside.slice(-3).map((x) => [x.title, x.end === null]), [["Deep Focused Work", false], ["Social Media / Browsing", false], ["Deep Focused Work", true]]);
  assert.throws(() => paint(morning(now), act("k-call"), day0 + 8 * H, now + H, id, now), /not over/);
  // painting before the thread began is fine now: the time between stays untracked
  const before = paint(morning(now), act("k-call"), day0 - 5 * H, day0 - 3 * H, id, now);
  assertContinuity(before);
  assert.deepEqual(gaps(before, day0 - 6 * H, now), [{ from: day0 - 3 * H, to: day0 - 1 * H }]);
});

test("stop and start: the time between is honestly untracked, never counted (MuU 3.1.1)", () => {
  const now = day0 + 12 * H;
  let s = stop(morning(now), day0 + 9 * H);
  assert.equal(s.at(-1)!.end, day0 + 9 * H);
  assert.throws(() => stop(s, day0 + 10 * H), /Nothing is running/);
  s = switchTo(s, act("k-code"), day0 + 10 * H, "code", now);
  assertContinuity(s);
  assert.deepEqual(gaps(s, day0, now), [{ from: day0 + 9 * H, to: day0 + 10 * H }]);
  const L = ledger({ spans: s, activities: DEFAULT_ACTIVITIES }, day0, day0 + 24 * H, now);
  assert.equal(Math.round(L.untracked), 60);
  assert.equal(Math.round(L.total), 11 * 60, "12 hours since midnight, one of them untracked");
  // moving a start inside a gap moves only that span; touching spans still move together
  const ms = moveStart(s, "code", day0 + 9.5 * H, now);
  assert.equal(ms.find((x) => x.id === "deep")!.end, day0 + 9 * H);
  assert.throws(() => moveStart(s, "code", day0 + 8 * H, now), /cannot begin before/);
  // a stop the instant something began means it never was
  assert.deepEqual(stop(switchTo(s, act("k-run"), now, "r", now), now).map((x) => x.id), s.map((x) => x.id));
});

test("focus labels (lakṣya): one per activity, snapshotted onto the span, totalled in the ledger", () => {
  const now = day0 + 9 * H;
  const s = morning(now);
  assert.equal(s.at(-1)!.focus, "Career, Work & Money");
  for (const a of DEFAULT_ACTIVITIES) assert.ok(!a.focusId || DEFAULT_FOCUSES.some((f) => f.id === a.focusId), a.id);
  const L = ledger({ spans: s, activities: DEFAULT_ACTIVITIES }, day0, day0 + 24 * H, now);
  assert.equal(Math.round(L.focus.get("f-career")!), 90);
  assert.equal(Math.round(L.focus.get("f-health")!), 7.5 * 60, "sleep and breakfast are Health");
});

test("removing a span leaves its time untracked, or gives it to the span before; relabel keeps the times", () => {
  const now = day0 + 9 * H;
  const r = remove(morning(now), "eat");
  assertContinuity(r);
  assert.deepEqual(gaps(r, day0, now), [{ from: day0 + 7 * H, to: day0 + 7.5 * H }]);
  const merged = remove(morning(now), "eat", true);
  assert.equal(merged[0].end, day0 + 7.5 * H);
  const last = remove(morning(now), "deep", true);
  assert.equal(last.at(-1)!.end, null, "the previous span is now what is being done");
  assert.equal(remove(morning(now), "deep").at(-1)!.end, day0 + 7.5 * H, "or the thread is simply stopped");
  const rl = relabel(morning(now), "eat", act("k-run"));
  assert.equal(rl[1].title, "Running / Walking");
  assert.equal(rl[1].start, day0 + 7 * H);
  assert.equal(rl[1].activityId, "k-run");
});

test("repair makes two devices' threads one, the same way on both", () => {
  const now = day0 + 9 * H;
  const phone = switchTo(morning(now), act("k-run"), day0 + 8 * H, "p", now);
  const laptop = switchTo(morning(now), act("k-code"), day0 + 8.5 * H, "l", now);
  const union = [...new Map([...phone, ...laptop].map((x) => [x.id, x])).values()];
  assert.ok(!isContinuous(union));
  const a = repair(union);
  const b = repair([...union].reverse());
  assertContinuity(a);
  assert.deepEqual(a, b);
  assert.deepEqual(a.map((x) => x.id), ["sleep", "eat", "deep", "p", "l"]);
  // and through the sync merge
  const base = stampChanges(EMPTY_STATE, { ...EMPTY_STATE, spans: morning(now) }, 100);
  const sp = stampChanges(base, { ...base, spans: phone }, 200);
  const sl = stampChanges(base, { ...base, spans: laptop }, 210);
  const m1 = merge(sp, sl);
  const m2 = merge(sl, sp);
  assertContinuity(m1.spans);
  assert.deepEqual(m1.spans, m2.spans);
});

test("a span crosses midnight in pieces; each piece of the good or the pleasant is a deed of its day", () => {
  const now = day0 + 9 * H;
  const s = morning(now);
  const yesterday = dayPieces(s, addDays(T, -1), now);
  const today = dayPieces(s, T, now);
  assert.equal(yesterday.length, 1);
  assert.equal(today[0].fromBefore, true);
  const total = today.reduce((a, p) => a + (p.to - p.from), 0);
  assert.equal(total, 9 * H, "every minute of the day so far belongs to exactly one span");
  const deeds = spanDeeds(s, now);
  assert.deepEqual(deeds.map((d) => [d.title, d.minutes, d.day]), [["Deep Focused Work", 90, T]], "sleep and meals sustain: no potency");
  // a night across midnight of a preyas activity yields two deeds, one per day
  const binge = switchTo(switchTo([], act("k-tv"), day0 - 1 * H, "tv", now), act("k-sleep"), day0 + 1 * H, "zz", now);
  assert.deepEqual(spanDeeds(binge, now).map((d) => [d.day, d.minutes, d.quality]), [[addDays(T, -1), 60, "preyas"], [T, 60, "preyas"]]);
});

test("doing a vow on the thread keeps it; a short span keeps only its ember (ChU 6.7.5)", () => {
  const vow: Vow = { id: "v1", title: "Meditate 20 minutes", kosha: "ananda", sphere: "inner", cadence: 7, minutes: 20, ember: "One breath", created: addDays(T, -10) };
  const now = day0 + 9 * H;
  const run = (mins: number): WheelState => {
    let sp = switchTo([], act("k-sleep"), day0 - H, "a", now);
    sp = switchTo(sp, snapOfVow(vow), day0 + 7 * H, "b", now);
    sp = switchTo(sp, act("k-eat"), day0 + 7 * H + mins * M, "c", now);
    return { ...EMPTY_STATE, vows: [vow], spans: sp };
  };
  const full = vowStats(run(25), vow, T);
  const ember = vowStats(run(5), vow, T);
  assert.ok(full.keptToday && ember.keptToday);
  assert.equal(deedsOf(run(5), now).find((d) => d.vowId)!.ember, true);
  assert.ok(full.heat > ember.heat);
  assert.ok(trace(run(25), T).points.at(-1)!.level.ananda > 0, "time on a vow builds its sheath");
});

test("MaiU 6.15: the ledger accounts for where the time went; sleep is measured from rest spans", () => {
  const now = day0 + 9 * H;
  const s = { ...EMPTY_STATE, activities: DEFAULT_ACTIVITIES, spans: morning(now) };
  const L = ledger(s, day0, day0 + 24 * H, now);
  assert.equal(Math.round(L.total), 9 * 60, "a day so far: never past now");
  assert.equal(Math.round(L.quality.sustain), 7.5 * 60);
  assert.equal(Math.round(L.quality.shreyas), 90);
  assert.equal(L.dhira, 1);
  assert.equal(L.rows[0].title, "Sleep");
  assert.equal(L.rows.find((r) => r.key === "k:k-deep")!.target, 90);
  assert.equal(Math.round(sleepMinutes(s.spans, T, now)), 8 * 60);
});

test("the sample life lives its last ten days on the thread, and every view still computes", () => {
  const now = dayStartMs(T) + 18.5 * H;
  const s = sampleState(T, 108, now);
  assertContinuity(s.spans);
  assert.equal(s.spans.at(-1)!.end, null);
  assert.ok(s.spans[0].start <= dayStartMs(addDays(T, -9)));
  const cover = dayPieces(s.spans, addDays(T, -3), now).reduce((a, p) => a + (p.to - p.from), 0);
  assert.equal(cover, 24 * H, "a full past day is fully accounted for");
  const ix = indices(s, T);
  assert.ok(ix.purnata > 10 && ix.sarathi !== null);
  assert.ok(threadSummary(s, T, now).join("\n").includes("Last 7 days"));
  const L = ledger(s, dayStartMs(addDays(T, -6)), dayStartMs(addDays(T, 1)), now);
  assert.ok(L.quality.preyas > 0 && L.quality.shreyas > 0 && L.sleep.mean! > 5 * 60);
  const csv = threadCsv(s.spans, now);
  assert.equal(csv.split("\r\n")[0].split(",")[0], "id");
  assert.equal(csv.trim().split("\r\n").length, s.spans.length + 1);
});

test("the thread's teachings cite passages the app ships", () => {
  assert.equal(COMPANIONS.length, 16, "a second moon: sixteen companions");
  for (const r of ["BU_3.7.2", "MaiU_6.15", "TU_3.7", "ChU_6.8.1", "MuU_2.2.4", "TU_1.11", TIME_QUALITY.sustain.ref]) assert.ok(ALL_REFS.includes(r), r);
});
