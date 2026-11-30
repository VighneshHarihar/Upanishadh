// A deterministic sample wheel: 84 days of a plausible life, so a first visit shows every view alive.
import type { Kosha } from "./canon.ts";
import { addDays, rng, type CheckIn, type Deed, type Vow, type WheelState, type Aim, type Intention } from "./engine.ts";

export function sampleState(today: string, seed = 108): WheelState {
  const r = rng(seed);
  const start = addDays(today, -83);
  const vows: Vow[] = [
    { id: "v-sleep", title: "Asleep by 11 pm", kosha: "anna", sphere: "outer", cadence: 6, minutes: 0, ember: "Screens off by 11", created: start, keystone: true },
    { id: "v-move", title: "Move for 30 minutes", kosha: "anna", sphere: "outer", cadence: 4, minutes: 30, ember: "Ten squats", created: start },
    { id: "v-breath", title: "Ten minutes of breathwork", kosha: "prana", sphere: "outer", cadence: 7, minutes: 10, ember: "Three slow breaths", created: addDays(start, 10) },
    { id: "v-journal", title: "Evening journal", kosha: "manas", sphere: "inner", cadence: 5, minutes: 10, ember: "One line", created: start },
    { id: "v-deep", title: "Deep work, 90 minutes", kosha: "vijnana", sphere: "outer", cadence: 5, minutes: 90, ember: "Ten focused minutes", created: start, aimId: "a-craft" },
    { id: "v-read", title: "Read 20 pages", kosha: "vijnana", sphere: "inner", cadence: 6, minutes: 30, ember: "Read one page", created: addDays(start, 20) },
    { id: "v-sit", title: "Meditate 15 minutes", kosha: "ananda", sphere: "inner", cadence: 7, minutes: 15, ember: "One minute of silence", created: addDays(start, 30), aimId: "a-still" },
  ];
  const aims: Aim[] = [
    { id: "a-craft", title: "Ship my own product", boon: "fire", kosha: "vijnana", why: "To make something useful with my own hands", by: addDays(today, 200), metric: { unit: "users", current: 40, target: 1000, growth: 0.08 }, created: start },
    { id: "a-home", title: "Be fully present at home", boon: "peace", kosha: "manas", why: "My people deserve my attention, not my leftovers", by: addDays(today, 120), created: start },
    { id: "a-still", title: "A mind that can sit still", boon: "truth", kosha: "ananda", why: "To know what I am beneath the noise", by: addDays(today, 365), created: addDays(start, 30) },
  ];
  // Each vow's underlying adherence drifts: a dip in weeks 5–6 (a hard fortnight), then recovery.
  const baseP: Record<string, number> = { "v-sleep": 0.7, "v-move": 0.5, "v-breath": 0.75, "v-journal": 0.6, "v-deep": 0.65, "v-read": 0.7, "v-sit": 0.6 };
  const deeds: Deed[] = [];
  const checkins: Record<string, CheckIn> = {};
  const intentions: Intention[] = [];
  let id = 0;
  const nid = () => `d${++id}`;
  for (let i = 0; i < 84; i++) {
    const day = addDays(start, i);
    const dip = i >= 28 && i < 42 ? 0.45 : 1;
    const growth = 1 + Math.min(0.25, i / 300);
    let good = 0;
    let bad = 0;
    for (const [vi, v] of vows.entries()) {
      if (v.created > day) continue;
      if (i === 83 && vi > 2) continue; // today is only partly lived
      const p = Math.min(0.97, baseP[v.id] * dip * growth);
      const roll = r();
      if (roll < p) {
        const full = r() < 0.86;
        const k = r();
        deeds.push({
          id: nid(), day, at: `${day}T${String(i === 83 ? 6 + Math.floor(r() * 3) : 6 + Math.floor(r() * 15)).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}:00`,
          title: full ? v.title : v.ember, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", minutes: full ? Math.round(v.minutes * (0.8 + r() * 0.5)) : 0,
          vowId: v.id, planned: true, ember: !full, vidya: k < 0.7, shraddha: k < 0.55, upanishad: r() < 0.45,
        });
        good++;
      } else if (dip < 1 && r() < 0.35) {
        deeds.push({ id: nid(), day, at: `${day}T${String(9 + Math.floor(r() * 13)).padStart(2, "0")}:10:00`, title: v.ember, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", minutes: 0, vowId: v.id, planned: true, ember: true });
        good++;
      }
    }
    // unplanned deeds and pleasant indulgences
    const past = i < 83;
    if (r() < 0.25 && past) deeds.push({ id: nid(), day, at: `${day}T18:30:00`, title: pick(r, ["Helped a colleague", "Cooked for family", "Long walk with a friend", "Called my mother"]), kosha: pick(r, ["manas", "ananda", "anna"] as Kosha[]), sphere: "inner", quality: "shreyas", minutes: 30, planned: false, shraddha: true });
    const pPre = i >= 28 && i < 42 ? 0.75 : i >= 77 ? 0.4 : 0.32 - Math.min(0.12, i / 500);
    if (r() < pPre && past) {
      deeds.push({ id: nid(), day, at: `${day}T${String(20 + Math.floor(r() * 3))}:40:00`, title: pick(r, ["Doom-scrolled", "Late-night series binge", "Junk food", "Skipped workout for the couch"]), kosha: pick(r, ["manas", "anna", "prana"] as Kosha[]), sphere: "outer", quality: "preyas", minutes: 30 + Math.floor(r() * 60), planned: false });
      bad++;
    }
    if (r() < 0.3) {
      const k: Kosha = pick(r, ["manas", "vijnana", "anna"] as Kosha[]);
      intentions.push({ id: `i${i}`, day, title: pick(r, ["Clear the inbox to zero", "Plan the week", "Write the proposal draft", "Fix the bike"]), kosha: k, sphere: "outer", deedId: r() < 0.6 * dip + 0.2 && past ? `x${i}` : undefined });
    }
    if (r() < 0.82 && past) {
      const sleep = Math.round((6 + r() * 2.2 + (dip < 1 ? -0.8 : 0)) * 2) / 2;
      const ahara = Math.max(1, Math.min(5, Math.round(3 + (good - bad * 1.5) / 3 + (r() - 0.5) * 1.4)));
      // clarity tomorrow will follow intake and sleep: we set today's sattva from yesterday's inputs
      const prev = checkins[addDays(day, -1)];
      const sattva = Math.max(8, Math.min(85, 30 + (prev ? (prev.ahara - 3) * 9 + (prev.sleep - 7) * 7 : 0) + good * 3 - bad * 6 + (r() - 0.5) * 18));
      const tamas = Math.max(5, Math.min(70, 30 - (sleep - 7) * 10 + bad * 8 - good * 2 + (r() - 0.5) * 14));
      const rajas = Math.max(5, 100 - sattva - tamas);
      const t = sattva + rajas + tamas;
      const rate = (x: number) => Math.max(1, Math.min(5, Math.round(x)));
      checkins[day] = {
        day, sattva: (100 * sattva) / t, rajas: (100 * rajas) / t, tamas: (100 * tamas) / t,
        horses: rate(2.4 + good / 5 - bad * 1.2 + (r() - 0.5) * 1.4), reins: rate(2.6 + good / 6 - bad + (r() - 0.5) * 1.4), driver: rate(2.9 + good / 7 - bad * 0.6 + (r() - 0.5) * 1.2),
        sleep, ahara, damyata: bad === 0 || r() < 0.3, datta: r() < 0.45, dayadhvam: r() < 0.6,
        witness: r() < 0.4 ? pick(r, ["Noticed the urge to check the phone and let it pass.", "Irritated in the meeting; watched it rise and fall.", "Felt light after the walk.", "Tired, but the ember kept the thread.", "The mind ran ahead to tomorrow all day.", "Quiet joy while cooking."]) : "",
      };
    }
  }
  // resolve sample intention links into real deeds
  for (const it of intentions)
    if (it.deedId) {
      const d: Deed = { id: nid(), day: it.day, at: `${it.day}T15:00:00`, title: it.title, kosha: it.kosha, sphere: it.sphere, quality: "shreyas", minutes: 45, planned: true, vidya: true };
      deeds.push(d);
      it.deedId = d.id;
    }
  return { v: 1, profile: { birthYear: new Date().getFullYear() - 31, lifespan: 116, onboarded: true }, vows, deeds, intentions, checkins, aims, reviews: [] };
}
function pick<T>(r: () => number, xs: T[]): T {
  return xs[Math.floor(r() * xs.length)];
}
