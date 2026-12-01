// The Kālacakra: four real cycles as concentric rings around the hub (ChU 7.15.1: as spokes to the nave, so all to prāṇa).
//   Day (ahorātra, PU 1.13) · lunar fortnights (PU 1.12) · the sun's two courses (PU 1.9) · a life of three pressings (ChU 3.16)
// Angle 0 is the top of every ring: midnight, the new moon, the December solstice, birth. The past is filled with what
// you did; the future is dashed, or filled with the projected branch.
import { useMemo, useState } from "react";
import { KOSHA, KOSHAS, SAVANA, TIME_QUALITY } from "@/lib/canon";
import { addDays, dayKey, dayPieces, dayStartMs, life, moon, parseDay, potency, solar, SYNODIC, type Trace, type WheelState } from "@/lib/engine";
import { fmtDay } from "./bits";

export type Mode = "now" | "past" | "future";
const C = 320;
const TAU = Math.PI * 2;
const pol = (r: number, a: number) => [C + r * Math.sin(a), C - r * Math.cos(a)] as const;
function sector(r0: number, r1: number, a0: number, a1: number) {
  const gap = 0.012 * (a1 - a0 < 0.2 ? 0.5 : 1);
  const s = a0 + gap / 2, e = a1 - gap / 2;
  const large = e - s > Math.PI ? 1 : 0;
  const [x0, y0] = pol(r1, s), [x1, y1] = pol(r1, e), [x2, y2] = pol(r0, e), [x3, y3] = pol(r0, s);
  return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r1},${r1} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}L${x2.toFixed(2)},${y2.toFixed(2)}A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)}Z`;
}
const arcPath = (r: number, a0: number, a1: number) => {
  const [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1);
  return `M${x0},${y0}A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
};

const RING = {
  /** The thread: today's continuous spans (BU 3.7.2), inside the hours. */
  thread: [99, 111] as const,
  day: [114, 130] as const,
  month: [138, 168] as const,
  year: [176, 214] as const,
  life: [222, 262] as const,
};

interface Seg {
  key: string;
  ring: keyof typeof RING;
  a0: number;
  a1: number;
  fill: string;
  opacity: number;
  when: "past" | "now" | "future";
  dashed?: boolean;
  title: string;
  lines: string[];
}

/** Day colour: share of the good vs the pleasant, magnitude by potency. */
function dayFill(sh: number, pr: number): { fill: string; opacity: number } {
  const tot = sh + pr;
  if (tot <= 0) return { fill: "var(--surface-3)", opacity: 1 };
  const m = Math.min(1, tot / 9);
  return sh >= pr ? { fill: "var(--accent)", opacity: 0.18 + 0.72 * m * (sh / tot) } : { fill: "var(--preyas)", opacity: 0.25 + 0.6 * m };
}

