// Sync: merging two devices' edits, end-to-end encryption, and the relay's rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { merge, sameData, stampChanges } from "../src/lib/sync-merge.ts";
import { deriveKeys, formatCode, newCode, normalizeCode, open, seal, WrongPassphrase } from "../src/lib/sync-crypto.ts";
import { handleSync, memoryStorage } from "../src/server/sync-core.ts";
import { EMPTY_STATE, type Deed, type WheelState } from "../src/lib/engine.ts";
import { sampleState } from "../src/lib/sample.ts";

const deed = (id: string, title = id): Deed => ({ id, day: "2026-11-30", at: `2026-11-30T08:00:${id.padStart(2, "0").slice(-2)}`, title, kosha: "anna", sphere: "outer", quality: "shreyas", minutes: 10, planned: false });
const base = (): WheelState => ({ ...EMPTY_STATE, profile: { lifespan: 116, onboarded: true }, deeds: [] });
const edit = (s: WheelState, f: (s: WheelState) => WheelState, at: number) => stampChanges(s, f(s), at);

test("edits made on two devices both survive the merge, in either direction", () => {
  const start = edit(base(), (s) => ({ ...s, deeds: [deed("1")] }), 100);
  const phone = edit(start, (s) => ({ ...s, deeds: [...s.deeds, deed("2", "run on phone")] }), 200);
  const laptop = edit(start, (s) => ({ ...s, deeds: [...s.deeds, deed("3", "read on laptop")] }), 210);
  const a = merge(phone, laptop);
  const b = merge(laptop, phone);
  assert.deepEqual(a.deeds.map((d) => d.id), ["1", "2", "3"]);
  assert.ok(sameData(a, b), "merge is symmetric");
  assert.ok(sameData(merge(a, a), a), "merging with itself changes nothing");
});

test("the newer edit of the same record wins; a deletion travels like an edit", () => {
  const start = edit(base(), (s) => ({ ...s, deeds: [deed("1"), deed("2")] }), 100);
  const phone = edit(start, (s) => ({ ...s, deeds: s.deeds.map((d) => (d.id === "1" ? { ...d, minutes: 45 } : d)) }), 300);
  const laptop = edit(start, (s) => ({ ...s, deeds: s.deeds.map((d) => (d.id === "1" ? { ...d, minutes: 20 } : d)).filter((d) => d.id !== "2") }), 200);
  const m = merge(laptop, phone);
  assert.equal(m.deeds.find((d) => d.id === "1")!.minutes, 45, "phone's later edit wins");
  assert.equal(m.deeds.find((d) => d.id === "2"), undefined, "laptop's deletion of deed 2 is kept");
  assert.equal(m.stamps!["d:2"].del, 1);
  // ...and a later re-add on another device brings it back
  const readd = edit(phone, (s) => ({ ...s, deeds: s.deeds.map((d) => (d.id === "2" ? { ...d, title: "edited later" } : d)) }), 400);
  assert.equal(merge(m, readd).deeds.find((d) => d.id === "2")?.title, "edited later");
});

test("check-ins merge by day, the profile by its stamp; unchanged records keep their stamp", () => {
  const s0 = sampleState("2026-11-30");
  const s1 = stampChanges(EMPTY_STATE, s0, 1000);
  const s2 = stampChanges(s1, { ...s1, profile: { ...s1.profile, birthYear: 1990 } }, 2000);
  assert.equal(s2.stamps!.profile.at, 2000);
  assert.equal(s2.stamps![`d:${s0.deeds[0].id}`].at, 1000, "untouched records are not restamped");
  const day = Object.keys(s1.checkins)[0];
  const other = stampChanges(s1, { ...s1, checkins: { ...s1.checkins, [day]: { ...s1.checkins[day], witness: "from the laptop" } } }, 1500);
  const m = merge(s2, other);
  assert.equal(m.checkins[day].witness, "from the laptop");
  assert.equal(m.profile.birthYear, 1990);
  assert.equal(m.deeds.length, s0.deeds.length);
});

