"use client";
// The Wheel's data, local-first: kept in this browser only (localStorage), exportable as a JSON file.
import { useSyncExternalStore } from "react";
import { EMPTY_STATE, dayKey, type Aim, type CheckIn, type Deed, type Intention, type Review, type Vow, type WheelState, type Profile } from "./engine";
import { sampleState } from "./sample";

const KEY = "upasarathi:wheel";
let state: WheelState = EMPTY_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function load(): WheelState {
  if (loaded || typeof window === "undefined") return state;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<WheelState>;
      if (j && j.v === 1) state = { ...EMPTY_STATE, ...j, profile: { ...EMPTY_STATE.profile, ...j.profile } };
    }
  } catch {
    /* storage unavailable */
  }
  return state;
}
function save(next: WheelState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: memory only */
  }
  listeners.forEach((l) => l());
}
const mut = (f: (s: WheelState) => WheelState) => save(f(load()));
export const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function useWheel(): WheelState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    () => EMPTY_STATE,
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

  exportJson: () => JSON.stringify(load(), null, 1),
  importJson: (text: string) => {
    const j = JSON.parse(text) as WheelState;
    if (!j || j.v !== 1 || !Array.isArray(j.vows) || !Array.isArray(j.deeds)) throw new Error("Not a Wheel export");
    save({ ...EMPTY_STATE, ...j });
  },
};
