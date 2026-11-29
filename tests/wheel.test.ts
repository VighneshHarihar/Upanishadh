// The Wheel's math: each mechanism behaves as its teaching says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  addDays, ceilings, daysBetween, indices, insights, moon, pearson, potency, purnata, simInput, simulate, solar, trace, vowStats, weeksToTarget,
  EMBER_FLOOR, EMPTY_STATE, FULL_MULT, type Deed, type Vow, type WheelState,
} from "../src/lib/wheel/engine.ts";
import { ALL_REFS, FLOWS, COMPANIONS } from "../src/lib/wheel/canon.ts";
import { sampleState } from "../src/lib/wheel/sample.ts";

const T = "2026-11-29";
const vow = (p: Partial<Vow> = {}): Vow => ({ id: "v1", title: "Sit", kosha: "ananda", sphere: "inner", cadence: 7, minutes: 15, ember: "1 breath", created: addDays(T, -60), ...p });
const deed = (day: string, p: Partial<Deed> = {}): Deed => ({ id: `${day}${Math.random()}`, day, at: `${day}T07:00:00`, title: "Sit", kosha: "ananda", sphere: "inner", quality: "shreyas", minutes: 15, vowId: "v1", planned: true, ...p });
const st = (p: Partial<WheelState>): WheelState => ({ ...EMPTY_STATE, ...p });

test("every flow cites verses that exist in the corpus", () => {
  const ids = new Set<string>();
  for (const up of ["katha", "isha", "taittiriya", "mandukya", "chandogya", "brihadaranyaka", "mundaka", "kena", "prashna", "shvetashvatara", "maitri", "aitareya", "kaushitaki"])
    for (const v of JSON.parse(readFileSync(`data/corpus/${up}/verses.json`, "utf8")) as { id: string }[]) ids.add(v.id);
  const missing = ALL_REFS.filter((r) => !ids.has(r));
  assert.deepEqual(missing, []);
  assert.equal(FLOWS.length, 16, "sixteen flows, one per kalā");
  assert.equal(COMPANIONS.length, 10);
});

test("ChU 1.1.10: knowledge, faith and attention multiply a deed; preyas erodes", () => {
  const plain = potency(deed(T));
  const full = potency(deed(T, { vidya: true, shraddha: true, upanishad: true }));
  assert.ok(Math.abs(full / plain - FULL_MULT) < 1e-9);
  assert.ok(potency(deed(T, { quality: "preyas" })) < 0);
  assert.ok(potency(deed(T, { ember: true })) < plain);
});

test("BU 4.4.5: repetition builds a level; a single deed fades", () => {
  const daily = st({ vows: [vow()], deeds: Array.from({ length: 60 }, (_, i) => deed(addDays(T, -59 + i))) });
  const once = st({ vows: [vow()], deeds: [deed(addDays(T, -59))] });
  const a = trace(daily, T).points.at(-1)!.level.ananda;
  const b = trace(once, T).points.at(-1)!.level.ananda;
  assert.ok(a > 40, `daily practice level ${a}`);
  assert.ok(b < 2, `single deed long faded: ${b}`);
});

test("TU 2: wholeness is a geometric mean, so one starved sheath drags it down", () => {
  const even = purnata({ anna: 50, prana: 50, manas: 50, vijnana: 50, ananda: 50 });
  const lopsided = purnata({ anna: 90, prana: 90, manas: 0, vijnana: 60, ananda: 10 });
  assert.ok(Math.abs(even - 50) < 1e-9);
  assert.ok(lopsided < even, `${lopsided} < ${even} although the arithmetic mean is the same`);
});

test("ChU 6.7: a fire once lit never falls below one ember (1/16)", () => {
  const s = st({ vows: [vow()], deeds: [deed(addDays(T, -59))] });
  const v = vowStats(s, s.vows[0], T);
  assert.ok(v.lit);
  assert.ok(Math.abs(v.heat - EMBER_FLOOR) < 1e-9);
  const never = vowStats(st({ vows: [vow()] }), vow(), T);
  assert.equal(never.heat, 0);
});

test("tapas reaches full heat at the vow's cadence, not only daily", () => {
  const days = Array.from({ length: 60 }, (_, i) => addDays(T, -59 + i)).filter((_, i) => i % 7 < 3);
  const s = st({ vows: [vow({ cadence: 3 })], deeds: days.map((d) => deed(d)) });
  const v = vowStats(s, s.vows[0], T);
  assert.ok(v.heat > 70, `heat ${v.heat}`);
});

