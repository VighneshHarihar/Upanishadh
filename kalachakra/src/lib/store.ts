// The wheel's state in memory, backed by the on-device SQLite database (./persist.ts). Reads are synchronous
// for the UI; every change is saved to the database shortly after.
import { useSyncExternalStore } from "react";
import { EMPTY_STATE, dayKey, type Aim, type CheckIn, type Deed, type Intention, type Review, type Vow, type WheelState, type Profile } from "./engine";
import { sampleState } from "./sample";
import { exportFile, importFile, openStore, persist } from "./persist";
import { stampChanges } from "./sync-merge";

let state: WheelState = EMPTY_STATE;
const listeners = new Set<() => void>();

/** Load the database before the first render. */
export async function initStore() {
  state = await openStore();
}
const load = () => state;
const changeListeners = new Set<() => void>();
/** Every local change is stamped (when, and whether it was a deletion) so devices can merge later. */
function save(next: WheelState) {
  state = stampChanges(state, next, Date.now());
  persist(state);
  listeners.forEach((l) => l());
  changeListeners.forEach((l) => l());
}
/** Called after a local edit (not after applying a sync), e.g. to schedule the next sync. */
export const onLocalChange = (l: () => void) => {
  changeListeners.add(l);
  return () => changeListeners.delete(l);
};
const mut = (f: (s: WheelState) => WheelState) => save(f(load()));
export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function useWheel(): WheelState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    load,
  );
}

export const wheel = {
  get: load,
  replace: (s: WheelState) => save(s),
  loadSample: () => save(sampleState(dayKey())),
  reset: () => save({ ...EMPTY_STATE, profile: { ...EMPTY_STATE.profile } }),
  setProfile: (p: Partial<Profile>) => mut((s) => ({ ...s, profile: { ...s.profile, ...p } })),

  addVow: (v: Omit<Vow, "id" | "created"> & { created?: string }) => mut((s) => {
    const vow: Vow = { ...v, id: uid("v"), created: v.created ?? dayKey() };
    const vows = vow.keystone ? s.vows.map((x) => ({ ...x, keystone: false })) : s.vows;
    return { ...s, vows: [...vows, vow] };
  }),
  updateVow: (id: string, patch: Partial<Vow>) => mut((s) => ({
    ...s,
    vows: s.vows.map((v) => (v.id === id ? { ...v, ...patch } : patch.keystone ? { ...v, keystone: false } : v)),
  })),
  removeVow: (id: string) => mut((s) => ({ ...s, vows: s.vows.filter((v) => v.id !== id) })),

  logDeed: (d: Omit<Deed, "id" | "at"> & { at?: string }) => {
    const deed: Deed = { ...d, id: uid("d"), at: d.at ?? new Date().toISOString() };
    mut((s) => ({ ...s, deeds: [...s.deeds, deed] }));
    return deed;
  },
  removeDeed: (id: string) => mut((s) => ({
    ...s,
    deeds: s.deeds.filter((d) => d.id !== id),
    intentions: s.intentions.map((i) => (i.deedId === id ? { ...i, deedId: undefined } : i)),
  })),

  addIntention: (i: Omit<Intention, "id">) => mut((s) => ({ ...s, intentions: [...s.intentions, { ...i, id: uid("i") }] })),
  removeIntention: (id: string) => mut((s) => ({ ...s, intentions: s.intentions.filter((i) => i.id !== id) })),
  completeIntention: (id: string, deed: Omit<Deed, "id" | "at">) => {
    const d = wheel.logDeed(deed);
    mut((s) => ({ ...s, intentions: s.intentions.map((i) => (i.id === id ? { ...i, deedId: d.id } : i)) }));
  },

  setCheckIn: (c: CheckIn) => mut((s) => ({ ...s, checkins: { ...s.checkins, [c.day]: c } })),

  addAim: (a: Omit<Aim, "id" | "created">) => {
    const aim: Aim = { ...a, id: uid("a"), created: dayKey() };
    mut((s) => ({ ...s, aims: [...s.aims, aim] }));
    return aim;
  },
  updateAim: (id: string, patch: Partial<Aim>) => mut((s) => ({ ...s, aims: s.aims.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
  removeAim: (id: string) => mut((s) => ({ ...s, aims: s.aims.filter((a) => a.id !== id), vows: s.vows.map((v) => (v.aimId === id ? { ...v, aimId: undefined } : v)) })),

  saveReview: (r: Review) => mut((s) => ({ ...s, reviews: [...s.reviews.filter((x) => x.week !== r.week), r] })),

  /** Replace the state with a merged copy from sync: its stamps are kept as they are, not restamped. */
  applySynced: (next: WheelState) => {
    state = next;
    persist(state);
    listeners.forEach((l) => l());
  },
  /** The whole wheel as a file: the SQLite database itself (or JSON where SQLite is unavailable). */
  exportFile: () => exportFile(state),
  /** Replace everything with a backup file (.sqlite / .db, or an older .json). */
  importFile: async (file: File) => {
    const prev = state;
    // an import replaces everything; stamping it makes the replacement travel to synced devices too
    state = stampChanges(prev, await importFile(file), Date.now());
    persist(state);
    listeners.forEach((l) => l());
    changeListeners.forEach((l) => l());
  },
};
