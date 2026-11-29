"use client";
// Āśā, hope (ChU 7.14.1): the branches of what can be (PU 1.9–10, ChU 5.10), the ceiling hidden in the seed
// (ChU 6.12.2), aims held as three boons (KaU 1.1), and the span of a life (ChU 3.16, IU 2).
import { useEffect, useMemo, useState } from "react";
import { BOON, BRANCH, KOSHA, KOSHAS, SAVANA, type Boon, type BranchId, type Kosha } from "@/lib/wheel/canon";
import { addDays, ceilings, daysBetween, life, simInput, simulate, vowStats, weeksToTarget, zeroVec, type BranchResult, type Trace, type WhatIf, type WheelState } from "@/lib/wheel/engine";
import { wheel } from "@/lib/wheel/store";
import { IconPlus, IconTrash } from "@/components/ui/Icons";
import { Cite, KDot, KoshaPicker, LineChart, Radar, Sheet, fmtDay } from "./bits";

const HORIZONS = [
  { d: 30, label: "1 month" },
  { d: 90, label: "3 months" },
  { d: 365, label: "1 year" },
  { d: 1095, label: "3 years" },
  { d: 1825, label: "5 years" },
];

export function FutureView({ state, today, tr }: { state: WheelState; today: string; tr: Trace }) {
  const [H, setH] = useState(365);
  const [whatIf, setWhatIf] = useState<WhatIf | null>(null);
  const [results, setResults] = useState<BranchResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useMemo(() => simInput(state, today, tr), [state, today, tr]);
  const nowP = tr.points.at(-1)?.purnata ?? 0;

  useEffect(() => {
    setBusy(true);
    const id = setTimeout(() => {
      const ids: BranchId[] = ["uttara", "dakshina", "tritiya", ...(whatIf ? (["custom"] as const) : [])];
      setResults(ids.map((b) => simulate(input, b, H, { whatIf: whatIf ?? undefined, seed: 11 })));
      setBusy(false);
    }, 20);
    return () => clearTimeout(id);
  }, [input, H, whatIf]);

  const ceil = useMemo(() => ceilings(input, "uttara"), [input]);
  const ceilNow = useMemo(() => ceilings(input, "dakshina"), [input]);
  const ceilVec = zeroVec(); const nowVec = zeroVec();
  for (const k of KOSHAS) { ceilVec[k] = ceil[k].ceiling; nowVec[k] = ceil[k].now; }

  if (!state.vows.length) return <div className="wh-card wh-empty">Branches grow from vows. Choose at least one vow and the wheel will project where it leads <Cite id="PU_1.10" />.</div>;

  const xl = results?.[0].bands.map((b) => (H <= 120 ? fmtDay(addDays(today, b.t)) : fmtDay(addDays(today, b.t), { month: "short", year: "numeric" }))) ?? [];
  return (
    <div>
      <div className="wh-card">
        <div className="wh-h">
          <div><p className="wh-label m-0">Āśā · aspiration</p><h3 className="mt-1">Branches of what can be</h3></div>
          <div className="wh-pills">{HORIZONS.map((h) => <button key={h.d} aria-pressed={H === h.d} onClick={() => setH(h.d)}>{h.label}</button>)}</div>
        </div>
        <p className="m-0 mb-3 text-[13.5px] text-text-3">
          Hundreds of simulated lives from your real habits: each day, each vow is kept or not with your own probability. The lines are the median wholeness; the shading holds 80% of the futures. There are two paths and a third <Cite id="PU_1.9" /> <Cite id="PU_1.10" /> <Cite id="ChU_5.10.8" />.
        </p>
        <div style={{ opacity: busy ? 0.55 : 1, transition: "opacity 150ms" }}>
          {results ? (
            <LineChart xLabels={xl} height={230}
              bands={results.map((r) => ({ color: BRANCH[r.id].color, lo: r.bands.map((b) => b.p10), hi: r.bands.map((b) => b.p90) }))}
              series={results.map((r) => ({ id: r.id, label: BRANCH[r.id].iast, color: BRANCH[r.id].color, values: r.bands.map((b) => b.p50), width: 2.2, dash: r.id === "custom" ? "6 4" : undefined }))} />
          ) : <div className="h-[230px]" />}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {results?.map((r) => {
            const b = BRANCH[r.id];
            const d = r.endPurnata - nowP;
            return (
              <div key={r.id} className="rounded-xl border border-line bg-surface-2 p-3">
                <div className="flex items-center gap-2"><i className="kdot" style={{ background: b.color, width: 10, height: 10 }} /><b className="text-[13.5px]">{b.iast}</b></div>
                <div className="mt-0.5 text-[12px] text-text-3">{r.id === "custom" && whatIf ? `What if: ${whatIf.title}` : b.en}</div>
                <div className="mt-2 flex items-baseline gap-2"><span className="num font-serif text-[28px]">{Math.round(r.endPurnata)}</span><span className={`num text-[13px] ${d >= 0 ? "text-accent" : "text-preyas"}`}>{d >= 0 ? "+" : ""}{Math.round(d)}</span></div>
                <div className="text-[11.5px] text-text-3">range {Math.round(r.bands.at(-1)!.p10)}–{Math.round(r.bands.at(-1)!.p90)} in {HORIZONS.find((h) => h.d === H)?.label}</div>
                <p className="mb-0 mt-2 text-[12px] leading-snug text-text-3">{b.desc} <Cite id={b.ref} /></p>
              </div>
            );
          })}
        </div>
        <WhatIfBuilder value={whatIf} onChange={setWhatIf} />
      </div>

      <div className="wh-card">
        <div className="wh-h"><div><p className="wh-label m-0">Nyagrodha · the banyan in the seed</p><h3 className="mt-1">How far each sheath can go</h3></div><Cite id="ChU_6.12.2" /></div>
        <div className="grid items-center gap-4 md:grid-cols-[minmax(0,280px)_1fr]">
          <Radar level={nowVec} ghost={ceilVec} />
          <div>
            <p className="m-0 mb-3 text-[13.5px] text-text-3">The solid shape is you now; the dashed one is the level your vows converge to if kept at their cadence with knowledge, faith and attention. You do not see the banyan in the seed, yet it is there. Have faith.</p>
            <div className="space-y-1.5">
              {KOSHAS.map((k) => (
                <div key={k} className="grid grid-cols-[96px_1fr_auto] items-center gap-3 text-[13px]">
                  <span className="inline-flex items-center gap-1.5 text-text-2"><KDot k={k} /> {KOSHA[k].en}</span>
                  <span className="relative h-2.5 rounded bg-surface-3">
                    <i className="absolute inset-y-0 left-0 block rounded" style={{ width: `${ceil[k].ceiling}%`, background: KOSHA[k].color, opacity: 0.28 }} />
                    <i className="absolute inset-y-0 left-0 block rounded" style={{ width: `${ceil[k].now}%`, background: KOSHA[k].color }} />
                  </span>
                  <span className="num whitespace-nowrap text-text-3">{Math.round(ceil[k].now)} → <b className="text-text">{Math.round(ceil[k].ceiling)}</b> <span className="text-text-4">(current path {Math.round(ceilNow[k].ceiling)})</span>{ceil[k].days90 ? ` · ${ceil[k].days90} d` : ""}</span>
                </div>
              ))}
            </div>
            <p className="mb-0 mt-2 text-[12px] text-text-4">Days: time to reach 90% of the ceiling on the path of ascent. A sheath with no vow has no ceiling: give it a seed.</p>
          </div>
        </div>
      </div>

      <Aims state={state} today={today} />
      <LifeCard state={state} />
    </div>
  );
}

