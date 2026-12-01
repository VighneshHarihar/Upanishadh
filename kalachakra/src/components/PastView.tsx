// Smṛti, memory (ChU 7.13.1): what you did, what it made of you, and what your own data teaches.
import { useMemo, useState } from "react";
import { KOSHA, KOSHAS, type Kosha } from "@/lib/canon";
import { addDays, insights, vowStats, weekStart, type Trace, type WheelState } from "@/lib/engine";
import { wheel } from "@/lib/store";
import { Cite, KDot, LineChart, Moon, fmtDay } from "./bits";
import { GunaTriangle } from "./NowView";
import { TimeLedger } from "./ThreadView";

export function PastView({ state, today, tr }: { state: WheelState; today: string; tr: Trace }) {
  const [range, setRange] = useState(90);
  const pts = tr.points.slice(-range);
  const vows = state.vows.filter((v) => !v.archived);
  const stats = useMemo(() => vows.map((v) => vowStats(state, v, today)), [state, today, vows]);
  const ins = useMemo(() => insights(state, today), [state, today]);
  const cis = Object.values(state.checkins).sort((a, b) => a.day.localeCompare(b.day));
  const witness = cis.filter((c) => c.witness).slice(-8).reverse();
  const becoming = stats.filter((s) => s.kala >= 8).sort((a, b) => b.kala - a.kala);

  if (tr.points.length < 2 && !state.deeds.length && !state.spans.length)
    return <div className="wh-card wh-empty">Memory begins with the first deed. Come back after a few days of practice <Cite id="ChU_7.13.1" />.</div>;

  return (
    <div>
      <div className="wh-card">
        <div className="wh-h">
          <div><p className="wh-label m-0">Smṛti · memory</p><h3 className="mt-1">What you have become</h3></div>
          <div className="wh-pills">{[30, 90, 365].map((n) => <button key={n} aria-pressed={range === n} onClick={() => setRange(n)}>{n === 365 ? "1 year" : `${n} days`}</button>)}</div>
        </div>
        <LineChart
          xLabels={pts.map((p) => fmtDay(p.day))}
          series={[
            ...KOSHAS.map((k) => ({ id: k, label: KOSHA[k].en, color: KOSHA[k].color, values: pts.map((p) => p.level[k]), width: 1.6 })),
            { id: "p", label: "Wholeness", color: "var(--text)", values: pts.map((p) => p.purnata), width: 2.6 },
          ]}
        />
        <div className="wh-legend mt-2">
          {KOSHAS.map((k) => <span key={k}><KDot k={k} /> {KOSHA[k].en} {Math.round(pts.at(-1)?.level[k] ?? 0)}</span>)}
          <span><i className="kdot" style={{ background: "var(--text)" }} /> Wholeness {Math.round(pts.at(-1)?.purnata ?? 0)}</span>
        </div>
        <p className="mb-0 mt-3 text-[13px] text-text-3">Each sheath's level is the sum of impressions your deeds left, fading in weeks, settling into character over months <Cite id="BU_4.4.5" /> <Cite id="MaiU_6.34" />.</p>
        {becoming.length > 0 && (
          <div className="mt-4 rounded-xl border border-line bg-surface-2 p-4">
            <p className="wh-label mb-2">As one acts, so one becomes</p>
            <ul className="m-0 list-none space-y-1.5 p-0">
              {becoming.map((s) => <li key={s.vow.id} className="flex items-center gap-2 font-serif text-[15.5px]"><Moon kala={s.kala} size={20} /> You are becoming one who keeps “{s.vow.title}”.</li>)}
            </ul>
          </div>
        )}
      </div>

      <TimeLedger state={state} today={today} />

      <div className="wh-card">
        <div className="wh-h"><h3>Days of the good and the pleasant</h3><span className="sub">last 20 weeks</span></div>
        <Heatmap tr={tr} today={today} />
      </div>

      <div className="wh-card">
        <div className="wh-h"><h3>Tapas of each vow</h3><span className="sub">heat · thread · mastery in 16 kalās</span></div>
        {stats.length ? stats.map((s) => (
          <div key={s.vow.id} className="wh-row">
            <Moon kala={s.kala} size={30} />
            <div className="min-w-0 flex-1">
              <div className="t truncate">{s.vow.title}</div>
              <div className="s flex flex-wrap gap-x-3"><span className="inline-flex items-center gap-1.5"><KDot k={s.vow.kosha} />{KOSHA[s.vow.kosha].en}</span><span>kept {s.kept28}/28 days</span><span>{s.kala}/16 kalās</span>{s.streak > 0 && <span>{s.streak}-day thread</span>}</div>
            </div>
            <Spark values={s.heatSeries.slice(-60)} />
            <b className="num w-12 text-right font-serif text-[20px]">{Math.round(s.heat)}°</b>
          </div>
        )) : <p className="muted m-0">No vows yet.</p>}
        <p className="mb-0 mt-3 text-[12.5px] text-text-3">Heat halves in a week without practice; yoga comes and goes <Cite id="KaU_2.3.11" />. A fire once lit never falls below one ember in sixteen <Cite id="ChU_6.7.5" />.</p>
      </div>

      <div className="wh-card">
        <div className="wh-h"><h3>What your own data teaches</h3><Cite id="ChU_7.26.2" /></div>
        {ins.length ? (
          <div className="space-y-2">
            {ins.map((i) => (
              <div key={i.id} className="grid grid-cols-[1fr_120px_48px] items-center gap-3 text-[13.5px]">
                <span className="text-text-2">{i.label}</span>
                <span className="relative h-3 rounded bg-surface-3" aria-hidden>
                  <span className="absolute top-[-3px] h-[18px] w-px bg-line-3" style={{ left: "50%" }} />
                  <i className="absolute top-0 block h-full rounded" style={{ left: i.r >= 0 ? "50%" : `${50 + i.r * 50}%`, width: `${Math.abs(i.r) * 50}%`, background: i.r >= 0 ? "var(--accent)" : "var(--preyas)" }} />
                </span>
                <b className="num text-right">{i.r >= 0 ? "+" : ""}{i.r.toFixed(2)}</b>
              </div>
            ))}
            <p className="mb-0 mt-2 text-[12.5px] text-text-3">Pearson correlation between something on one day and your clarity (sattva) the next, over {ins[0].n} pairs of check-ins. Correlation is a clue, not a proof: test it.</p>
          </div>
        ) : <p className="muted m-0">After 7 pairs of consecutive check-ins, the wheel finds your own links between intake, sleep and clarity: when intake is pure, the mind is pure.</p>}
      </div>

      <div className="grid gap-[14px] md:grid-cols-2">
        <div className="wh-card !mt-0">
          <div className="wh-h"><h3>The guṇas, 14 days</h3><Cite id="MaiU_5.5" /></div>
          {cis.length ? <GunaTriangle value={cis[cis.length - 1]} trail={cis.slice(-14)} /> : <p className="muted m-0">No check-ins yet.</p>}
        </div>
        <div className="wh-card !mt-0">
          <div className="wh-h"><h3>The watching bird</h3><Cite id="MuU_3.1.1" /></div>
          {witness.length ? (
            <ul className="m-0 list-none space-y-2.5 p-0">
              {witness.map((c) => <li key={c.day} className="text-[14px] leading-snug"><span className="block text-[11.5px] text-text-4">{fmtDay(c.day, { weekday: "short", day: "numeric", month: "short" })}</span><span className="font-serif text-text-2">“{c.witness}”</span></li>)}
            </ul>
          ) : <p className="muted m-0">Your witness lines from the check-in collect here.</p>}
        </div>
      </div>

      <BhriguReview state={state} today={today} />
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  const W = 90, H = 26;
  if (values.length < 2) return <span className="w-[90px]" />;
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * W).toFixed(1)},${(H - 2 - (v / 100) * (H - 4)).toFixed(1)}`).join("");
  return <svg width={W} height={H} className="hidden flex-none sm:block" aria-hidden><path d={d} fill="none" stroke="var(--gold)" strokeWidth={1.6} /></svg>;
}

function Heatmap({ tr, today }: { tr: Trace; today: string }) {
  const by = new Map(tr.points.map((p) => [p.day, p]));
  const start = weekStart(addDays(today, -7 * 19));
  const days: string[] = [];
  for (let k = start; k <= today; k = addDays(k, 1)) days.push(k);
  const [tip, setTip] = useState<string | null>(null);
  return (
    <div>
      <div className="wh-heat" onPointerLeave={() => setTip(null)}>
        {days.map((k) => {
          const p = by.get(k);
          const sh = p?.shreyas ?? 0, pr = p?.preyas ?? 0;
          const tot = sh + pr;
          const bg = tot <= 0 ? undefined : sh >= pr ? `color-mix(in srgb, var(--accent) ${Math.round(20 + Math.min(1, tot / 9) * 75)}%, var(--surface-3))` : `color-mix(in srgb, var(--preyas) ${Math.round(35 + Math.min(1, tot / 9) * 55)}%, var(--surface-3))`;
          const label = `${fmtDay(k, { weekday: "short", day: "numeric", month: "short" })}: good ${sh.toFixed(1)}, pleasant ${pr.toFixed(1)}`;
          return <i key={k} style={{ background: bg, outline: k === today ? "1.5px solid var(--gold)" : undefined }} title={label} onPointerEnter={() => setTip(label)} />;
        })}
      </div>
      <p className="mb-0 mt-2 min-h-[20px] text-[12.5px] text-text-3">{tip ?? "Each square is a day, Monday at top. Teal: the good led. Orange: the pleasant led. Darker means more."}</p>
    </div>
  );
}

function BhriguReview({ state, today }: { state: WheelState; today: string }) {
  const week = weekStart(today);
  const existing = state.reviews.find((r) => r.week === week);
  const [step, setStep] = useState(0);
  const [notes, setNotes] = useState(existing?.notes ?? {});
  const [open, setOpen] = useState(false);
  const k: Kosha = KOSHAS[step];
  const n = notes[k] ?? { learned: "", adjust: "" };
  const lv = state.deeds.filter((d) => d.kosha === k && d.day >= week && d.day <= today);
  const past = [...state.reviews].sort((a, b) => b.week.localeCompare(a.week)).slice(0, 3);
  return (
    <div className="wh-card">
      <div className="wh-h"><div><p className="wh-label m-0">Weekly · Bhṛgu-vallī</p><h3 className="mt-1">The ascent through five sheaths</h3></div><Cite id="TU_3.1" /></div>
      <p className="m-0 mb-3 text-[13.5px] text-text-3">Bhṛgu practised, knew food as Brahman, and came back to practise again, until he knew breath, mind, understanding and bliss. Once a week, climb the same ladder with your own week.</p>
      {!open ? (
        <button className="btn" onClick={() => setOpen(true)}>{existing ? "Revisit this week's review" : "Begin this week's review"}</button>
      ) : (
        <div>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {KOSHAS.map((x, i) => <button key={x} className={`kchip ${i === step ? "!border-line-3 !bg-surface-3" : ""}`} onClick={() => setStep(i)}><KDot k={x} /> {i + 1}. {KOSHA[x].en}</button>)}
          </div>
          <p className="m-0 font-serif text-[17px]">{KOSHA[k].iast} <span className="deva text-[15px] text-text-3">{KOSHA[k].deva}</span></p>
          <p className="m-0 mb-3 text-[13px] text-text-3">{KOSHA[k].domain}. This week: {lv.filter((d) => d.quality === "shreyas").length} good deeds, {lv.filter((d) => d.quality === "preyas").length} pleasant indulgences.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="wh-field"><span>What did this sheath teach me this week?</span><textarea className="wh-textarea" value={n.learned} onChange={(e) => setNotes({ ...notes, [k]: { ...n, learned: e.target.value } })} /></label>
            <label className="wh-field"><span>One adjustment for next week</span><textarea className="wh-textarea" value={n.adjust} onChange={(e) => setNotes({ ...notes, [k]: { ...n, adjust: e.target.value } })} /></label>
          </div>
          <div className="mt-3 flex justify-between gap-2">
            <button className="btn btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
            {step < 4 ? <button className="btn" onClick={() => setStep(step + 1)}>Next sheath</button> : <button className="btn btn-accent" onClick={() => { wheel.saveReview({ week, at: new Date().toISOString(), notes }); setOpen(false); setStep(0); }}>Save, and return to practice</button>}
          </div>
        </div>
      )}
      {past.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          {past.map((r) => (
            <details key={r.week} className="text-[13.5px]">
              <summary className="cursor-pointer text-text-2">Week of {fmtDay(r.week)}</summary>
              <ul className="mt-2 list-none space-y-1 p-0 text-text-3">
                {KOSHAS.filter((x) => r.notes[x]?.adjust || r.notes[x]?.learned).map((x) => <li key={x}><b className="text-text-2">{KOSHA[x].en}:</b> {r.notes[x]?.learned} {r.notes[x]?.adjust && <>→ <i>{r.notes[x]?.adjust}</i></>}</li>)}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
