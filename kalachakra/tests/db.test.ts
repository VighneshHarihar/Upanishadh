// The SQLite backup: everything written comes back exactly, and foreign files are refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import initSqlJs from "sql.js";
import { checkDb, counts, ensureSchema, readState, writeState } from "../src/lib/db.ts";
import { sampleState } from "../src/lib/sample.ts";
import { EMPTY_STATE } from "../src/lib/engine.ts";

const SQL = await initSqlJs();
/** Drop false / undefined optional flags, which the database stores as 0 and reads back as absent. */
const norm = (x: unknown): unknown => JSON.parse(JSON.stringify(x, (_k, v) => (v === false || v === undefined ? undefined : v)));

test("the whole sample life survives state → .sqlite file → state", () => {
  const st = sampleState("2026-11-30");
  st.reviews = [{ week: "2026-11-23", at: "2026-11-29T20:00:00.000Z", notes: { anna: { learned: "Sleep is the root", adjust: "Lights out 10:30" }, ananda: { learned: "Joy in cooking", adjust: "" } } }];
  st.aims[0].done = true;
  const db = new SQL.Database();
  ensureSchema(db);
  writeState(db, st);
  const bytes = db.export();
  assert.equal(new TextDecoder().decode(bytes.slice(0, 15)), "SQLite format 3");
  const again = new SQL.Database(bytes);
  checkDb(again);
  const back = readState(again);
  assert.deepEqual(norm(back.vows), norm(st.vows));
  assert.deepEqual(norm(back.deeds), norm(st.deeds));
  assert.deepEqual(norm(back.intentions), norm(st.intentions));
  assert.deepEqual(norm(back.checkins), norm(st.checkins));
  assert.deepEqual(norm(back.aims), norm(st.aims));
  assert.deepEqual(norm(back.reviews), norm(st.reviews));
  assert.deepEqual(back.profile, st.profile);
  assert.deepEqual(norm(back.activities), norm(st.activities));
  assert.deepEqual(norm(back.spans), norm(st.spans));
  assert.equal(back.spans.at(-1)!.end, null, "the open span comes back open");
  assert.deepEqual(counts(again), { vows: st.vows.length, deeds: st.deeds.length, checkins: Object.keys(st.checkins).length, aims: st.aims.length, activities: st.activities.length, focuses: st.focuses.length, spans: st.spans.length });
  assert.deepEqual(norm(back.focuses), norm(st.focuses));
  assert.ok(back.spans.some((x) => x.focus) && back.activities.some((a) => a.focusId), "focus labels survive");
});

test("writing again replaces rows instead of duplicating them", () => {
  const db = new SQL.Database();
  ensureSchema(db);
  const st = sampleState("2026-11-30");
  writeState(db, st);
  writeState(db, { ...st, deeds: st.deeds.slice(0, 5) });
  assert.equal(counts(db).deeds, 5);
  writeState(db, EMPTY_STATE);
  assert.deepEqual(counts(db), { vows: 0, deeds: 0, checkins: 0, aims: 0, activities: 0, focuses: 0, spans: 0 });
});

test("the thread view reads like a time log in any SQLite tool", () => {
  const db = new SQL.Database();
  ensureSchema(db);
  const st = sampleState("2026-11-30");
  writeState(db, st);
  const r = db.exec("SELECT start_utc, end_utc, minutes, title FROM thread")[0];
  assert.equal(r.values.length, st.spans.length);
  assert.match(String(r.values[0][0]), /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
  assert.equal(r.values[0][1], r.values[1][0], "end of one span is the start of the next");
});

test("a version 2 file (before the thread) opens, gains the thread tables, and keeps everything", () => {
  const old = new SQL.Database();
  ensureSchema(old);
  const st = sampleState("2026-11-30");
  writeState(old, st);
  old.exec("DROP VIEW thread; DROP TABLE spans; DROP TABLE activities; UPDATE meta SET value = '2' WHERE key = 'schema_version'");
  const file = new SQL.Database(old.export());
  checkDb(file);
  ensureSchema(file);
  const back = readState(file);
  assert.equal(back.deeds.length, st.deeds.length);
  assert.deepEqual(back.spans, []);
  assert.equal(file.exec("SELECT value FROM meta WHERE key = 'schema_version'")[0].values[0][0], "4");
});

test("a version 3 file (before focus labels) gains the focus columns in place and keeps its thread", () => {
  const v3 = new SQL.Database();
  v3.exec(`CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT); INSERT INTO meta VALUES ('app', 'kalachakra'), ('schema_version', '3');
    CREATE TABLE activities (id TEXT PRIMARY KEY, title TEXT NOT NULL, kosha TEXT NOT NULL, sphere TEXT NOT NULL, quality TEXT NOT NULL, minutes INTEGER NOT NULL DEFAULT 0, rest INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE spans (id TEXT PRIMARY KEY, start_ms INTEGER NOT NULL, end_ms INTEGER, title TEXT NOT NULL, kosha TEXT NOT NULL, sphere TEXT NOT NULL, quality TEXT NOT NULL, activity_id TEXT, vow_id TEXT, intention_id TEXT, target INTEGER, rest INTEGER NOT NULL DEFAULT 0, notes TEXT, vidya INTEGER NOT NULL DEFAULT 0, shraddha INTEGER NOT NULL DEFAULT 0, upanishad INTEGER NOT NULL DEFAULT 0);
    CREATE VIEW thread AS SELECT id, title FROM spans;
    INSERT INTO activities VALUES ('k-code', 'Coding', 'vijnana', 'outer', 'shreyas', 60, 0, 1, 0);
    INSERT INTO spans VALUES ('s1', 1000, NULL, 'Coding', 'vijnana', 'outer', 'shreyas', 'k-code', NULL, NULL, 60, 0, NULL, 0, 0, 0);`);
  checkDb(v3);
  ensureSchema(v3);
  const st = readState(v3);
  assert.equal(st.spans[0].title, "Coding");
  assert.equal(st.spans[0].end, null);
  writeState(v3, { ...st, focuses: [{ id: "f1", title: "Craft", color: "#6B8FCE", order: 0 }], activities: [{ ...st.activities[0], focusId: "f1" }] });
  const again = readState(v3);
  assert.equal(again.activities[0].focusId, "f1");
  assert.equal(v3.exec("SELECT focus FROM thread")[0].values[0][0], null, "the thread view was rebuilt with the focus column");
});

test("the file is plain SQL: the daily_summary view works in any SQLite tool", () => {
  const db = new SQL.Database();
  ensureSchema(db);
  writeState(db, sampleState("2026-11-30"));
  const r = db.exec("SELECT day, good_deeds, pleasant_deeds FROM daily_summary ORDER BY day DESC LIMIT 1")[0];
  assert.equal(r.values[0][0], "2026-11-30");
  assert.ok(Number(r.values[0][1]) > 0);
});

test("a database that is not a Kālacakra backup is refused with a clear message", () => {
  const other = new SQL.Database();
  other.exec("CREATE TABLE notes (id INTEGER)");
  assert.throws(() => checkDb(other), /not a Kālacakra backup/);
  const stranger = new SQL.Database();
  stranger.exec("CREATE TABLE meta (key TEXT, value TEXT); INSERT INTO meta VALUES ('app', 'something-else')");
  assert.throws(() => checkDb(stranger), /not made by Kālacakra/);
  const future = new SQL.Database();
  ensureSchema(future);
  future.exec("UPDATE meta SET value = '99' WHERE key = 'schema_version'");
  assert.throws(() => checkDb(future), /newer version/);
});
