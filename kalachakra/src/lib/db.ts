// The wheel as a SQLite database: one table per kind of record, plain columns, so the exported .sqlite file
// opens in any SQLite tool (DB Browser for SQLite, the sqlite3 shell, Datasette, Python…) and imports back intact.
// Pure functions over a sql.js Database; the browser side (WASM loading, IndexedDB) lives in ./persist.ts.
import type { Database, SqlValue } from "sql.js";
import { KOSHAS, type Activity, type Boon, type Focus, type Kosha, type TimeQuality } from "./canon.ts";
import { EMPTY_STATE, type Aim, type CheckIn, type Deed, type Intention, type Review, type Span, type Vow, type WheelState } from "./engine.ts";

export const APP_ID = "kalachakra";
/**
 * 2 added sync_stamps (change times and deletions, for merging across devices).
 * 3 added the thread: activities and spans (continuous time, v2).
 * 4 added focuses (lakṣya labels), an activity's focus, and a span's focus snapshot. Version 1 to 3 files still open.
 */
export const SCHEMA_VERSION = 4;

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  birth_year INTEGER,
  lifespan INTEGER NOT NULL DEFAULT 116,
  onboarded INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS vows (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kosha TEXT NOT NULL,          -- anna | prana | manas | vijnana | ananda
  sphere TEXT NOT NULL,         -- outer (avidya) | inner (vidya)
  cadence INTEGER NOT NULL,     -- target days per week
  minutes INTEGER NOT NULL,
  ember TEXT NOT NULL,          -- the smallest version (ChU 6.7.5)
  why TEXT,
  keystone INTEGER NOT NULL DEFAULT 0,
  created TEXT NOT NULL,        -- YYYY-MM-DD
  archived INTEGER NOT NULL DEFAULT 0,
  aim_id TEXT
);
CREATE TABLE IF NOT EXISTS deeds (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,            -- YYYY-MM-DD (local)
  at TEXT NOT NULL,             -- ISO time logged
  title TEXT NOT NULL,
  kosha TEXT NOT NULL,
  sphere TEXT NOT NULL,
  quality TEXT NOT NULL,        -- shreyas | preyas
  minutes INTEGER NOT NULL,
  vow_id TEXT,
  planned INTEGER NOT NULL,
  ember INTEGER NOT NULL DEFAULT 0,
  vidya INTEGER NOT NULL DEFAULT 0,
  shraddha INTEGER NOT NULL DEFAULT 0,
  upanishad INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS deeds_day ON deeds(day);
CREATE INDEX IF NOT EXISTS deeds_vow ON deeds(vow_id);
CREATE TABLE IF NOT EXISTS intentions (
  id TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  title TEXT NOT NULL,
  kosha TEXT NOT NULL,
  sphere TEXT NOT NULL,
  deed_id TEXT
);
CREATE TABLE IF NOT EXISTS checkins (
  day TEXT PRIMARY KEY,
  sattva REAL NOT NULL, rajas REAL NOT NULL, tamas REAL NOT NULL,
  horses INTEGER NOT NULL, reins INTEGER NOT NULL, driver INTEGER NOT NULL,
  sleep REAL NOT NULL,
  ahara INTEGER NOT NULL,
  damyata INTEGER NOT NULL, datta INTEGER NOT NULL, dayadhvam INTEGER NOT NULL,
  witness TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS aims (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  boon TEXT NOT NULL,           -- peace | fire | truth
  kosha TEXT NOT NULL,
  why TEXT NOT NULL DEFAULT '',
  by_day TEXT NOT NULL,
  metric_unit TEXT, metric_current REAL, metric_target REAL, metric_growth REAL,
  created TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reviews (
  week TEXT NOT NULL,
  kosha TEXT NOT NULL,
  learned TEXT NOT NULL DEFAULT '',
  adjust TEXT NOT NULL DEFAULT '',
  at TEXT NOT NULL,
  PRIMARY KEY (week, kosha)
);
CREATE TABLE IF NOT EXISTS sync_stamps (
  key TEXT PRIMARY KEY,         -- "v:<vow id>", "d:<deed id>", "c:<day>", "profile", ...
  at INTEGER NOT NULL,          -- last change, ms since 1970
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS activities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kosha TEXT NOT NULL,
  sphere TEXT NOT NULL,
  quality TEXT NOT NULL,        -- shreyas | sustain | preyas
  minutes INTEGER NOT NULL DEFAULT 0,  -- its measure (0 = none)
  rest INTEGER NOT NULL DEFAULT 0,     -- counts as sleep
  sort INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  focus_id TEXT                 -- its one focus (lakṣya), if any
);
CREATE TABLE IF NOT EXISTS focuses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  color TEXT NOT NULL,
  sort INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS spans (
  id TEXT PRIMARY KEY,
  start_ms INTEGER NOT NULL,    -- UTC instant, ms since 1970
  end_ms INTEGER,               -- NULL while it is what is being done now
  title TEXT NOT NULL,          -- snapshot taken when the span began
  kosha TEXT NOT NULL,
  sphere TEXT NOT NULL,
  quality TEXT NOT NULL,
  activity_id TEXT, vow_id TEXT, intention_id TEXT,
  target INTEGER,
  rest INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  vidya INTEGER NOT NULL DEFAULT 0, shraddha INTEGER NOT NULL DEFAULT 0, upanishad INTEGER NOT NULL DEFAULT 0,
  focus_id TEXT, focus TEXT     -- its focus when it began (id, and name as it was then)
);
CREATE INDEX IF NOT EXISTS spans_start ON spans(start_ms);
-- Convenience views for anyone exploring the file with SQL.
-- The thread with readable UTC times; the open span runs to the moment you query it. Gaps are stopped (untracked) time.
CREATE VIEW IF NOT EXISTS thread AS
  SELECT id,
         strftime('%Y-%m-%dT%H:%M:%SZ', start_ms / 1000, 'unixepoch') AS start_utc,
         CASE WHEN end_ms IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%SZ', end_ms / 1000, 'unixepoch') END AS end_utc,
         ROUND((COALESCE(end_ms, CAST(strftime('%s', 'now') AS INTEGER) * 1000) - start_ms) / 60000.0, 1) AS minutes,
         title, kosha, quality, focus, rest, vow_id, activity_id, notes
  FROM spans ORDER BY start_ms;
CREATE VIEW IF NOT EXISTS daily_summary AS
  SELECT day,
         SUM(quality = 'shreyas') AS good_deeds,
         SUM(quality = 'preyas') AS pleasant_deeds,
         SUM(CASE WHEN quality = 'shreyas' THEN minutes ELSE 0 END) AS good_minutes,
         COUNT(DISTINCT vow_id) AS vows_kept
  FROM deeds GROUP BY day ORDER BY day;
`;

const b = (x: unknown) => (x ? 1 : 0);
const n = (x: SqlValue | undefined) => (x === null || x === undefined ? undefined : Number(x));
const s = (x: SqlValue | undefined) => (x === null || x === undefined ? undefined : String(x));
const kosha = (x: SqlValue | undefined): Kosha => ((KOSHAS as string[]).includes(String(x)) ? (String(x) as Kosha) : "anna");
const quality = (x: SqlValue | undefined): TimeQuality => (x === "preyas" || x === "sustain" ? x : "shreyas");

/** Open (or create) the schema in a database, and stamp it as ours. */
export function ensureSchema(db: Database) {
  // a version 3 file has these tables without the focus columns: add them first (CREATE … IF NOT EXISTS skips them)
  const cols = (t: string) => new Set((db.exec(`PRAGMA table_info(${t})`)[0]?.values ?? []).map((r) => String(r[1])));
  const add = (t: string, defs: [string, string][]) => {
    const have = cols(t);
    if (!have.size) return;
    for (const [c, ty] of defs) if (!have.has(c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${ty}`);
  };
  add("activities", [["focus_id", "TEXT"]]);
  add("spans", [["focus_id", "TEXT"], ["focus", "TEXT"]]);
  if (cols("spans").size) db.exec("DROP VIEW IF EXISTS thread");
  db.exec(SCHEMA);
  db.run("INSERT OR IGNORE INTO meta (key, value) VALUES ('app', ?), ('schema_version', ?)", [APP_ID, String(SCHEMA_VERSION)]);
  // an older file being opened: its tables were just completed above, so it is now the current version
  db.run("UPDATE meta SET value = ? WHERE key = 'schema_version' AND CAST(value AS INTEGER) < ?", [String(SCHEMA_VERSION), SCHEMA_VERSION]);
  db.run("INSERT OR IGNORE INTO profile (id, lifespan, onboarded) VALUES (1, 116, 0)");
}