function WhatIfBuilder({ value, onChange }: { value: WhatIf | null; onChange: (w: WhatIf | null) => void }) {
  const [w, setW] = useState<WhatIf>(value ?? { kosha: "ananda", minutes: 20, cadence: 5, cutPreyas: 0.3, title: "Meditate 20 min, 5 days a week" });
  const upd = (p: Partial<WhatIf>) => setW({ ...w, ...p });
  return (
    <div className="mt-4 rounded-xl border border-dashed border-line-3 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="m-0 text-[14px] font-semibold">Your own branch: if I do this, how far does it go?</p>
        {value && <button className="btn btn-sm btn-ghost" onClick={() => onChange(null)}>Remove</button>}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="wh-field"><span>The practice</span><input className="wh-input" value={w.title} onChange={(e) => upd({ title: e.target.value })} /></label>
        <div className="wh-field"><span>Sheath</span><KoshaPicker value={w.kosha} onChange={(k) => upd({ kosha: k })} /></div>
        <label className="wh-field"><span>Minutes each time: <b className="num text-text">{w.minutes}</b></span><input type="range" className="wh-range" min={0} max={120} step={5} value={w.minutes} onChange={(e) => upd({ minutes: Number(e.target.value) })} /></label>
        <label className="wh-field"><span>Days a week: <b className="num text-text">{w.cadence}</b></span><input type="range" className="wh-range" min={1} max={7} step={1} value={w.cadence} onChange={(e) => upd({ cadence: Number(e.target.value) })} /></label>
        <label className="wh-field md:col-span-2"><span>And cut pleasant indulgence by <b className="num text-text">{Math.round(w.cutPreyas * 100)}%</b> <Cite id="KaU_1.2.2" /></span><input type="range" className="wh-range" min={0} max={1} step={0.05} value={w.cutPreyas} onChange={(e) => upd({ cutPreyas: Number(e.target.value) })} /></label>
      </div>
      <div className="mt-3 flex justify-end"><button className="btn btn-accent" onClick={() => onChange({ ...w })}>{value ? "Update branch" : "Grow this branch"}</button></div>
    </div>
  );
}

