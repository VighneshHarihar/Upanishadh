// The wheel's state in memory, backed by the on-device SQLite database (./persist.ts). Reads are synchronous
// for the UI; every change is saved to the database shortly after.
import { useSyncExternalStore } from "react";
import { EMPTY_STATE, dayKey, type Aim, type CheckIn, type Deed, type Intention, type Review, type Span, type Vow, type WheelState, type Profile } from "./engine";
import { DEFAULT_ACTIVITIES, DEFAULT_FOCUSES, DEFAULT_FOCUS_OF, type Activity, type Focus } from "./canon";
import { sampleState } from "./sample";
import { exportFile, importFile, openStore, persist } from "./persist";
import { stampChanges } from "./sync-merge";
import { ThreadError, annotate, moveEnd, moveStart, paint, relabel, remove, split, stop, switchTo, type Snap } from "./thread";

let state: WheelState = EMPTY_STATE;
const listeners = new Set<() => void>();

/**
 * A wheel with no activities yet gets the default day, sheath by sheath; one with no focuses gets ChronoLog's six,
 * and default activities from before focuses existed get theirs (stable ids, so devices seeding them agree).
 */
const seeded = (s: WheelState): WheelState => {
  let out = s.activities?.length ? s : { ...s, activities: DEFAULT_ACTIVITIES.map((a) => ({ ...a })) };
  if (!out.focuses?.length)
    out = {
      ...out,
      focuses: DEFAULT_FOCUSES.map((f) => ({ ...f })),
      activities: out.activities.map((a) => (!a.focusId && DEFAULT_FOCUS_OF[a.id] ? { ...a, focusId: DEFAULT_FOCUS_OF[a.id] } : a)),
    };
  return out;
};

/** Load the database before the first render. */
export async function initStore() {
  const loaded = await openStore();
  const withActs = seeded({ ...EMPTY_STATE, ...loaded });
  state = withActs === loaded ? loaded : stampChanges(loaded, withActs, Date.now());
  if (state !== loaded) persist(state);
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

/**
 * Apply one change to the thread. Returns an error message instead of saving when the change would break the thread.
 * A saṅkalpa begun on the thread is kept by that span (its deed is the span); it is released if the span goes.
 */
function threadOp(f: (spans: Span[], now: number) => Span[]): string | null {
  const s = load();
  let spans: Span[];
  try {
    spans = f(s.spans, Date.now());
  } catch (e) {
    if (e instanceof ThreadError) return e.message;
    throw e;
  }
  if (spans === s.spans) return null;
  const byIntent = new Map(spans.filter((x) => x.intentionId).map((x) => [x.intentionId!, x.id]));
  const intentions = s.intentions.map((i) => {
    const sid = byIntent.get(i.id);
    if (sid && !i.deedId) return { ...i, deedId: `s:${sid}` };
    if (i.deedId?.startsWith("s:") && !spans.some((x) => `s:${x.id}` === i.deedId && x.intentionId === i.id)) {
      if (sid) return { ...i, deedId: `s:${sid}` };
      const { deedId: _d, ...rest } = i;
      return rest;
    }
    return i;
  });
  save({ ...s, spans, intentions });
  return null;
}

export const wheel = {
  get: load,
  replace: (s: WheelState) => save(s),
  loadSample: () => save(sampleState(dayKey(), 108, Date.now())),
  reset: () => save(seeded({ ...EMPTY_STATE, profile: { ...EMPTY_STATE.profile } })),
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

  // ── kriyā: the activities of the day ──
  addActivity: (a: Omit<Activity, "id" | "order">) => {
    const act: Activity = { ...a, id: uid("k"), order: Math.max(0, ...load().activities.map((x) => x.order)) + 1 };
    mut((s) => ({ ...s, activities: [...s.activities, act] }));
    return act;
  },
  updateActivity: (id: string, patch: Partial<Activity>) => mut((s) => ({
    ...s,
    activities: s.activities.map((a) => {
      if (a.id !== id) return a;
      const next = { ...a, ...patch };
      if (!next.focusId) delete next.focusId;
      if (!next.rest) delete next.rest;
      return next;
    }),
  })),

  // ── lakṣya: focus labels ──
  addFocus: (f: Pick<Focus, "title" | "color">) => {
    const focus: Focus = { ...f, id: uid("f"), order: Math.max(0, ...load().focuses.map((x) => x.order)) + 1 };
    mut((s) => ({ ...s, focuses: [...s.focuses, focus] }));
    return focus;
  },
  updateFocus: (id: string, patch: Partial<Focus>) => mut((s) => ({ ...s, focuses: s.focuses.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),

  // ── the thread (BU 3.7.2): every change keeps it continuous, or is refused with a reason ──
  thread: {
    /** Begin something now (or `minutesAgo`): whatever was being done ends at that instant. */
    begin: (snap: Snap, minutesAgo = 0) => threadOp((sp, now) => switchTo(sp, snap, now - Math.max(0, minutesAgo) * 60000, uid("s"), now)),
    /** Stop: nothing is tracked until the next start. */
    stop: () => threadOp((sp, now) => stop(sp, now)),
    paint: (snap: Snap, from: number, to: number) => threadOp((sp, now) => paint(sp, snap, from, to, () => uid("s"), now)),
    moveStart: (id: string, to: number) => threadOp((sp, now) => moveStart(sp, id, to, now)),
    moveEnd: (id: string, to: number) => threadOp((sp, now) => moveEnd(sp, id, to, now)),
    split: (id: string, at: number, snap?: Snap) => threadOp((sp, now) => split(sp, id, at, uid("s"), now, snap)),
    relabel: (id: string, snap: Snap) => threadOp((sp) => relabel(sp, id, snap)),
    annotate: (id: string, patch: Partial<Pick<Span, "notes" | "vidya" | "shraddha" | "upanishad">>) => threadOp((sp) => annotate(sp, id, patch)),
    remove: (id: string, merge = false) => threadOp((sp) => remove(sp, id, merge)),
  },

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
    state = stampChanges(prev, seeded({ ...EMPTY_STATE, ...(await importFile(file)) }), Date.now());
    persist(state);
    listeners.forEach((l) => l());
    changeListeners.forEach((l) => l());
  },
};