test("KaU 1.3: follow-through counts intentions and vows", () => {
  const s = st({
    vows: [vow({ created: addDays(T, -30) })],
    deeds: Array.from({ length: 7 }, (_, i) => deed(addDays(T, -i))),
    intentions: [{ id: "i1", day: T, title: "x", kosha: "manas", sphere: "inner" }],
  });
  const ix = indices(s, T);
  assert.ok(ix.followThrough !== null && Math.abs(ix.followThrough - 7 / 8) < 1e-9);
});

test("IU 11: balance is 1 only when inner and outer grow together", () => {
  const both = st({ deeds: [deed(T, { sphere: "inner" }), deed(T, { sphere: "outer", kosha: "anna" })] });
  const one = st({ deeds: [deed(T, { sphere: "inner" }), deed(T, { sphere: "inner" })] });
  assert.ok(Math.abs(indices(both, T).balance! - 1) < 1e-9);
  assert.equal(indices(one, T).balance, 0);
});

test("pearson is exact on a line, and personal insights need 7 pairs", () => {
  assert.ok(Math.abs(pearson([1, 2, 3, 4], [2, 4, 6, 8])! - 1) < 1e-12);
  assert.ok(Math.abs(pearson([1, 2, 3, 4], [8, 6, 4, 2])! + 1) < 1e-12);
  assert.deepEqual(insights(EMPTY_STATE, T), []);
});

test("the moon: a known full moon and a known new moon", () => {
  const full = moon(new Date(Date.UTC(2024, 0, 25, 17, 54)));
  assert.ok(full.illum > 0.98 && full.paksha === "shukla" && full.tithi === 15, JSON.stringify(full));
  const nw = moon(new Date(Date.UTC(2024, 3, 8, 18, 21)));
  assert.ok(nw.illum < 0.02, JSON.stringify(nw));
  assert.equal(solar(new Date(2026, 2, 1)).ayana, "uttara");
  assert.equal(solar(new Date(2026, 8, 1)).ayana, "dakshina");
});

test("branches: ascent ≥ return ≥ drift, and the simulation is deterministic", () => {
  const s = sampleState(T);
  const input = simInput(s, T);
  const H = 365;
  const up = simulate(input, "uttara", H, { runs: 120 });
  const ret = simulate(input, "dakshina", H, { runs: 120 });
  const dr = simulate(input, "tritiya", H, { runs: 120 });
  assert.ok(up.endPurnata > ret.endPurnata && ret.endPurnata > dr.endPurnata, `${up.endPurnata} ${ret.endPurnata} ${dr.endPurnata}`);
  assert.deepEqual(simulate(input, "dakshina", 60, { runs: 50 }).bands, simulate(input, "dakshina", 60, { runs: 50 }).bands);
  for (const b of up.bands) assert.ok(b.p10 <= b.p50 && b.p50 <= b.p90);
  const c = ceilings(input);
  for (const k of Object.values(c)) assert.ok(k.ceiling >= 0 && k.ceiling <= 100);
});

test("Satyakāma: 400 → 1000 cows", () => {
  const w = weeksToTarget(400, 1000, 0.01)!;
  assert.ok(Math.abs(400 * 1.01 ** w - 1000) < 1e-6);
  assert.equal(weeksToTarget(400, 1000, 0), null);
  assert.equal(daysBetween("2026-01-01", "2026-03-01"), 59);
});

test("the sample wheel computes every index", () => {
  const s = sampleState(T);
  const ix = indices(s, T);
  for (const k of ["sarathi", "dhira", "balance", "heat"] as const) assert.ok(ix[k] !== null && Number.isFinite(ix[k]), k);
  assert.ok(ix.purnata > 10 && ix.purnata < 100, `${ix.purnata}`);
  assert.ok(insights(s, T).length >= 3);
});

test("an AI plan is parsed defensively: fences, junk and out-of-range values are cleaned", async () => {
  const { parsePlan } = await import("../src/lib/wheel/plan.ts");
  const raw = 'Sure! ```json\n{"aim":{"title":"Half marathon","boon":"glory","kosha":"legs","why":"health","weeks":9999},"vows":[{"title":"Run","kosha":"anna","sphere":"x","cadence":12,"minutes":-5,"ember":"","why":"[KaU 1.3.3]"}],"first":"Lace up","note":"Go [ChU 6.7.5]"}\n```';
  const p = parsePlan(raw)!;
  assert.equal(p.aim.boon, "fire");
  assert.equal(p.aim.kosha, "vijnana");
  assert.equal(p.aim.weeks, 520);
  assert.deepEqual([p.vows[0].cadence, p.vows[0].minutes, p.vows[0].sphere], [7, 0, "outer"]);
  assert.ok(p.vows[0].ember.length > 0);
  assert.equal(parsePlan("no json here"), null);
});
