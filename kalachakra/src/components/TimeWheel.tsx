// The Kālacakra dial: one cycle at a time, drawn as a single ring around the hub (ChU 7.15.1: as spokes to the nave,
// so all to prāṇa). Four lenses: the day and its thread (PU 1.13, BU 3.7.2), the lunar fortnights (PU 1.12), the sun's
// two courses (PU 1.9) and a life of three pressings (ChU 3.16). Angle 0 is the top: midnight, the new moon, the
// December solstice, birth. The past is filled with what you did; what is ahead is left pale.
import { useMemo } from "react";
import { KOSHA, SAVANA, TIME_QUALITY } from "@/lib/canon";
import { addDays, dayKey, dayPieces, dayStartMs, life, moon, parseDay, potency, solar, SYNODIC, type Trace, type WheelState } from "@/lib/engine";
import { gaps } from "@/lib/thread";
import { fmtDay } from "./bits";

export type Lens = "day" | "moon" | "year" | "life";
export interface Seg {
  key: string;
  a0: number;
  a1: number;
  fill: string;
  opacity: number;
  when: "past" | "now" | "future";
  title: string;
  lines: string[];
  /** A span of the thread, editable from the detail. */
  spanId?: string;
}
interface Band { a0: number; a1: number; color: string; opacity: number }
interface Tick { a: number; label: string }

