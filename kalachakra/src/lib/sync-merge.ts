// Merging two copies of the wheel, record by record. Every record has a key ("v:<vow id>", "d:<deed id>",
// "c:<day>", "profile", …) and a stamp: when it last changed, and whether that change was a deletion.
// For each key the newer stamp wins, so edits made on two devices both survive, a deletion travels like an
// edit, and when the same record changed on both, the most recent change is kept.
import { EMPTY_STATE, type Activity, type Focus, type Aim, type CheckIn, type Deed, type Intention, type Profile, type Review, type Span, type Stamp, type Vow, type WheelState } from "./engine.ts";
import { repair } from "./thread.ts";

type Rec = Vow | Deed | Intention | CheckIn | Aim | Review | Profile | Activity | Focus | Span;

/** Every record of a state, by key. */
export function records(s: WheelState): Map<string, Rec> {
  const m = new Map<string, Rec>();
  m.set("profile", s.profile);
  for (const v of s.vows) m.set(`v:${v.id}`, v);
  for (const d of s.deeds) m.set(`d:${d.id}`, d);
  for (const i of s.intentions) m.set(`i:${i.id}`, i);
  for (const c of Object.values(s.checkins)) m.set(`c:${c.day}`, c);
  for (const a of s.aims) m.set(`a:${a.id}`, a);
  for (const r of s.reviews) m.set(`r:${r.week}`, r);
  for (const k of s.activities ?? []) m.set(`k:${k.id}`, k);
  for (const f of s.focuses ?? []) m.set(`f:${f.id}`, f);
  for (const x of s.spans ?? []) m.set(`s:${x.id}`, x);
  return m;
}

function build(recs: Map<string, Rec>, stamps: Record<string, Stamp>): WheelState {
  const st: WheelState = { ...EMPTY_STATE, profile: { ...EMPTY_STATE.profile }, vows: [], deeds: [], intentions: [], checkins: {}, aims: [], reviews: [], activities: [], focuses: [], spans: [], stamps };
  for (const [k, r] of recs) {
    const kind = k === "profile" ? "profile" : k.slice(0, 2);
    if (kind === "profile") st.profile = r as Profile;
    else if (kind === "v:") st.vows.push(r as Vow);
    else if (kind === "d:") st.deeds.push(r as Deed);
    else if (kind === "i:") st.intentions.push(r as Intention);
    else if (kind === "c:") st.checkins[(r as CheckIn).day] = r as CheckIn;
    else if (kind === "a:") st.aims.push(r as Aim);
    else if (kind === "r:") st.reviews.push(r as Review);
    else if (kind === "k:") st.activities.push(r as Activity);
    else if (kind === "f:") st.focuses.push(r as Focus);
    else if (kind === "s:") st.spans.push(r as Span);
  }
  const by = <T>(f: (x: T) => string) => (a: T, b: T) => (f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : 0);
  st.vows.sort(by((v: Vow) => `${v.created}|${v.id}`));
  st.deeds.sort(by((d: Deed) => `${d.at}|${d.id}`));
  st.intentions.sort(by((i: Intention) => `${i.day}|${i.id}`));
  st.aims.sort(by((a: Aim) => `${a.created}|${a.id}`));
  st.reviews.sort(by((r: Review) => r.week));
  st.activities.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  st.focuses.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  // Two devices may each have switched while apart. Overlaps are resolved the same way on every device (a span that
  // runs into the next ends where the next begins; gaps are kept), so all devices converge on one thread.
  st.spans = repair(st.spans);
  return st;
}

/**
 * Stamp what changed between two states: new or edited records get `now`, removed ones get a deletion stamp.
 * Unchanged records keep their stamp. Records are compared by reference first, then by content.
 */
export function stampChanges(prev: WheelState, next: WheelState, now: number): WheelState {
  const a = records(prev);
  const b = records(next);
  const stamps: Record<string, Stamp> = { ...(prev.stamps ?? {}), ...(next.stamps ?? {}) };
  let changed = false;
  for (const [k, r] of b) {
    const old = a.get(k);
    if (old === r) continue;
    if (old && JSON.stringify(old) === JSON.stringify(r)) continue;
    stamps[k] = { at: now };
    changed = true;
  }
  for (const k of a.keys())
    if (!b.has(k)) {
      stamps[k] = { at: now, del: 1 };
      changed = true;
    }
  return changed || next.stamps !== stamps ? { ...next, stamps } : next;
}

/** Merge a remote copy into the local one. */
export function merge(local: WheelState, remote: WheelState): WheelState {
  const lr = records(local);
  const rr = records(remote);
  const ls = local.stamps ?? {};
  const rs = remote.stamps ?? {};
  const keys = new Set([...lr.keys(), ...rr.keys(), ...Object.keys(ls), ...Object.keys(rs)]);
  const out = new Map<string, Rec>();
  const stamps: Record<string, Stamp> = {};
  for (const k of keys) {
    // A record without a stamp predates syncing: it counts as older than any stamped change.
    const L = ls[k] ?? (lr.has(k) ? { at: 0 } : undefined);
    const R = rs[k] ?? (rr.has(k) ? { at: 0 } : undefined);
    const useRemote = !L || (R !== undefined && R.at > L.at);
    const win = useRemote ? R! : L!;
    if (ls[k] || rs[k]) stamps[k] = useRemote ? (rs[k] ?? win) : (ls[k] ?? win);
    if (win.del) continue;
    let rec = (useRemote ? rr.get(k) : lr.get(k)) ?? (useRemote ? lr.get(k) : rr.get(k));
    if (k === "profile" && rec) {
      // a profile is a few independent settings: an empty one never erases a value set elsewhere
      const other = (useRemote ? lr.get(k) : rr.get(k)) as Profile | undefined;
      const p = rec as Profile;
      rec = { ...p, birthYear: p.birthYear ?? other?.birthYear, onboarded: p.onboarded || Boolean(other?.onboarded) };
      if (rec.birthYear === undefined) delete (rec as Profile).birthYear;
    }
    if (rec) out.set(k, rec);
  }
  return build(out, stamps);
}

/** True when two states hold the same records and stamps (so nothing needs to be saved or sent). */
export function sameData(a: WheelState, b: WheelState): boolean {
  const ar = records(a);
  const br = records(b);
  if (ar.size !== br.size) return false;
  for (const [k, r] of ar) {
    const o = br.get(k);
    if (!o || JSON.stringify(r) !== JSON.stringify(o)) return false;
  }
  const as = a.stamps ?? {};
  const bs = b.stamps ?? {};
  const ka = Object.keys(as);
  if (ka.length !== Object.keys(bs).length) return false;
  return ka.every((k) => bs[k] && bs[k].at === as[k].at && Boolean(bs[k].del) === Boolean(as[k].del));
}