test("data from before syncing (no stamps) is kept, and loses to any stamped change", () => {
  const legacy = { ...base(), deeds: [deed("1", "old title"), deed("9", "only here")] };
  const remote = edit(base(), (s) => ({ ...s, deeds: [deed("1", "new title")] }), 50);
  const m = merge(legacy, remote);
  assert.equal(m.deeds.find((d) => d.id === "1")!.title, "new title");
  assert.ok(m.deeds.find((d) => d.id === "9"));
});

test("codes: 128 random bits, readable, forgiving to type", () => {
  const c = newCode();
  assert.match(c, /^[0-9A-HJKMNP-TV-Z]{26}$/);
  assert.notEqual(c, newCode());
  assert.equal(normalizeCode(formatCode(c).toLowerCase()), c);
  assert.equal(normalizeCode("too short"), null);
});

test("encryption round-trips, and the wrong passphrase or code cannot open it", async () => {
  const code = newCode();
  const k = await deriveKeys(code, "correct horse battery", 1000);
  const st = sampleState("2026-11-30");
  const sealed = await seal(st, k);
  assert.ok(!sealed.includes("Asleep"), "ciphertext only");
  assert.deepEqual(await open(sealed, k), JSON.parse(JSON.stringify(st)));
  await assert.rejects(open(sealed, await deriveKeys(code, "wrong horse battery", 1000)), WrongPassphrase);
  await assert.rejects(open(sealed, await deriveKeys(newCode(), "correct horse battery", 1000)), WrongPassphrase);
  const k2 = await deriveKeys(code, "something else", 1000);
  assert.equal(k2.id, k.id, "id and auth come from the code alone");
  assert.equal(k2.auth, k.auth);
});

const req = (method: string, id: string, auth: string, body?: unknown) =>
  new Request(`https://x/api/sync?id=${id}`, { method, headers: { "x-sync-auth": auth, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

test("the relay: create, read, replace only from the latest version, refuse strangers, delete", async () => {
  const store = memoryStorage();
  const id = "a".repeat(64), auth = "b".repeat(64), thief = "c".repeat(64);
  assert.equal((await handleSync(req("GET", id, auth), store)).status, 404);
  const c = await handleSync(req("PUT", id, auth, { data: "QUJD", device: "phone", base: null }), store);
  assert.equal(c.status, 200);
  const { etag } = (await c.json()) as { etag: string };
  const g = (await (await handleSync(req("GET", id, auth), store)).json()) as { etag: string; data: string; device: string };
  assert.deepEqual([g.etag, g.data, g.device], [etag, "QUJD", "phone"]);
  assert.equal((await handleSync(req("GET", id, thief), store)).status, 403, "another code cannot read it");
  assert.equal((await handleSync(req("PUT", id, thief, { data: "WFla", base: etag }), store)).status, 403, "nor overwrite it");
  const ok = await handleSync(req("PUT", id, auth, { data: "REVG", device: "laptop", base: etag }), store);
  assert.equal(ok.status, 200);
  const stale = await handleSync(req("PUT", id, auth, { data: "R0hJ", device: "phone", base: etag }), store);
  assert.equal(stale.status, 409, "a write based on an old version must merge first");
  assert.equal((await handleSync(req("PUT", id, auth, { data: "not base64!", base: null }), store)).status, 413);
  assert.equal((await handleSync(req("GET", "zz", auth), store)).status, 400);
  assert.equal((await handleSync(req("DELETE", id, auth), store)).status, 204);
  assert.equal(store.size(), 0);
});

test("a new device's empty profile never erases the birth year set on another", () => {
  const phone = edit(base(), (s) => ({ ...s, profile: { lifespan: 116, onboarded: true, birthYear: 1993 } }), 100);
  const laptop = edit(base(), (s) => ({ ...s, profile: { lifespan: 100, onboarded: true } }), 500);
  const m = merge(laptop, phone);
  assert.equal(m.profile.birthYear, 1993);
  assert.equal(m.profile.lifespan, 100, "the newer explicit choice still wins");
});