function Aims({ state, today }: { state: WheelState; today: string }) {
  const [adding, setAdding] = useState(false);
  const open = state.aims.filter((a) => !a.done);
  return (
    <div className="wh-card">
      <div className="wh-h">
        <div><p className="wh-label m-0">Trayo varāḥ · three boons</p><h3 className="mt-1">Aims</h3></div>
        <button className="btn btn-sm" onClick={() => setAdding(true)}><IconPlus size={14} /> New aim</button>
      </div>
      <p className="m-0 mb-4 text-[13.5px] text-text-3">Naciketas asked three boons: a father's peace, the fire, and the truth beyond death <Cite id="KaU_1.1.10" /> <Cite id="KaU_1.1.13" /> <Cite id="KaU_1.1.20" />. A full life keeps an aim in each. Each aim needs a bow, the vows that serve it <Cite id="MuU_2.2.3" />.</p>
      <div className="grid gap-3 lg:grid-cols-3">
        {(Object.keys(BOON) as Boon[]).map((b) => (
          <div key={b} className="rounded-xl border border-line bg-surface-2 p-3">
            <div className="mb-2"><b className="text-[13.5px]">{BOON[b].n}. {BOON[b].en}</b> <span className="font-serif italic text-text-3">{BOON[b].iast}</span><div className="text-[12px] text-text-3">{BOON[b].desc}</div></div>
            {open.filter((a) => a.boon === b).map((a) => {
              const bow = state.vows.filter((v) => v.aimId === a.id && !v.archived);
              const heat = bow.length ? bow.reduce((s, v) => s + vowStats(state, v, today).heat, 0) / bow.length : null;
              const left = daysBetween(today, a.by);
              const eta = a.metric ? weeksToTarget(a.metric.current, a.metric.target, a.metric.growth) : null;
              const onTrack = eta !== null && eta * 7 <= left;
              return (
                <div key={a.id} className="mt-2 rounded-lg border border-line bg-surface p-3">
                  <div className="flex items-start justify-between gap-2">
                    <b className="text-[14px] leading-snug">{a.title}</b>
                    <div className="flex flex-none gap-1">
                      <button className="btn btn-ghost btn-sm !px-2" title="Mark attained" onClick={() => wheel.updateAim(a.id, { done: true })}>✓</button>
                      <button className="btn btn-ghost btn-sm !px-2" aria-label="Delete aim" onClick={() => wheel.removeAim(a.id)}><IconTrash size={13} /></button>
                    </div>
                  </div>
                  {a.why && <p className="m-0 mt-1 font-serif text-[13.5px] italic text-text-3">“{a.why}”</p>}
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-text-3">
                    <span className="inline-flex items-center gap-1.5"><KDot k={a.kosha} />{KOSHA[a.kosha].en}</span>
                    <span>{left >= 0 ? `${left} days left` : `${-left} days past`} · {fmtDay(a.by, { day: "numeric", month: "short", year: "numeric" })}</span>
                    {bow.length ? <span>bow: {bow.length} vow{bow.length > 1 ? "s" : ""}, {Math.round(heat ?? 0)}°</span> : <span className="text-preyas">unstrung: no vow serves it</span>}
                  </div>
                  {a.metric && (
                    <div className="mt-2 text-[12px] text-text-3">
                      {a.metric.current} → {a.metric.target} {a.metric.unit} at {Math.round(a.metric.growth * 100)}%/week: {eta === null ? "no growth, no arrival" : <b className={onTrack ? "text-accent" : "text-preyas"}>{Math.ceil(eta)} weeks{onTrack ? ", in time" : `, ${Math.ceil(eta - left / 7)} weeks late`}</b>} <Cite id="ChU_4.4.5" />
                    </div>
                  )}
                  <VowLinker state={state} aimId={a.id} />
                </div>
              );
            })}
            {!open.some((a) => a.boon === b) && <p className="m-0 mt-2 text-[12.5px] text-text-4">No aim here yet.</p>}
          </div>
        ))}
      </div>
      {state.aims.some((a) => a.done) && <p className="mb-0 mt-3 text-[12.5px] text-text-3">Attained: {state.aims.filter((a) => a.done).map((a) => a.title).join(" · ")}</p>}
      <AimSheet open={adding} onClose={() => setAdding(false)} today={today} />
    </div>
  );
}

