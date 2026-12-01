// The centre tab: the whole time wheel, with the three tenses as a switch.
import { useMemo, useState } from "react";
import { dayKey, daysBetween, life, simInput, simulate, solar, type Trace, type WheelState } from "@/lib/engine";
import { ui } from "@/lib/ui";
import { TimeWheel, type Mode } from "./TimeWheel";
import { Cite } from "./bits";

const RINGS = [
  { name: "Today · 24 hours", text: "Day is prāṇa, night is rayi. The inner band is your thread: every span of the day in its sheath's colour, the pleasant in its own, sustaining time paler. Each moment you log is a bead at its hour.", ref: "PU_1.13" },
  { name: "The lunar fortnight", text: "The real moon, computed: the bright half (śukla) and the dark half (kṛṣṇa). Each tithi is a day you filled or left empty.", ref: "PU_1.12" },
  { name: "The sun's year", text: "From the December solstice: the northern course (uttarāyaṇa), then the southern. Past weeks show your wholeness; in Future the rest of the year shows where your current path leads.", ref: "PU_1.9" },
  { name: "A life of three pressings", text: "24 + 44 + 48 = 116 years. Years lived, the year you are in, and the years ahead.", ref: "ChU_3.16.1" },
  { name: "The hub", text: "Prāṇa, where every spoke meets: your five sheaths and their wholeness.", ref: "ChU_7.15.1" },
];

export function WheelScreen({ state, today, tr }: { state: WheelState; today: string; tr: Trace }) {
  const [mode, setMode] = useState<Mode>("now");
  const futureWeeks = useMemo(() => {
    if (mode !== "future" || !state.vows.length) return undefined;
    const r = simulate(simInput(state, today, tr), "dakshina", 365, { runs: 60 });
    const now = new Date();
    const start = new Date(now.getTime() - solar(now).frac * 365.2422 * 86400000);
    const out: number[] = [];
    for (let w = 0; w < 52; w++) {
      const t = daysBetween(today, dayKey(new Date(start.getTime() + w * 7 * 86400000)));
      if (t > 0) out[w] = r.bands.find((b) => b.t >= t)?.p50 ?? r.endPurnata;
    }
    return out;
  }, [mode, state, today, tr]);
  const lf = life(state.profile, new Date());
  return (
    <div>
      <div className="wh-seg mb-3" role="group" aria-label="Tense">
        {([["past", "Past", "smṛti"], ["now", "Now", "prāṇa"], ["future", "Future", "āśā"]] as const).map(([m, l, s]) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}><b>{l}</b> <span>{s}</span></button>
        ))}
      </div>
      <div className="wh-card !p-2 sm:!p-4">
        <TimeWheel state={state} today={today} tr={tr} mode={mode} futureWeeks={futureWeeks} />
        <p className="m-0 mt-1 text-center text-[12px] text-text-4">Tap any segment to read it in the hub.</p>
      </div>
      {!lf && (
        <button className="wh-card mt-3 block w-full text-left" onClick={() => ui.go("settings")}>
          <b className="text-[14px]">Complete the outer ring</b>
          <span className="block text-[13px] text-text-3">Add your birth year in Settings to see your life in three pressings.</span>
        </button>
      )}
      <div className="wh-card">
        <p className="wh-label m-0 mb-2">The rings, from the hub outwards</p>
        <ul className="m-0 list-none space-y-3 p-0">
          {[...RINGS].reverse().map((r) => (
            <li key={r.name} className="text-[14px] leading-snug">
              <b className="text-text">{r.name}</b> <Cite id={r.ref} />
              <span className="block text-text-3">{r.text}</span>
            </li>
          ))}
        </ul>
        <p className="mb-0 mt-3 text-[12.5px] text-text-4">In this great wheel the soul wanders, until it knows itself <Cite id="SvU_1.6" />.</p>
      </div>
    </div>
  );
}
