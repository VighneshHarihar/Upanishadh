// The centre tab: the time wheel, one cycle at a time. A segmented control picks the cycle; the dial shows it alone;
// tapping a segment reads it below; four small rings show how far through every cycle “now” is.
import { useMemo, useState } from "react";
import { dayKey, daysBetween, life, simInput, simulate, solar, type Trace, type WheelState } from "@/lib/engine";
import { ui } from "@/lib/ui";
import { CycleRing, Dial, lensModel, useCycles, type Lens, type Seg } from "./TimeWheel";
import { Cite } from "./bits";
import { useNow } from "./ThreadView";

const LENS: Record<Lens, { label: string; iast: string; ring: string; text: string; ref: string; color: string }> = {
  day: { label: "Day", iast: "Ahorātra", ring: "Today, 24 hours", color: "var(--gold)", ref: "PU_1.13",
    text: "Day is prāṇa, night is rayi. The ring is your thread: every span in its sheath's colour, the pleasant in its own, sustaining time paler, stopped time empty." },
  moon: { label: "Moon", iast: "Pakṣa", ring: "The lunar month", color: "var(--k-manas)", ref: "PU_1.12",
    text: "The real moon, computed: thirty tithis, the bright half (śukla) and the dark half (kṛṣṇa). Each day you lived is coloured by whether the good or the pleasant led." },
  year: { label: "Year", iast: "Saṃvatsara", ring: "The sun's year", color: "var(--accent)", ref: "PU_1.9",
    text: "From the December solstice: the northern course (uttarāyaṇa), then the southern. Past weeks show your wholeness; switch on the projection to see where your current path leads." },
  life: { label: "Life", iast: "Puruṣa-yajña", ring: "A life of three pressings", color: "var(--preyas)", ref: "ChU_3.16.1",
    text: "24 + 44 + 48 = 116 years, the three pressings of the sacrifice that a person is. Years lived, the year you are in, and the years ahead." },
};
const ORDER: Lens[] = ["day", "moon", "year", "life"];

export function WheelScreen({ state, today, tr }: { state: WheelState; today: string; tr: Trace }) {
  const [lens, setLens] = useState<Lens>(() => { try { return (localStorage.getItem("kalachakra:lens") as Lens) || "day"; } catch { return "day"; } });
  const [project, setProject] = useState(false);
  const [picked, setPicked] = useState<Seg | null>(null);
  const nowMs = useNow(60000);
  const now = useMemo(() => new Date(nowMs), [Math.floor(nowMs / 60000)]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (l: Lens) => { setLens(l); setPicked(null); try { localStorage.setItem("kalachakra:lens", l); } catch { /* private */ } };
  const futureWeeks = useMemo(() => {
    if (lens !== "year" || !project || !state.vows.length) return undefined;
    const r = simulate(simInput(state, today, tr), "dakshina", 365, { runs: 60 });
    const start = new Date(now.getTime() - solar(now).frac * 365.2422 * 86400000);
    const out: number[] = [];
    for (let w = 0; w < 52; w++) {
      const t = daysBetween(today, dayKey(new Date(start.getTime() + w * 7 * 86400000)));
      if (t > 0) out[w] = r.bands.find((b) => b.t >= t)?.p50 ?? r.endPurnata;
    }
    return out;
  }, [lens, project, state, today, tr, now]);
  const model = useMemo(() => lensModel(lens, state, today, tr, now, futureWeeks), [lens, state, today, tr, now, futureWeeks]);
  const cycles = useCycles(state, now);
  const current = picked ? model.segs.find((s) => s.key === picked.key) ?? null : model.segs.find((s) => s.when === "now") ?? null;
  const L = LENS[lens];
  const wholeness = tr.points.at(-1)?.purnata ?? 0;
  const lf = life(state.profile, now);

  return (
    <div>
      <div className="seg-lg" role="tablist" aria-label="Cycle">
        {ORDER.map((l) => <button key={l} role="tab" aria-selected={lens === l} aria-pressed={lens === l} onClick={() => choose(l)}>{LENS[l].label}</button>)}
      </div>

      <section className="wh-card mt-3 !px-2 !pb-4 sm:!px-5" aria-label={L.ring}>
        <Dial model={model} value={wholeness} label={L.ring} selected={current?.key ?? null} onSelect={setPicked} />
        <div className="wheel-detail" aria-live="polite">
          {current ? (
            <>
              <div className="min-w-0">
                <p className="m-0 text-[15px] font-semibold text-text">{current.title}{current.when === "now" && <span className="chip chip-gold ml-2 !text-[11px]">now</span>}</p>
                {current.lines.map((l, i) => <p key={i} className="m-0 text-[13px] text-text-3">{l}</p>)}
              </div>
              {current.spanId && <button className="btn btn-sm flex-none" onClick={() => ui.editSpan(current.spanId!)}>Edit</button>}
            </>
          ) : <p className="m-0 text-[13px] text-text-3">Tap any part of the ring to read it.</p>}
        </div>
        {lens === "year" && state.vows.length > 0 && (
          <label className="mt-3 flex items-center justify-between gap-3 px-2 text-[13.5px] text-text-2">
            <span>Show where your current path leads <Cite id="PU_1.9" /></span>
            <input type="checkbox" role="switch" className="switch" checked={project} onChange={(e) => setProject(e.target.checked)} />
          </label>
        )}
        {lens === "life" && !lf && <button className="btn btn-sm mx-2 mt-3" onClick={() => ui.go("settings")}>Add your birth year</button>}
        <ul className="wheel-legend" aria-label="Legend">
          {model.legend.map((g) => <li key={g.label}><i style={{ background: g.color, opacity: g.opacity ?? 1 }} />{g.label}</li>)}
          {model.now !== null && <li><i className="!rounded-full" style={{ background: "var(--gold)" }} />Now</li>}
        </ul>
      </section>

      <section className="wh-card" aria-label="All four cycles">
        <p className="wh-label m-0 mb-3">Where now stands in every cycle</p>
        <div className="cycles">
          {ORDER.map((l) => (
            <button key={l} aria-pressed={lens === l} onClick={() => choose(l)}>
              <CycleRing frac={cycles[l].frac} color={LENS[l].color} />
              <b>{LENS[l].label}</b>
              <span className="num">{cycles[l].value}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="wh-card">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="m-0 font-serif text-[19px] font-medium">{L.ring} <span className="font-serif text-[14px] italic text-text-3">{L.iast}</span></h3>
          <Cite id={L.ref} />
        </div>
        <p className="m-0 mt-2 text-[14px] leading-relaxed text-text-2">{L.text}</p>
        <p className="mb-0 mt-3 text-[12.5px] text-text-4">At the hub is prāṇa, where every spoke meets <Cite id="ChU_7.15.1" />. In this great wheel the soul wanders, until it knows itself <Cite id="SvU_1.6" />.</p>
      </section>
    </div>
  );
}