function VowLinker({ state, aimId }: { state: WheelState; aimId: string }) {
  const free = state.vows.filter((v) => !v.archived && v.aimId !== aimId);
  if (!free.length) return null;
  return (
    <select className="wh-select mt-2 !h-8 !text-[12.5px]" value="" onChange={(e) => e.target.value && wheel.updateVow(e.target.value, { aimId })} aria-label="Link a vow to this aim">
      <option value="">String the bow: link a vow…</option>
      {free.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
    </select>
  );
}

function AimSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: string }) {
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const [boon, setBoon] = useState<Boon>("fire");
  const [kosha, setKosha] = useState<Kosha>("vijnana");
  const [weeks, setWeeks] = useState(26);
  const [metric, setMetric] = useState(false);
  const [m, setM] = useState({ unit: "", current: 1, target: 10, growth: 0.05 });
  return (
    <Sheet open={open} onClose={onClose} title="A new aim">
      <div className="space-y-4">
        <label className="wh-field"><span>What do you aspire to?</span><input className="wh-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Run a half marathon" /></label>
        <label className="wh-field"><span>Why does it matter to you? (the śraddhā behind it)</span><input className="wh-input" value={why} onChange={(e) => setWhy(e.target.value)} /></label>
        <div className="wh-field"><span>Which boon?</span><div className="wh-pills">{(Object.keys(BOON) as Boon[]).map((b) => <button key={b} type="button" aria-pressed={boon === b} onClick={() => setBoon(b)}>{BOON[b].en}: {BOON[b].desc.split(",")[0]}</button>)}</div></div>
        <div className="wh-field"><span>Main sheath</span><KoshaPicker value={kosha} onChange={setKosha} /></div>
        <label className="wh-field"><span>By when: <b className="text-text">{weeks} weeks</b> ({fmtDay(addDays(today, weeks * 7), { day: "numeric", month: "short", year: "numeric" })})</span><input type="range" className="wh-range" min={2} max={260} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))} /></label>
        <label className="flex items-center gap-2 text-[13.5px] text-text-2"><input type="checkbox" checked={metric} onChange={(e) => setMetric(e.target.checked)} /> It has a number (Satyakāma's herd: 400 cows → 1,000)</label>
        {metric && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="wh-field"><span>Unit</span><input className="wh-input" value={m.unit} onChange={(e) => setM({ ...m, unit: e.target.value })} placeholder="km" /></label>
            <label className="wh-field"><span>Now</span><input className="wh-input" type="number" value={m.current} onChange={(e) => setM({ ...m, current: Number(e.target.value) })} /></label>
            <label className="wh-field"><span>Target</span><input className="wh-input" type="number" value={m.target} onChange={(e) => setM({ ...m, target: Number(e.target.value) })} /></label>
            <label className="wh-field"><span>Growth %/wk</span><input className="wh-input" type="number" step="0.5" value={Math.round(m.growth * 1000) / 10} onChange={(e) => setM({ ...m, growth: Number(e.target.value) / 100 })} /></label>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-accent" disabled={!title.trim()} onClick={() => { wheel.addAim({ title: title.trim(), why: why.trim(), boon, kosha, by: addDays(today, weeks * 7), metric: metric ? m : undefined }); setTitle(""); setWhy(""); onClose(); }}>Hold this aim</button>
        </div>
      </div>
    </Sheet>
  );
}