/** Throws a readable error when a file is not a Kālacakra database (or is from a newer version). */
export function checkDb(db: Database) {
  let app: string | undefined;
  let ver = 0;
  try {
    const r = db.exec("SELECT key, value FROM meta WHERE key IN ('app', 'schema_version')");
    for (const [k, v] of r[0]?.values ?? []) {
      if (k === "app") app = String(v);
      if (k === "schema_version") ver = Number(v);
    }
  } catch {
    throw new Error("This file is a database, but not a Kālacakra backup.");
  }
  if (app !== APP_ID) throw new Error("This database was not made by Kālacakra.");
  if (ver > SCHEMA_VERSION) throw new Error("This backup comes from a newer version of Kālacakra. Update the app first.");
}

/** Replace every row with the given state, in one transaction. */
export function writeState(db: Database, st: WheelState) {
  db.exec("BEGIN");
  try {
    for (const t of ["vows", "deeds", "intentions", "checkins", "aims", "reviews", "activities", "focuses", "spans", "sync_stamps"]) db.exec(`DELETE FROM ${t}`);
    db.run("UPDATE profile SET birth_year = ?, lifespan = ?, onboarded = ? WHERE id = 1", [st.profile.birthYear ?? null, st.profile.lifespan, b(st.profile.onboarded)]);
    const insert = (sql: string, rows: SqlValue[][]) => {
      if (!rows.length) return;
      const stmt = db.prepare(sql);
      try {
        for (const r of rows) stmt.run(r);
      } finally {
        stmt.free();
      }
    };
    insert("INSERT INTO vows VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", st.vows.map((v) => [v.id, v.title, v.kosha, v.sphere, v.cadence, v.minutes, v.ember, v.why ?? null, b(v.keystone), v.created, b(v.archived), v.aimId ?? null]));
    insert("INSERT INTO deeds VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)", st.deeds.map((d) => [d.id, d.day, d.at, d.title, d.kosha, d.sphere, d.quality, d.minutes, d.vowId ?? null, b(d.planned), b(d.ember), b(d.vidya), b(d.shraddha), b(d.upanishad)]));
    insert("INSERT INTO intentions VALUES (?,?,?,?,?,?)", st.intentions.map((i) => [i.id, i.day, i.title, i.kosha, i.sphere, i.deedId ?? null]));
    insert("INSERT INTO checkins VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", Object.values(st.checkins).map((c) => [c.day, c.sattva, c.rajas, c.tamas, c.horses, c.reins, c.driver, c.sleep, c.ahara, b(c.damyata), b(c.datta), b(c.dayadhvam), c.witness ?? ""]));
    insert("INSERT INTO aims VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", st.aims.map((a) => [a.id, a.title, a.boon, a.kosha, a.why ?? "", a.by, a.metric?.unit ?? null, a.metric?.current ?? null, a.metric?.target ?? null, a.metric?.growth ?? null, a.created, b(a.done)]));
    insert("INSERT INTO reviews VALUES (?,?,?,?,?)", st.reviews.flatMap((r) => Object.entries(r.notes).map(([k, v]) => [r.week, k, v?.learned ?? "", v?.adjust ?? "", r.at])));
    insert("INSERT INTO activities (id, title, kosha, sphere, quality, minutes, rest, sort, archived, focus_id) VALUES (?,?,?,?,?,?,?,?,?,?)", (st.activities ?? []).map((a) => [a.id, a.title, a.kosha, a.sphere, a.quality, a.minutes, b(a.rest), a.order, b(a.archived), a.focusId ?? null]));
    insert("INSERT INTO focuses (id, title, color, sort, archived) VALUES (?,?,?,?,?)", (st.focuses ?? []).map((f) => [f.id, f.title, f.color, f.order, b(f.archived)]));
    insert("INSERT INTO spans (id, start_ms, end_ms, title, kosha, sphere, quality, activity_id, vow_id, intention_id, target, rest, notes, vidya, shraddha, upanishad, focus_id, focus) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      (st.spans ?? []).map((x) => [x.id, x.start, x.end, x.title, x.kosha, x.sphere, x.quality, x.activityId ?? null, x.vowId ?? null, x.intentionId ?? null, x.target ?? null, b(x.rest), x.notes ?? null, b(x.vidya), b(x.shraddha), b(x.upanishad), x.focusId ?? null, x.focus ?? null]));
    insert("INSERT INTO sync_stamps VALUES (?,?,?)", Object.entries(st.stamps ?? {}).map(([k, v]) => [k, v.at, v.del ? 1 : 0]));
    db.run("INSERT OR REPLACE INTO meta (key, value) VALUES ('saved_at', ?)", [new Date().toISOString()]);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

function rows(db: Database, sql: string): Record<string, SqlValue>[] {
  const out: Record<string, SqlValue>[] = [];
  const stmt = db.prepare(sql);
  try {
    while (stmt.step()) out.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return out;
}

/** Read the whole state back from the tables. */
export function readState(db: Database): WheelState {
  const p = rows(db, "SELECT * FROM profile WHERE id = 1")[0];
  const vows: Vow[] = rows(db, "SELECT * FROM vows ORDER BY rowid").map((r) => ({
    id: String(r.id), title: String(r.title), kosha: kosha(r.kosha), sphere: r.sphere === "inner" ? "inner" : "outer", cadence: Number(r.cadence), minutes: Number(r.minutes),
    ember: String(r.ember), ...(r.why !== null ? { why: String(r.why) } : {}), ...(r.keystone ? { keystone: true } : {}), created: String(r.created),
    ...(r.archived ? { archived: true } : {}), ...(r.aim_id !== null ? { aimId: String(r.aim_id) } : {}),
  }));
  const deeds: Deed[] = rows(db, "SELECT * FROM deeds ORDER BY rowid").map((r) => ({
    id: String(r.id), day: String(r.day), at: String(r.at), title: String(r.title), kosha: kosha(r.kosha), sphere: r.sphere === "inner" ? "inner" : "outer",
    quality: r.quality === "preyas" ? "preyas" : "shreyas", minutes: Number(r.minutes), ...(r.vow_id !== null ? { vowId: String(r.vow_id) } : {}), planned: Boolean(r.planned),
    ...(r.ember ? { ember: true } : {}), ...(r.vidya ? { vidya: true } : {}), ...(r.shraddha ? { shraddha: true } : {}), ...(r.upanishad ? { upanishad: true } : {}),
  }));
  const intentions: Intention[] = rows(db, "SELECT * FROM intentions ORDER BY rowid").map((r) => ({
    id: String(r.id), day: String(r.day), title: String(r.title), kosha: kosha(r.kosha), sphere: r.sphere === "inner" ? "inner" : "outer", ...(r.deed_id !== null ? { deedId: String(r.deed_id) } : {}),
  }));
  const checkins: Record<string, CheckIn> = {};
  for (const r of rows(db, "SELECT * FROM checkins ORDER BY day"))
    checkins[String(r.day)] = {
      day: String(r.day), sattva: Number(r.sattva), rajas: Number(r.rajas), tamas: Number(r.tamas), horses: Number(r.horses), reins: Number(r.reins), driver: Number(r.driver),
      sleep: Number(r.sleep), ahara: Number(r.ahara), damyata: Boolean(r.damyata), datta: Boolean(r.datta), dayadhvam: Boolean(r.dayadhvam), witness: String(r.witness ?? ""),
    };
  const aims: Aim[] = rows(db, "SELECT * FROM aims ORDER BY rowid").map((r) => ({
    id: String(r.id), title: String(r.title), boon: (["peace", "fire", "truth"].includes(String(r.boon)) ? r.boon : "fire") as Boon, kosha: kosha(r.kosha), why: String(r.why ?? ""), by: String(r.by_day),
    ...(r.metric_unit !== null || r.metric_target !== null ? { metric: { unit: s(r.metric_unit) ?? "", current: n(r.metric_current) ?? 0, target: n(r.metric_target) ?? 0, growth: n(r.metric_growth) ?? 0 } } : {}),
    created: String(r.created), ...(r.done ? { done: true } : {}),
  }));
  const byWeek = new Map<string, Review>();
  for (const r of rows(db, "SELECT * FROM reviews ORDER BY week, rowid")) {
    const w = String(r.week);
    const rev = byWeek.get(w) ?? { week: w, at: String(r.at), notes: {} };
    rev.notes[kosha(r.kosha)] = { learned: String(r.learned), adjust: String(r.adjust) };
    byWeek.set(w, rev);
  }
  const activities: Activity[] = rows(db, "SELECT * FROM activities ORDER BY sort, rowid").map((r) => ({
    id: String(r.id), title: String(r.title), kosha: kosha(r.kosha), sphere: r.sphere === "inner" ? "inner" : "outer", quality: quality(r.quality), minutes: Number(r.minutes) || 0,
    ...(r.rest ? { rest: true } : {}), ...(r.focus_id !== null && r.focus_id !== undefined ? { focusId: String(r.focus_id) } : {}), order: Number(r.sort) || 0, ...(r.archived ? { archived: true } : {}),
  }));
  const focuses: Focus[] = rows(db, "SELECT * FROM focuses ORDER BY sort, rowid").map((r) => ({
    id: String(r.id), title: String(r.title), color: String(r.color), order: Number(r.sort) || 0, ...(r.archived ? { archived: true } : {}),
  }));
  const spans: Span[] = rows(db, "SELECT * FROM spans ORDER BY start_ms, id").map((r) => ({
    id: String(r.id), start: Number(r.start_ms), end: r.end_ms === null ? null : Number(r.end_ms), title: String(r.title), kosha: kosha(r.kosha), sphere: r.sphere === "inner" ? "inner" : "outer",
    quality: quality(r.quality), ...(r.activity_id !== null ? { activityId: String(r.activity_id) } : {}), ...(r.vow_id !== null ? { vowId: String(r.vow_id) } : {}),
    ...(r.intention_id !== null ? { intentionId: String(r.intention_id) } : {}), ...(r.target !== null ? { target: Number(r.target) } : {}), ...(r.rest ? { rest: true } : {}),
    ...(r.focus_id !== null && r.focus_id !== undefined ? { focusId: String(r.focus_id) } : {}), ...(r.focus !== null && r.focus !== undefined ? { focus: String(r.focus) } : {}),
    ...(r.notes !== null ? { notes: String(r.notes) } : {}), ...(r.vidya ? { vidya: true } : {}), ...(r.shraddha ? { shraddha: true } : {}), ...(r.upanishad ? { upanishad: true } : {}),
  }));
  const stamps: Record<string, { at: number; del?: 1 }> = {};
  for (const r of rows(db, "SELECT * FROM sync_stamps")) stamps[String(r.key)] = r.deleted ? { at: Number(r.at), del: 1 } : { at: Number(r.at) };
  return {
    ...EMPTY_STATE,
    ...(Object.keys(stamps).length ? { stamps } : {}),
    profile: { ...(p?.birth_year ? { birthYear: Number(p.birth_year) } : {}), lifespan: Number(p?.lifespan) === 100 ? 100 : 116, onboarded: Boolean(p?.onboarded) },
    vows, deeds, intentions, checkins, aims, reviews: [...byWeek.values()], activities, focuses, spans,
  };
}

/** Counts for the Settings screen. */
export function counts(db: Database) {
  const one = (t: string) => Number(db.exec(`SELECT COUNT(*) FROM ${t}`)[0]?.values[0][0] ?? 0);
  return { vows: one("vows"), deeds: one("deeds"), checkins: one("checkins"), aims: one("aims"), activities: one("activities"), focuses: one("focuses"), spans: one("spans") };
}
