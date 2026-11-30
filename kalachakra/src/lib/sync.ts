// Sync across devices, end-to-end encrypted. This device keeps its sync code and a non-extractable encryption
// key in IndexedDB (the passphrase itself is never stored). Each sync: fetch the encrypted copy, decrypt,
// merge record by record, save the result here, and send it back if it gained anything; if another device
// saved in between, the server answers 409 and we merge again.
import { useSyncExternalStore } from "react";
import { deriveKeys, normalizeCode, newCode, open, seal, type SyncKeys } from "./sync-crypto";
import { merge, sameData } from "./sync-merge";
import { onLocalChange, wheel } from "./store";
import type { WheelState } from "./engine";

interface Saved {
  code: string;
  id: string;
  auth: string;
  key: CryptoKey;
  etag: string | null;
  lastSync: string | null;
  since: string;
}
export interface SyncStatus {
  enabled: boolean;
  code: string | null;
  busy: boolean;
  lastSync: string | null;
  lastDevice: string | null;
  error: string | null;
}
let saved: Saved | null = null;
let status: SyncStatus = { enabled: false, code: null, busy: false, lastSync: null, lastDevice: null, error: null };
const listeners = new Set<() => void>();
const set = (p: Partial<SyncStatus>) => {
  status = { ...status, ...p };
  listeners.forEach((l) => l());
};
export const useSync = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
    () => status,
  );

// ── the device's sync settings, in IndexedDB (CryptoKey objects can be stored there, unreadable) ────────
const DB = "kalachakra-sync";
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("config");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbDo<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await idb();
  return new Promise((res, rej) => {
    const r = f(d.transaction("config", mode).objectStore("config"));
    r.onsuccess = () => res(r.result as T);
    r.onerror = () => rej(r.error);
  });
}
const store = (s: Saved | null) => idbDo<void>("readwrite", (o) => (s ? o.put(s, "current") : o.delete("current")));

export function deviceName(): string {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "device";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return br ? `${os} · ${br}` : os;
}

// ── the relay ───────────────────────────────────────────────────────────────────────────────────────────
const API = `${import.meta.env.BASE_URL}api/sync`;
interface Remote { etag: string; savedAt: string; device: string; data: string }
async function call(method: string, k: Pick<SyncKeys, "id" | "auth">, body?: unknown): Promise<Response> {
  try {
    return await fetch(`${API}?id=${k.id}`, { method, headers: { "x-sync-auth": k.auth, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  } catch {
    throw new Error("Offline: will sync when you are back online.");
  }
}
async function fetchRemote(k: SyncKeys): Promise<{ remote: Remote; state: WheelState } | null> {
  const r = await call("GET", k);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Sync server error ${r.status}.`);
  const remote = (await r.json()) as Remote;
  return { remote, state: await open<WheelState>(remote.data, k) };
}
const pack = (s: WheelState): WheelState => ({ ...s, v: 1 });

class Gone extends Error {}
/** Pull, merge, save locally, push if needed; retries when another device wrote in between. */
async function cycle(k: SyncKeys, etagHint: string | null): Promise<{ etag: string | null; device: string | null }> {
  let etag = etagHint;
  for (let attempt = 0; attempt < 5; attempt++) {
    const got = await fetchRemote(k);
    const local = wheel.get();
    let merged = local;
    let device: string | null = null;
    if (got) {
      merged = merge(local, got.state);
      etag = got.remote.etag;
      device = got.remote.device;
      if (!sameData(merged, local)) wheel.applySynced(merged);
      if (sameData(merged, got.state)) return { etag, device };
    } else {
      // it existed before and is gone now: another device chose "stop syncing everywhere"
      if (etagHint && attempt === 0) throw new Gone("The synced copy was deleted from another device, so sync is off here. Your data on this device is untouched.");
      etag = null;
    }
    const r = await call("PUT", k, { data: await seal(pack(merged), k), device: deviceName(), base: etag });
    if (r.status === 409) continue; // someone saved in between: merge again
    if (!r.ok) throw new Error(r.status === 413 ? "The wheel is too large to sync." : `Sync server error ${r.status}.`);
    const j = (await r.json()) as { etag: string };
    return { etag: j.etag, device: deviceName() };
  }
  throw new Error("Another device kept saving at the same moment; will try again shortly.");
}

let running: Promise<void> | null = null;
export function syncNow(): Promise<void> {
  if (!saved) return Promise.resolve();
  if (running) return running;
  const s = saved;
  set({ busy: true });
  running = (async () => {
    try {
      const { etag, device } = await cycle(s, s.etag);
      saved = { ...s, etag, lastSync: new Date().toISOString() };
      await store(saved);
      set({ busy: false, error: null, lastSync: saved.lastSync, lastDevice: device });
    } catch (e) {
      if (e instanceof Gone) {
        saved = null;
        await store(null);
        set({ enabled: false, code: null, busy: false, lastSync: null, lastDevice: null, error: e.message });
      } else set({ busy: false, error: (e as Error).message });
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Start syncing from this device: makes a new code. Returns it for the person to note down. */
export async function enableSync(passphrase: string): Promise<string> {
  const code = newCode();
  const k = await deriveKeys(code, passphrase);
  const { etag } = await cycle(k, null);
  saved = { code, ...k, etag, lastSync: new Date().toISOString(), since: new Date().toISOString() };
  await store(saved);
  set({ enabled: true, code, error: null, lastSync: saved.lastSync, lastDevice: deviceName() });
  return code;
}

/** Join an existing sync from another device: this device's records are merged in, nothing is lost. */
export async function joinSync(rawCode: string, passphrase: string): Promise<void> {
  const code = normalizeCode(rawCode);
  if (!code) throw new Error("That code is not complete: it has 26 letters and digits.");
  const k = await deriveKeys(code, passphrase);
  const got = await fetchRemote(k); // throws WrongPassphrase when the passphrase does not open it
  if (!got) throw new Error("No synced wheel found for this code. Check the code, or start syncing on the other device first.");
  const { etag, device } = await cycle(k, got.remote.etag);
  saved = { code, ...k, etag, lastSync: new Date().toISOString(), since: new Date().toISOString() };
  await store(saved);
  set({ enabled: true, code, error: null, lastSync: saved.lastSync, lastDevice: device });
}

/** Stop syncing on this device (its data stays). With `everywhere`, also delete the encrypted copy on the server. */
export async function disableSync(everywhere = false): Promise<void> {
  if (everywhere && saved) {
    const r = await call("DELETE", saved);
    if (!r.ok && r.status !== 404) throw new Error(`Could not delete the server copy (${r.status}).`);
  }
  saved = null;
  await store(null);
  set({ enabled: false, code: null, busy: false, lastSync: null, lastDevice: null, error: null });
}

/** Load this device's sync settings and keep syncing: at start, after changes, on return, every few minutes. */
export async function initSync() {
  try {
    saved = (await idbDo<Saved | undefined>("readonly", (o) => o.get("current"))) ?? null;
  } catch {
    saved = null;
  }
  if (saved) set({ enabled: true, code: saved.code, lastSync: saved.lastSync });
  let t: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms: number) => {
    clearTimeout(t);
    t = setTimeout(() => void syncNow(), ms);
  };
  onLocalChange(() => saved && soon(4000));
  document.addEventListener("visibilitychange", () => saved && document.visibilityState === "visible" && soon(300));
  window.addEventListener("online", () => saved && soon(300));
  setInterval(() => saved && document.visibilityState === "visible" && void syncNow(), 3 * 60_000);
  if (saved) soon(800);
}