export function TimeWheel({ state, today, tr, mode, futureWeeks, now = new Date() }: { state: WheelState; today: string; tr: Trace; mode: Mode; futureWeeks?: number[]; now?: Date }) {
  const [hover, setHover] = useState<Seg | null>(null);
  const byDay = useMemo(() => new Map(tr.points.map((p) => [p.day, p])), [tr]);
  const lf = life(state.profile, now);
  const mn = moon(now);
  const sol = solar(now);

  const segs = useMemo(() => {
    const out: Seg[] = [];
    // DAY: 24 hours
    const todays = state.deeds.filter((d) => d.day === today);
    const hourNow = now.getHours() + now.getMinutes() / 60;
    for (let h = 0; h < 24; h++) {
      const ds = todays.filter((d) => new Date(d.at).getHours() === h);
      let sh = 0, pr = 0;
      for (const d of ds) { const x = potency(d); if (x >= 0) sh += x; else pr -= x; }
      const isDay = h >= 6 && h < 18;
      const when = h < Math.floor(hourNow) ? "past" : h === Math.floor(hourNow) ? "now" : "future";
      const f = ds.length ? dayFill(sh, pr) : { fill: isDay ? "var(--wh-day)" : "var(--wh-night)", opacity: 1 };
      out.push({
        key: `h${h}`, ring: "day", a0: (h / 24) * TAU, a1: ((h + 1) / 24) * TAU, ...f, when,
        title: `${String(h).padStart(2, "0")}:00 · ${isDay ? "day (prāṇa)" : "night (rayi)"}`,
        lines: ds.length ? ds.map((d) => `${d.quality === "preyas" ? "◦ " : "• "}${d.title}`) : [when === "future" ? "Still ahead" : "Nothing logged"],
      });
    }
    // THREAD: today's spans, continuous, each in its sheath's colour (the pleasant in its own; sustaining paler)
    const ds = dayStartMs(today);
    const dayLen = dayStartMs(addDays(today, 1)) - ds;
    const clk = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    for (const p of dayPieces(state.spans ?? [], today, now.getTime())) {
      const sp = p.span;
      const open = sp.end === null;
      out.push({
        key: `s${sp.id}`, ring: "thread", a0: ((p.from - ds) / dayLen) * TAU, a1: ((p.to - ds) / dayLen) * TAU,
        fill: sp.quality === "preyas" ? "var(--preyas)" : KOSHA[sp.kosha].color, opacity: sp.quality === "sustain" ? 0.4 : 0.9, when: open ? "now" : "past",
        title: `${clk(p.from)}–${open ? "now" : clk(p.to)} · ${sp.title}`,
        lines: [`${Math.round((p.to - p.from) / 60000)} min · ${KOSHA[sp.kosha].en} · ${TIME_QUALITY[sp.quality].en.toLowerCase()}`, ...(sp.vowId ? ["a vow, kept by doing it"] : []), ...(sp.notes ? [sp.notes] : [])],
      });
    }
    // MONTH: 30 tithis of the current lunation
    const newMoon = new Date(now.getTime() - mn.age * 86400000);
    for (let i = 0; i < 30; i++) {
      const d = new Date(newMoon.getTime() + (i + 0.5) * (SYNODIC / 30) * 86400000);
      const k = dayKey(d);
      const p = byDay.get(k);
      const when = k < today ? "past" : k === today ? "now" : "future";
      const shukla = i < 15;
      const f = when === "future" ? { fill: "transparent", opacity: 1 } : p ? dayFill(p.shreyas, p.preyas) : { fill: "var(--surface-3)", opacity: 0.6 };
      out.push({
        key: `t${i}`, ring: "month", a0: (i / 30) * TAU, a1: ((i + 1) / 30) * TAU, ...f, when, dashed: when === "future",
        title: `Tithi ${(i % 15) + 1} of the ${shukla ? "bright" : "dark"} fortnight · ${fmtDay(k, { weekday: "short", day: "numeric", month: "short" })}`,
        lines: p ? [`Good ${p.shreyas.toFixed(1)} · pleasant ${p.preyas.toFixed(1)}`, `Wholeness ${Math.round(p.purnata)}`] : [when === "future" ? "Ahead" : "No record"],
      });
    }
    // YEAR: 52 weeks from the December solstice
    const solStart = new Date(now.getTime() - sol.frac * 365.2422 * 86400000);
    for (let w = 0; w < 52; w++) {
      const start = dayKey(new Date(solStart.getTime() + w * 7 * 86400000));
      const end = addDays(start, 6);
      const pts: number[] = [];
      let sh = 0, pr = 0;
      for (let i = 0; i < 7; i++) { const p = byDay.get(addDays(start, i)); if (p) { pts.push(p.purnata); sh += p.shreyas; pr += p.preyas; } }
      const when = end < today ? "past" : start <= today ? "now" : "future";
      const fw = futureWeeks?.[w];
      let fill = "transparent", opacity = 1;
      if (pts.length) { fill = sh >= pr ? "var(--accent)" : "var(--preyas)"; opacity = 0.15 + 0.8 * (pts.reduce((a, b) => a + b, 0) / pts.length / 100); }
      else if (when === "future" && fw !== undefined) { fill = "var(--accent)"; opacity = 0.08 + 0.4 * (fw / 100); }
      else if (when !== "future") { fill = "var(--surface-3)"; opacity = 0.5; }
      out.push({
        key: `w${w}`, ring: "year", a0: (w / 52) * TAU, a1: ((w + 1) / 52) * TAU, fill, opacity, when, dashed: when === "future" && fw === undefined,
        title: `Week of ${fmtDay(start)} · ${w < 26 ? "Uttarāyaṇa, the sun's northern course" : "Dakṣiṇāyana, the southern course"}`,
        lines: pts.length ? [`Mean wholeness ${Math.round(pts.reduce((a, b) => a + b, 0) / pts.length)}`, `Good ${sh.toFixed(0)} · pleasant ${pr.toFixed(0)}`] : fw !== undefined && when === "future" ? [`Projected wholeness ${Math.round(fw)} (current path)`] : [when === "future" ? "Ahead" : "Before you began tracking"],
      });
    }
    // LIFE: years of a full span
    const span = state.profile.lifespan;
    const trackedYears = new Set(tr.points.filter((p) => p.shreyas + p.preyas > 0).map((p) => parseDay(p.day).getFullYear()));
    for (let y = 0; y < span; y++) {
      const sv = SAVANA.find((s) => y >= s.from && y < s.to) ?? SAVANA[2];
      let when: Seg["when"] = "future", fill = "transparent", opacity = 1;
      const calYear = lf ? (state.profile.birthYear ?? 0) + y : null;
      if (lf) {
        if (y < Math.floor(lf.age)) { when = "past"; fill = calYear && trackedYears.has(calYear) ? "var(--accent)" : "var(--text-4)"; opacity = calYear && trackedYears.has(calYear) ? 0.75 : 0.42; }
        else if (y === Math.floor(lf.age)) { when = "now"; fill = "var(--gold)"; opacity = 0.9; }
      }
      out.push({
        key: `y${y}`, ring: "life", a0: (y / span) * TAU, a1: ((y + 1) / span) * TAU, fill, opacity, when, dashed: when === "future",
        title: lf ? `Age ${y}${calYear ? ` · ${calYear}` : ""} · ${sv.iast}` : `Year ${y} · ${sv.iast}`,
        lines: [`${sv.en} (${sv.from}–${sv.to}): ${sv.gift}`],
      });
    }
    return out;
  }, [state, today, byDay, now, mn.age, sol.frac, lf, tr, futureWeeks]);

  const dim = (s: Seg) => {
    if (mode === "past") return s.when === "future" ? 0.35 : 1;
    if (mode === "future") return s.when === "past" ? 0.4 : 1;
    return s.ring === "day" || s.ring === "thread" || s.when === "now" ? 1 : 0.75;
  };
  const last = tr.points[tr.points.length - 1];
  const todayDeeds = state.deeds.filter((d) => d.day === today);
  const nowAngles = {
    thread: ((now.getHours() + now.getMinutes() / 60) / 24) * TAU,
    day: ((now.getHours() + now.getMinutes() / 60) / 24) * TAU,
    month: mn.frac * TAU,
    year: sol.frac * TAU,
    life: lf ? lf.frac * TAU : null,
  };
  const level = last?.level;
  const R = 82;
  const rp = (i: number, v: number) => pol((R * Math.max(4, v)) / 100, (i * TAU) / 5);

  return (
    <div className="relative">
      <svg viewBox="0 0 640 640" className="wh-svg" role="img" aria-label={`Time wheel. Wholeness ${Math.round(last?.purnata ?? 0)}. Moon: tithi ${mn.tithi}, ${mn.paksha === "shukla" ? "bright" : "dark"} fortnight. Sun: ${sol.ayana === "uttara" ? "northern" : "southern"} course.${lf ? ` Age ${Math.floor(lf.age)} of ${lf.span}.` : ""}`} onPointerLeave={() => setHover(null)}>
        <defs>
          {(Object.keys(RING) as (keyof typeof RING)[]).map((k) => <path key={k} id={`ring-${k}`} d={arcPath((RING[k][0] + RING[k][1]) / 2, -0.62, 0.62)} />)}
          {/* the thread band is too thin to carry its name; the day ring's label speaks for both */}
          <path id="ring-out" d={arcPath(292, -1.3, 1.3)} />
        </defs>
        {/* uttarāyaṇa / dakṣiṇāyana tint behind the year ring */}
        <path d={sector(RING.year[0] - 3, RING.year[1] + 3, 0, Math.PI)} fill="var(--accent-soft)" />
        <path d={sector(RING.year[0] - 3, RING.year[1] + 3, Math.PI, TAU)} fill="var(--gold-soft)" />
        {/* bright / dark fortnight tint behind the month ring */}
        <path d={sector(RING.month[0] - 3, RING.month[1] + 3, 0, Math.PI)} fill="rgba(255,255,255,0.035)" />
        {segs.map((s) => {
          const [r0, r1] = RING[s.ring];
          return (
            <path key={s.key} className="seg" d={sector(r0, r1, s.a0, s.a1)} fill={s.fill} fillOpacity={s.opacity} opacity={dim(s)}
              stroke={s.dashed ? "var(--line-2)" : "none"} strokeDasharray={s.dashed ? "3 3" : undefined}
              tabIndex={s.when === "now" ? 0 : -1} onPointerEnter={() => setHover(s)} onFocus={() => setHover(s)} onClick={() => setHover(s)} />
          );
        })}
        {/* savana bands */}
        {SAVANA.map((s, i) => {
          const span = state.profile.lifespan;
          const a0 = (s.from / span) * TAU, a1 = (Math.min(s.to, span) / span) * TAU;
          return <path key={s.id} d={sector(268, 274, a0, a1)} fill="var(--gold)" fillOpacity={0.35 + i * 0.25} />;
        })}
        {/* deeds of today as beads on the day ring */}
        {todayDeeds.map((d) => {
          const t = new Date(d.at);
          const a = ((t.getHours() + t.getMinutes() / 60) / 24) * TAU;
          const [x, y] = pol(122, a);
          return <circle key={d.id} cx={x} cy={y} r={4.2} fill={KOSHA[d.kosha].color} stroke="var(--bg)" strokeWidth={1.6} pointerEvents="none" />;
        })}
        {/* now-hands */}
        {(Object.keys(RING) as (keyof typeof RING)[]).map((k) => {
          const a = nowAngles[k];
          if (a === null) return null;
          const [x0, y0] = pol(RING[k][0] - 4, a), [x1, y1] = pol(RING[k][1] + 4, a);
          return <line key={k} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--gold)" strokeWidth={2.4} strokeLinecap="round" pointerEvents="none" />;
        })}
        {/* ring names along the top of each ring */}
        {[["day", (state.spans ?? []).length ? "TODAY · THE THREAD" : "TODAY · 24 HOURS"], ["month", mn.paksha === "shukla" ? "BRIGHT FORTNIGHT ☽" : "DARK FORTNIGHT"], ["year", "THE SUN'S YEAR"], ["life", lf ? `A LIFE OF ${state.profile.lifespan}` : "YOUR LIFE · ADD BIRTH YEAR"]].map(([k, label]) => (
          <text key={k} fontSize={9.5} letterSpacing={1.6} fontWeight={650} style={{ paintOrder: "stroke", stroke: "var(--bg)", strokeWidth: 3 }} fill="var(--text-2)" dy={3.5} pointerEvents="none">
            <textPath href={`#ring-${k}`} startOffset="50%" textAnchor="middle">{label}</textPath>
          </text>
        ))}
        <text fontSize={10} letterSpacing={1.2} fill="var(--text-3)" pointerEvents="none"><textPath href="#ring-out" startOffset="50%" textAnchor="middle">SMṚTI · PAST ← PRĀṆA · NOW → ĀŚĀ · FUTURE</textPath></text>
        {/* cardinal labels for the year */}
        <text x={C + 300} y={C + 4} textAnchor="end" fontSize={10} fill="var(--text-3)" pointerEvents="none">Uttarāyaṇa</text>
        <text x={C - 300} y={C + 4} textAnchor="start" fontSize={10} fill="var(--text-3)" pointerEvents="none">Dakṣiṇāyana</text>
        <text x={C} y={C + 290} textAnchor="middle" fontSize={10} fill="var(--text-3)" pointerEvents="none">midsummer · full moon · noon</text>
        {/* hub: five sheaths as a pentagon, wholeness in the middle */}
        <circle cx={C} cy={C} r={92} fill="var(--surface)" stroke="var(--line-2)" />
        {level && (
          <g pointerEvents="none">
            {[50, 100].map((g) => <polygon key={g} points={KOSHAS.map((_, i) => rp(i, g).join(",")).join(" ")} fill="none" stroke="var(--line)" />)}
            <polygon points={KOSHAS.map((k, i) => rp(i, level[k]).join(",")).join(" ")} fill="var(--accent-soft)" stroke="var(--accent-line)" strokeWidth={1.5} />
            {KOSHAS.map((k, i) => { const [x, y] = rp(i, level[k]); return <circle key={k} cx={x} cy={y} r={3.4} fill={KOSHA[k].color} />; })}
          </g>
        )}
        {hover ? (
          <g pointerEvents="none">
            <foreignObject x={C - 80} y={C - 52} width={160} height={104}>
              <div style={{ fontSize: 11.5, lineHeight: 1.35, textAlign: "center", color: "var(--text-2)", display: "flex", flexDirection: "column", justifyContent: "center", height: "100%", background: "color-mix(in srgb, var(--surface) 86%, transparent)", borderRadius: 12 }}>
                <b style={{ color: "var(--text)", fontSize: 12 }}>{hover.title}</b>
                {hover.lines.slice(0, 4).map((l, i) => <span key={i} style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l}</span>)}
              </div>
            </foreignObject>
          </g>
        ) : (
          <g pointerEvents="none">
            <text x={C} y={C + 6} textAnchor="middle" fontSize={44} fontFamily="var(--f-serif)" fill="var(--text)" style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 6, fontVariantNumeric: "tabular-nums" }}>{Math.round(last?.purnata ?? 0)}</text>
            <text x={C} y={C + 26} textAnchor="middle" fontSize={10} letterSpacing={1.4} fontWeight={650} fill="var(--text-3)" style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 4 }}>PŪRṆATĀ</text>
            <text x={C} y={C - 38} textAnchor="middle" fontSize={10.5} fill="var(--text-3)" style={{ paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 4 }}>{fmtDay(today, { weekday: "short", day: "numeric", month: "short" })}</text>
          </g>
        )}
      </svg>
      <div className="wh-legend mt-2 justify-center">
        <span><i className="kdot" style={{ background: "var(--accent)" }} /> good (śreyas)</span>
        <span><i className="kdot" style={{ background: "var(--preyas)" }} /> pleasant (preyas)</span>
        <span><i className="kdot" style={{ background: "var(--gold)" }} /> now</span>
        {(state.spans ?? []).length > 0 && <span><i className="kdot" style={{ background: "var(--text-3)", opacity: 0.5 }} /> sustaining (inner band)</span>}
        <span><i className="kdot" style={{ border: "1px dashed var(--line-3)" }} /> ahead</span>
        {KOSHAS.map((k) => <span key={k}><i className="kdot" style={{ background: KOSHA[k].color }} /> {KOSHA[k].en}</span>)}
      </div>
      <p className="mt-2 text-center text-[12.5px] text-text-3">
        Moon: tithi {((mn.tithi - 1) % 15) + 1}, {mn.paksha === "shukla" ? "bright (śukla) fortnight, prāṇa" : "dark (kṛṣṇa) fortnight, rayi"} · Sun: {sol.ayana === "uttara" ? "northern course (uttarāyaṇa)" : "southern course (dakṣiṇāyana)"}
        {lf && <> · {lf.savana.en}, age {Math.floor(lf.age)}</>}
      </p>
    </div>
  );
}