const TAU = Math.PI * 2;
const C = 170;
const R0 = 104;
const R1 = 140;
const pol = (r: number, a: number) => [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
function sector(r0: number, r1: number, a0: number, a1: number, gap = 0.008) {
  const g = Math.min(gap, (a1 - a0) / 4);
  const s = a0 + g, e = a1 - g;
  const large = e - s > Math.PI ? 1 : 0;
  const [x0, y0] = pol(r1, s), [x1, y1] = pol(r1, e), [x2, y2] = pol(r0, e), [x3, y3] = pol(r0, s);
  return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r1},${r1} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}L${x2.toFixed(2)},${y2.toFixed(2)}A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)}Z`;
}
const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** Day colour from the balance of the good and the pleasant; magnitude by potency. */
function balanceFill(sh: number, pr: number): { fill: string; opacity: number } {
  const tot = sh + pr;
  if (tot <= 0) return { fill: "var(--surface-3)", opacity: 1 };
  const m = Math.min(1, tot / 9);
  return sh >= pr ? { fill: "var(--accent)", opacity: 0.3 + 0.65 * m * (sh / tot) } : { fill: "var(--preyas)", opacity: 0.35 + 0.55 * m };
}

export interface LensModel {
  segs: Seg[];
  bands: Band[];
  ticks: Tick[];
  now: number | null;
  /** Above the number in the hub. */
  caption: string;
  legend: { color: string; label: string; opacity?: number }[];
}

/** Everything one lens draws. Pure apart from `now`. */
export function lensModel(lens: Lens, state: WheelState, today: string, tr: Trace, now: Date, futureWeeks?: number[]): LensModel {
  const byDay = new Map(tr.points.map((p) => [p.day, p]));
  const ms = now.getTime();
  if (lens === "day") {
    const ds = dayStartMs(today);
    const len = dayStartMs(addDays(today, 1)) - ds;
    const ang = (t: number) => ((t - ds) / len) * TAU;
    const segs: Seg[] = [];
    const ps = dayPieces(state.spans ?? [], today, ms);
    if (ps.length) {
      for (const p of ps) {
        const sp = p.span;
        const open = sp.end === null;
        segs.push({
          key: `s${sp.id}`, a0: ang(p.from), a1: Math.max(ang(p.to), ang(p.from) + 0.004), spanId: sp.id,
          fill: sp.quality === "preyas" ? "var(--preyas)" : KOSHA[sp.kosha].color, opacity: sp.quality === "sustain" ? 0.45 : 0.92, when: open ? "now" : "past",
          title: sp.title,
          lines: [`${clock(p.from)} – ${open ? "now" : clock(p.to)} · ${Math.round((p.to - p.from) / 60000)} min`, `${KOSHA[sp.kosha].en} · ${TIME_QUALITY[sp.quality].en.toLowerCase()}${sp.focus ? ` · ${sp.focus}` : ""}${sp.vowId ? " · a vow kept" : ""}`, ...(sp.notes ? [sp.notes] : [])],
        });
      }
      for (const g of gaps(state.spans, ds, Math.min(ds + len, ms)))
        segs.push({ key: `g${g.from}`, a0: ang(g.from), a1: ang(g.to), fill: "var(--surface-3)", opacity: 0.5, when: "past", title: "Untracked", lines: [`${clock(g.from)} – ${clock(g.to)}`, "The thread was stopped."] });
    } else {
      // no thread today: the hours, coloured by the moments logged in them
      const todays = state.deeds.filter((d) => d.day === today);
      for (let h = 0; h < 24; h++) {
        const inHour = todays.filter((d) => new Date(d.at).getHours() === h);
        let sh = 0, pr = 0;
        for (const d of inHour) { const x = potency(d); if (x >= 0) sh += x; else pr -= x; }
        const when = h < now.getHours() ? "past" : h === now.getHours() ? "now" : "future";
        const f = inHour.length ? balanceFill(sh, pr) : { fill: "var(--surface-3)", opacity: when === "future" ? 0.35 : 0.8 };
        segs.push({ key: `h${h}`, a0: (h / 24) * TAU, a1: ((h + 1) / 24) * TAU, ...f, when, title: `${String(h).padStart(2, "0")}:00`, lines: inHour.length ? inHour.map((d) => `${d.quality === "preyas" ? "◦" : "•"} ${d.title}`) : [when === "future" ? "Still ahead" : "Nothing logged"] });
      }
    }
    return {
      segs,
      bands: [{ a0: (6 / 24) * TAU, a1: (18 / 24) * TAU, color: "var(--gold)", opacity: 0.55 }, { a0: (18 / 24) * TAU, a1: TAU + (6 / 24) * TAU, color: "var(--text-4)", opacity: 0.4 }],
      ticks: [{ a: 0, label: "00" }, { a: TAU / 4, label: "06" }, { a: TAU / 2, label: "12" }, { a: (3 * TAU) / 4, label: "18" }],
      now: ang(ms),
      caption: now.toLocaleDateString(undefined, { weekday: "long" }),
      legend: ps.length
        ? [{ color: "var(--k-vijnana)", label: "Good, in its sheath's colour" }, { color: "var(--k-anna)", label: "Sustaining", opacity: 0.45 }, { color: "var(--preyas)", label: "Pleasant" }, { color: "var(--surface-3)", label: "Untracked" }]
        : [{ color: "var(--accent)", label: "The good led" }, { color: "var(--preyas)", label: "The pleasant led" }],
    };
  }
  if (lens === "moon") {
    const mn = moon(now);
    const newMoon = new Date(ms - mn.age * 86400000);
    const segs: Seg[] = [];
    for (let i = 0; i < 30; i++) {
      const k = dayKey(new Date(newMoon.getTime() + (i + 0.5) * (SYNODIC / 30) * 86400000));
      const p = byDay.get(k);
      const when = k < today ? "past" : k === today ? "now" : "future";
      const f = when === "future" ? { fill: "var(--surface-3)", opacity: 0.35 } : p ? balanceFill(p.shreyas, p.preyas) : { fill: "var(--surface-3)", opacity: 0.8 };
      segs.push({
        key: `t${i}`, a0: (i / 30) * TAU, a1: ((i + 1) / 30) * TAU, ...f, when,
        title: `Tithi ${(i % 15) + 1}, ${i < 15 ? "bright" : "dark"} fortnight`,
        lines: [fmtDay(k, { weekday: "short", day: "numeric", month: "short" }), ...(p ? [`Good ${p.shreyas.toFixed(1)} · pleasant ${p.preyas.toFixed(1)} · wholeness ${Math.round(p.purnata)}`] : [when === "future" ? "Ahead" : "No record"])],
      });
    }
    return {
      segs, bands: [{ a0: 0, a1: Math.PI, color: "var(--gold)", opacity: 0.6 }, { a0: Math.PI, a1: TAU, color: "var(--text-4)", opacity: 0.4 }],
      ticks: [{ a: 0, label: "New" }, { a: Math.PI, label: "Full" }],
      now: mn.frac * TAU, caption: `Tithi ${((mn.tithi - 1) % 15) + 1} · ${mn.paksha === "shukla" ? "waxing" : "waning"}`,
      legend: [{ color: "var(--accent)", label: "The good led" }, { color: "var(--preyas)", label: "The pleasant led" }, { color: "var(--gold)", label: "Inner arc: the bright half", opacity: 0.6 }],
    };
  }
  if (lens === "year") {
    const sol = solar(now);
    const solStart = new Date(ms - sol.frac * 365.2422 * 86400000);
    const segs: Seg[] = [];
    for (let w = 0; w < 52; w++) {
      const start = dayKey(new Date(solStart.getTime() + w * 7 * 86400000));
      const end = addDays(start, 6);
      const pts: number[] = [];
      let sh = 0, pr = 0;
      for (let i = 0; i < 7; i++) { const p = byDay.get(addDays(start, i)); if (p) { pts.push(p.purnata); sh += p.shreyas; pr += p.preyas; } }
      const when = end < today ? "past" : start <= today ? "now" : "future";
      const fw = futureWeeks?.[w];
      const mean = pts.length ? pts.reduce((a, b) => a + b, 0) / pts.length : 0;
      let fill = "var(--surface-3)", opacity = when === "future" ? 0.35 : 0.8;
      if (pts.length) { fill = sh >= pr ? "var(--accent)" : "var(--preyas)"; opacity = 0.25 + 0.7 * (mean / 100); }
      else if (when === "future" && fw !== undefined) { fill = "var(--accent)"; opacity = 0.1 + 0.45 * (fw / 100); }
      segs.push({
        key: `w${w}`, a0: (w / 52) * TAU, a1: ((w + 1) / 52) * TAU, fill, opacity, when, title: `Week of ${fmtDay(start)}`,
        lines: [w < 26 ? "Uttarāyaṇa, the northern course" : "Dakṣiṇāyana, the southern course", ...(pts.length ? [`Mean wholeness ${Math.round(mean)} · good ${sh.toFixed(0)} · pleasant ${pr.toFixed(0)}`] : fw !== undefined && when === "future" ? [`Projected wholeness ${Math.round(fw)} on your current path`] : [when === "future" ? "Ahead" : "Before you began"])],
      });
    }
    return {
      segs, bands: [{ a0: 0, a1: Math.PI, color: "var(--accent)", opacity: 0.6 }, { a0: Math.PI, a1: TAU, color: "var(--gold)", opacity: 0.6 }],
      ticks: [{ a: 0, label: "Dec" }, { a: Math.PI / 2, label: "Mar" }, { a: Math.PI, label: "Jun" }, { a: (3 * Math.PI) / 2, label: "Sep" }],
      now: sol.frac * TAU, caption: sol.ayana === "uttara" ? "Northern course" : "Southern course",
      legend: [{ color: "var(--accent)", label: "Weeks the good led" }, { color: "var(--preyas)", label: "The pleasant led" }, { color: "var(--accent)", label: "Inner arc: northern course", opacity: 0.6 }, { color: "var(--gold)", label: "southern course", opacity: 0.6 }],
    };
  }
  // life
  const lf = life(state.profile, now);
  const span = state.profile.lifespan;
  const trackedYears = new Set(tr.points.filter((p) => p.shreyas + p.preyas > 0).map((p) => parseDay(p.day).getFullYear()));
  const segs: Seg[] = [];
  for (let y = 0; y < span; y++) {
    const sv = SAVANA.find((s) => y >= s.from && y < s.to) ?? SAVANA[2];
    const cal = lf ? (state.profile.birthYear ?? 0) + y : null;
    let when: Seg["when"] = "future", fill = "var(--surface-3)", opacity = 0.35;
    if (lf && y < Math.floor(lf.age)) { when = "past"; fill = cal && trackedYears.has(cal) ? "var(--accent)" : "var(--text-4)"; opacity = cal && trackedYears.has(cal) ? 0.85 : 0.45; }
    else if (lf && y === Math.floor(lf.age)) { when = "now"; fill = "var(--gold)"; opacity = 0.95; }
    segs.push({ key: `y${y}`, a0: (y / span) * TAU, a1: ((y + 1) / span) * TAU, fill, opacity, when, title: lf ? `Age ${y}${cal ? ` · ${cal}` : ""}` : `Year ${y}`, lines: [`${sv.en} (${sv.iast})`, `${sv.from}–${sv.to}: ${sv.gift}`] });
  }
  return {
    segs, bands: SAVANA.map((s, i) => ({ a0: (s.from / span) * TAU, a1: (Math.min(s.to, span) / span) * TAU, color: "var(--gold)", opacity: 0.3 + i * 0.3 })),
    ticks: [{ a: 0, label: "0" }, ...SAVANA.slice(1).map((s) => ({ a: (s.from / span) * TAU, label: String(s.from) }))],
    now: lf ? lf.frac * TAU : null, caption: lf ? `Age ${Math.floor(lf.age)} of ${span}` : "Add your birth year",
    legend: [{ color: "var(--accent)", label: "Years you tracked" }, { color: "var(--text-4)", label: "Lived" }, { color: "var(--gold)", label: "Inner arc: the three pressings", opacity: 0.6 }],
  };
}

/** The dial itself. Segments are buttons: tap one to read it below. */
export function Dial({ model, value, label, selected, onSelect }: { model: LensModel; value: number; label: string; selected: string | null; onSelect: (s: Seg) => void }) {
  const a = model.now;
  return (
    <svg viewBox="0 0 340 340" className="wh-svg mx-auto max-w-[420px]" role="group" aria-label={`${label}: ${model.caption}`}>
      <circle cx={C} cy={C} r={(R0 + R1) / 2} fill="none" stroke="var(--surface-2)" strokeWidth={R1 - R0} />
      {model.bands.map((b, i) => <path key={i} d={sector(R0 - 9, R0 - 5, b.a0, b.a1, 0.004)} fill={b.color} fillOpacity={b.opacity} />)}
      {model.segs.map((s) => {
        const sel = s.key === selected;
        return (
          <path key={s.key} className="seg" d={sector(R0, R1, s.a0, s.a1, model.segs.length > 40 ? 0.006 : 0.01)} fill={s.fill} fillOpacity={s.opacity}
            stroke={sel ? "var(--text)" : "none"} strokeWidth={sel ? 2 : 0} role="button" tabIndex={s.when === "now" ? 0 : -1} aria-label={`${s.title}. ${s.lines.join(". ")}`}
            onClick={() => onSelect(s)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(s); } }} />
        );
      })}
      {model.ticks.map((t) => {
        const [x, y] = pol(R1 + 20, t.a);
        return <text key={t.label} x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--text-3)" pointerEvents="none">{t.label}</text>;
      })}
      {a !== null && (
        <g pointerEvents="none">
          <line x1={pol(R0 - 3, a)[0]} y1={pol(R0 - 3, a)[1]} x2={pol(R1 + 3, a)[0]} y2={pol(R1 + 3, a)[1]} stroke="var(--gold)" strokeWidth={2.5} strokeLinecap="round" />
          <circle cx={pol(R1 + 8, a)[0]} cy={pol(R1 + 8, a)[1]} r={4.5} fill="var(--gold)" stroke="var(--bg)" strokeWidth={2} />
        </g>
      )}
      <g pointerEvents="none">
        <text x={C} y={C - 34} textAnchor="middle" fontSize={12} fill="var(--text-2)">{model.caption}</text>
        <text x={C} y={C + 12} textAnchor="middle" fontSize={50} fontFamily="var(--f-serif)" fill="var(--text)" style={{ fontVariantNumeric: "tabular-nums" }}>{Math.round(value)}</text>
        <text x={C} y={C + 32} textAnchor="middle" fontSize={9.5} letterSpacing={1.6} fontWeight={650} fill="var(--text-3)">WHOLENESS</text>
      </g>
    </svg>
  );
}

/** A small progress ring (Activity-ring style) for one cycle: how far through it you are. */
export function CycleRing({ frac, color, size = 52 }: { frac: number | null; color: string; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  const f = frac === null ? 0 : Math.max(0, Math.min(1, frac));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={6} />
      {frac !== null && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${c * f} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
    </svg>
  );
}

/** How far through each cycle “now” is. */
export function useCycles(state: WheelState, now: Date) {
  return useMemo(() => {
    const mn = moon(now);
    const sol = solar(now);
    const lf = life(state.profile, now);
    return {
      day: { frac: (now.getHours() + now.getMinutes() / 60) / 24, value: now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) },
      moon: { frac: mn.frac, value: `Tithi ${((mn.tithi - 1) % 15) + 1}` },
      year: { frac: sol.frac, value: sol.ayana === "uttara" ? "Northern" : "Southern" },
      life: { frac: lf ? lf.frac : null, value: lf ? `${Math.floor(lf.age)} of ${lf.span}` : "Add year" },
    };
  }, [state.profile, now]);
}
