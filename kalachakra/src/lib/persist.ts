// Where the wheel lives on the device: a real SQLite database (sql.js, SQLite compiled to WebAssembly), whose file
// is kept in IndexedDB and saved shortly after every change. Export hands you that very file; import opens one.
// If WebAssembly or IndexedDB is unavailable (some private modes), it falls back to localStorage JSON.
import initSqlJs, { type Database, type SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm-browser.wasm?url";
import { checkDb, ensureSchema, readState, writeState } from "./db";
import { EMPTY_STATE, type WheelState } from "./engine";

const IDB_NAME = "kalachakra";
const IDB_STORE = "files";
const IDB_KEY = "wheel.sqlite";
const LEGACY_KEY = "kalachakra:wheel";

let SQL: SqlJsStatic | null = null;
let db: Database | null = null;
let mode: "sqlite" | "local" = "local";
let pending: WheelState | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let lastSaved: string | null = null;
const savedListeners = new Set<(at: string) => void>();

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(): Promise<Uint8Array | undefined> {
  const d = await idb();
  return new Promise((res, rej) => {
    const r = d.transaction(IDB_STORE).objectStore(IDB_STORE).get(IDB_KEY);
    r.onsuccess = () => res(r.result ? new Uint8Array(r.result as ArrayBuffer) : undefined);
    r.onerror = () => rej(r.error);
  });
}
async function idbPut(bytes: Uint8Array): Promise<void> {
  const d = await idb();
  return new Promise((res, rej) => {
    const tx = d.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), IDB_KEY);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
function legacy(): WheelState | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const j = JSON.parse(raw) as Partial<WheelState>;
    return j && j.v === 1 ? { ...EMPTY_STATE, ...j, profile: { ...EMPTY_STATE.profile, ...j.profile } } : null;
  } catch {
    return null;
  }
}

/** Open the database (creating it, or moving older localStorage data into it, on first run). */
export async function openStore(): Promise<WheelState> {
  try {
    SQL = await initSqlJs({ locateFile: () => wasmUrl });
    const bytes = await idbGet();
    db = new SQL.Database(bytes);
    if (bytes) checkDb(db);
    ensureSchema(db);
    mode = "sqlite";
    if (!bytes) {
      const old = legacy();
      if (old) {
        writeState(db, old);
        await idbPut(db.export());
        try {
          localStorage.setItem(`${LEGACY_KEY}:migrated`, localStorage.getItem(LEGACY_KEY) ?? "");
          localStorage.removeItem(LEGACY_KEY);
        } catch {
          /* ignore */
        }
      }
    }
    return readState(db);
  } catch (e) {
    console.warn("SQLite storage unavailable, using localStorage:", e);
    db = null;
    mode = "local";
    return legacy() ?? { ...EMPTY_STATE, profile: { ...EMPTY_STATE.profile } };
  }
}

async function writeNow(st: WheelState) {
  if (mode === "sqlite" && db) {
    writeState(db, st);
    await idbPut(db.export());
  } else {
    localStorage.setItem(LEGACY_KEY, JSON.stringify(st));
  }
  lastSaved = new Date().toISOString();
  savedListeners.forEach((l) => l(lastSaved!));
}

/** Save soon (changes come in bursts); the newest state wins. */
export function persist(st: WheelState) {
  pending = st;
  clearTimeout(timer);
  timer = setTimeout(flush, 350);
}
export async function flush() {
  clearTimeout(timer);
  const st = pending;
  pending = null;
  if (st) {
    try {
      await writeNow(st);
    } catch (e) {
      console.error("Could not save the wheel:", e);
    }
  }
}
// Phones kill backgrounded apps without warning: save the moment the app is hidden.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  window.addEventListener("pagehide", () => void flush());
}

export const storageMode = () => mode;
export const onSaved = (l: (at: string) => void) => {
  savedListeners.add(l);
  return () => savedListeners.delete(l);
};
export const lastSavedAt = () => lastSaved;

/** The database file, up to date, for download or sharing. */
export async function exportFile(st: WheelState): Promise<{ bytes: Uint8Array; ext: "sqlite" | "json" }> {
  pending = st;
  await flush();
  if (mode === "sqlite" && db) return { bytes: db.export(), ext: "sqlite" };
  return { bytes: new TextEncoder().encode(JSON.stringify(st, null, 1)), ext: "json" };
}

/** Open a backup: a Kālacakra .sqlite/.db file, or an older .json export. Replaces everything on this device. */
export async function importFile(file: File): Promise<WheelState> {
  const buf = new Uint8Array(await file.arrayBuffer());
  const isSqlite = new TextDecoder().decode(buf.slice(0, 15)) === "SQLite format 3";
  let st: WheelState;
  if (isSqlite) {
    if (!SQL) SQL = await initSqlJs({ locateFile: () => wasmUrl });
    const incoming = new SQL.Database(buf);
    try {
      checkDb(incoming);
      ensureSchema(incoming);
      st = readState(incoming);
    } catch (e) {
      incoming.close();
      throw e;
    }
    if (mode === "sqlite") {
      db?.close();
      db = incoming;
    } else incoming.close();
  } else {
    let j: WheelState;
    try {
      j = JSON.parse(new TextDecoder().decode(buf)) as WheelState;
    } catch {
      throw new Error("That file is neither a Kālacakra database nor a JSON backup.");
    }
    if (!j || j.v !== 1 || !Array.isArray(j.vows) || !Array.isArray(j.deeds)) throw new Error("That JSON file is not a Kālacakra backup.");
    st = { ...EMPTY_STATE, ...j, profile: { ...EMPTY_STATE.profile, ...j.profile } };
  }
  await writeNow(st);
  return st;
}
