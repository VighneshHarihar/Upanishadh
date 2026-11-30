// Small shared pieces of the Wheel: verse chips, sheath chips, the kalā moon, stat tiles, sheets, charts.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconClose } from "@/components/Icons";
import { KOSHA, KOSHAS, refLabel, type Kosha } from "@/lib/canon";
import { ui } from "@/lib/ui";
import type { KoshaVec } from "@/lib/engine";

export const Cite = ({ id }: { id: string }) => (
  <button type="button" className="cite" onClick={() => ui.openVerse(id)} title="Read the passage">{refLabel(id)}</button>
);
export const Cites = ({ ids }: { ids: string[] }) => (
  <span className="inline-flex flex-wrap gap-1">{ids.map((r) => <Cite key={r} id={r} />)}</span>
);

export const KDot = ({ k, size = 9 }: { k: Kosha; size?: number }) => <i className="kdot" style={{ background: KOSHA[k].color, width: size, height: size }} aria-hidden />;
export const KChip = ({ k }: { k: Kosha }) => (
  <span className="kchip" title={`${KOSHA[k].iast}: ${KOSHA[k].domain}`}>
    <KDot k={k} /> {KOSHA[k].en}
  </span>
);

/** A moon of sixteen digits (PU 6.6): kalā 0–16 lit from the right, as the waxing moon. */
export function Moon({ kala, size = 28, title }: { kala: number; size?: number; title?: string }) {
  const f = Math.max(0, Math.min(16, kala)) / 16;
  const r = size / 2 - 1.5;
  const c = size / 2;
  // terminator ellipse: x-radius goes r → 0 → r as the moon fills; the lit side is the right half (+ the bulge)
  const rx = Math.abs(1 - 2 * f) * r;
  const sweepOuter = 1;
  const lit = f <= 0 ? "" : f >= 1 ? `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c} ${c + r} A ${r} ${r} 0 1 1 ${c} ${c - r} Z`
    : `M ${c} ${c - r} A ${r} ${r} 0 0 ${sweepOuter} ${c} ${c + r} A ${rx} ${r} 0 0 ${f < 0.5 ? 0 : 1} ${c} ${c - r} Z`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title ?? `${kala} of 16 digits`} style={{ flex: "none" }}>
      <title>{title ?? `Mastery: ${kala} of 16 kalās`}</title>
      <circle cx={c} cy={c} r={r} fill="var(--surface-3)" stroke="var(--line-3)" strokeWidth={1} />
      {lit && <path d={lit} fill="var(--gold)" />}
    </svg>
  );
}