function LifeCard({ state }: { state: WheelState }) {
  const lf = life(state.profile, new Date());
  const [by, setBy] = useState(state.profile.birthYear ? String(state.profile.birthYear) : "");
  const span = state.profile.lifespan;
  return (
    <div className="wh-card">
      <div className="wh-h"><div><p className="wh-label m-0">Puruṣo vāva yajñaḥ · a person is a sacrifice</p><h3 className="mt-1">The span of a life</h3></div><Cite id="ChU_3.16.1" /></div>
      <p className="m-0 mb-4 text-[13.5px] text-text-3">The Chāndogya divides a life into three pressings of the sacred drink: 24, 44 and 48 years. Mahidāsa Aitareya lived 116 years <Cite id="ChU_3.16.7" />; the Īśā asks to live a hundred years, doing works <Cite id="IU_2" />.</p>
      <div className="relative mb-2 flex h-7 overflow-hidden rounded-lg">
        {SAVANA.map((s, i) => {
          const w = ((Math.min(s.to, span) - s.from) / span) * 100;
          return <div key={s.id} className="flex items-center justify-center overflow-hidden whitespace-nowrap px-1 text-[11.5px] font-semibold" style={{ width: `${w}%`, background: `color-mix(in srgb, var(--gold) ${22 + i * 22}%, var(--surface-3))`, color: "var(--text)" }}>{s.en} · {s.from}–{Math.min(s.to, span)}</div>;
        })}
        {lf && <div className="absolute inset-y-0 w-[3px] bg-text" style={{ left: `${lf.frac * 100}%` }} title={`You: ${Math.floor(lf.age)}`} />}
      </div>
      {lf ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div><div className="num font-serif text-[28px]">{Math.floor(lf.age)}</div><div className="text-[12px] text-text-3">years, in the {lf.savana.iast}</div></div>
          <div><div className="num font-serif text-[28px]">{lf.weeksLived.toLocaleString()}</div><div className="text-[12px] text-text-3">weeks lived</div></div>
          <div><div className="num font-serif text-[28px]">{lf.weeksLeft.toLocaleString()}</div><div className="text-[12px] text-text-3">weeks remain of {span} years, each a turn of the wheel</div></div>
          <p className="m-0 font-serif text-[15px] text-text-2 sm:col-span-3">The {lf.savana.en.toLowerCase()} belongs to the {lf.savana.gods}: {lf.savana.gift}. <Cite id={lf.savana.ref} /></p>
        </div>
      ) : <p className="m-0 text-[13px] text-text-3">Add your birth year to see where you stand in your own sacrifice.</p>}
      <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
        <label className="wh-field w-[140px]"><span>Birth year</span><input className="wh-input" inputMode="numeric" value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, "").slice(0, 4))} onBlur={() => { const y = Number(by); wheel.setProfile({ birthYear: y > 1900 && y <= new Date().getFullYear() ? y : undefined }); }} /></label>
        <div className="wh-field"><span>Span</span><div className="wh-pills">{([100, 116] as const).map((n) => <button key={n} aria-pressed={span === n} onClick={() => wheel.setProfile({ lifespan: n })}>{n} years {n === 100 ? "(IU 2)" : "(ChU 3.16)"}</button>)}</div></div>
        <span className="pb-2 text-[12px] text-text-4">Stays on this device.</span>
      </div>
    </div>
  );
}