export function Stat({ name, value, unit, desc, frac, refs, color }: { name: string; value: string; unit?: string; desc?: ReactNode; frac?: number | null; refs?: string[]; color?: string }) {
  return (
    <div className="wh-stat">
      <div className="flex items-center justify-between gap-2">
        <span className="n">{name}</span>
        {refs && <Cites ids={refs.slice(0, 1)} />}
      </div>
      <div className="v">{value}{unit && <small>{unit}</small>}</div>
      {frac !== undefined && frac !== null && <div className="m"><i style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%`, background: color }} /></div>}
      {desc && <div className="d">{desc}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    ref.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="wh-sheet-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wh-sheet" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="wh-grab" aria-hidden />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="display m-0 text-[22px]">{title}</h3>
          <button className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function KoshaPicker({ value, onChange }: { value: Kosha; onChange: (k: Kosha) => void }) {
  return (
    <div className="wh-pills" role="group" aria-label="Sheath">
      {KOSHAS.map((k) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} title={KOSHA[k].domain}>
          <KDot k={k} /> {KOSHA[k].en}
        </button>
      ))}
    </div>
  );
}

/** Pentagon radar of the five sheaths, with direct labels (identity never colour-alone). */
export function Radar({ level, ghost, size = 260, labels = true }: { level: KoshaVec; ghost?: KoshaVec; size?: number; labels?: boolean }) {
  const c = size / 2;
  const R = size / 2 - (labels ? 42 : 6);
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)] as const;
  };
  const poly = (l: KoshaVec) => KOSHAS.map((k, i) => pt(i, Math.max(2, l[k])).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="w-full" role="img" aria-label={`Five sheaths: ${KOSHAS.map((k) => `${KOSHA[k].en} ${Math.round(level[k])}`).join(", ")}`}>
      {[25, 50, 75, 100].map((g) => <polygon key={g} points={KOSHAS.map((_, i) => pt(i, g).join(",")).join(" ")} fill="none" stroke="var(--line-2)" strokeWidth={1} />)}
      {KOSHAS.map((_, i) => { const [x, y] = pt(i, 100); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="var(--line)" />; })}
      {ghost && <polygon points={poly(ghost)} fill="none" stroke="var(--text-3)" strokeDasharray="4 4" strokeWidth={1.5} />}
      <polygon points={poly(level)} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
      {KOSHAS.map((k, i) => { const [x, y] = pt(i, Math.max(2, level[k])); return <circle key={k} cx={x} cy={y} r={4.5} fill={KOSHA[k].color} stroke="var(--surface)" strokeWidth={2} />; })}
      {labels && KOSHAS.map((k, i) => {
        const [x, y] = pt(i, 128);
        return (
          <g key={k}>
            <text x={x} y={y - 4} textAnchor="middle" fontSize={12} fill="var(--text-2)" fontWeight={600}>{KOSHA[k].en}</text>
            <text x={x} y={y + 11} textAnchor="middle" fontSize={11.5} fill="var(--text-3)">{Math.round(level[k])}{ghost ? ` → ${Math.round(ghost[k])}` : ""}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Line chart with crosshair tooltip. Series share one y-axis 0–100. */
export interface Series { id: string; label: string; color: string; values: number[]; width?: number; dash?: string }
export function LineChart({ series, xLabels, height = 200, bands }: { series: Series[]; xLabels: string[]; height?: number; bands?: { color: string; lo: number[]; hi: number[] }[] }) {
  const W = 640;
  const H = height;
  const pad = { l: 30, r: 12, t: 10, b: 22 };
  const n = xLabels.length;
  const x = (i: number) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * (W - pad.l - pad.r));
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const [hover, setHover] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1)))));
  };
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const ticks = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <div className="relative">
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full" onPointerMove={onMove} onPointerLeave={() => setHover(null)} role="img" aria-label={series.map((s) => `${s.label}: ${Math.round(s.values[s.values.length - 1] ?? 0)}`).join(", ")}>
        {[0, 50, 100].map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke="var(--line)" />
            <text x={pad.l - 6} y={y(g) + 4} textAnchor="end" fontSize={10.5} fill="var(--text-4)">{g}</text>
          </g>
        ))}
        {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fontSize={10.5} fill="var(--text-4)">{xLabels[i]}</text>)}
        {bands?.map((b, j) => (
          <path key={j} d={`${path(b.hi)}${b.lo.map((v, i) => `L${x(b.lo.length - 1 - i).toFixed(1)},${y(b.lo[b.lo.length - 1 - i]).toFixed(1)}`).join("")}Z`} fill={b.color} opacity={0.14} />
        ))}
        {series.map((s) => <path key={s.id} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--line-3)" />}
        {hover !== null && series.map((s) => <circle key={s.id} cx={x(hover)} cy={y(s.values[hover] ?? 0)} r={4} fill={s.color} stroke="var(--surface)" strokeWidth={2} />)}
      </svg>
      {hover !== null && (
        <div className="wh-tip" style={{ left: `${Math.min(70, (x(hover) / W) * 100)}%`, top: 4 }}>
          <b>{xLabels[hover]}</b>
          {series.map((s) => (
            <div key={s.id} className="flex items-center gap-2"><i className="kdot" style={{ background: s.color }} /> {s.label} <b className="ml-auto num">{Math.round(s.values[hover] ?? 0)}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}

export const pct = (x: number | null, d = "–") => (x === null ? d : `${Math.round(x * 100)}`);
export const fmtDay = (k: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, opts);
};
