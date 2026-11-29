"use client";
// Kālacakra, the Wheel of Becoming: a practical potential tracker built on the Upanishads.
// Past (smṛti) · Now (prāṇa, the hub) · Future (āśā), ChU 7.13–7.15, with the time wheel at the centre.
import { useEffect, useMemo, useState } from "react";
import { useWheel, wheel } from "@/lib/wheel/store";
import { dayKey, daysBetween, indices, simInput, simulate, solar, trace } from "@/lib/wheel/engine";
import type { VerseMap } from "@/lib/wheel/coach";
import { TimeWheel, type Mode } from "./TimeWheel";
import { NowView } from "./NowView";
import { PastView } from "./PastView";
import { FutureView } from "./FutureView";
import { VowsView } from "./VowsView";
import { FlowsView } from "./FlowsView";
import { CoachView } from "./CoachView";
import { Cite } from "./bits";
import "./wheel.css";

type Tab = "now" | "past" | "future" | "vows" | "flows" | "coach";
const TABS: { id: Tab; label: string; sub: string }[] = [
  { id: "now", label: "Now", sub: "prāṇa" },
  { id: "past", label: "Past", sub: "smṛti" },
  { id: "future", label: "Future", sub: "āśā" },
  { id: "vows", label: "Vows", sub: "vrata" },
  { id: "coach", label: "AI Sārathi", sub: "charioteer" },
  { id: "flows", label: "The 26 flows", sub: "codex" },
];

export function WheelApp({ verses }: { verses: VerseMap }) {
  const state = useWheel();
  const [mounted, setMounted] = useState(false);
  const [tab, setTabState] = useState<Tab>("now");
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    setMounted(true);
    const h = location.hash.slice(1) as Tab;
    if (TABS.some((t) => t.id === h)) setTabState(h);
    const id = setInterval(() => setToday(dayKey()), 60000);
    return () => clearInterval(id);
  }, []);
  const setTab = (t: Tab) => {
    setTabState(t);
    history.replaceState(null, "", `#${t}`);
    if (window.innerWidth < 1100) document.getElementById("wh-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const tr = useMemo(() => trace(state, today), [state, today]);
  const ix = useMemo(() => indices(state, today, tr), [state, today, tr]);
  const mode: Mode = tab === "past" ? "past" : tab === "future" ? "future" : "now";

  // In the Future view the year ring shows the current path's projection.
  const futureWeeks = useMemo(() => {
    if (mode !== "future" || !state.vows.length) return undefined;
    const r = simulate(simInput(state, today, tr), "dakshina", 365, { runs: 60 });
    const now = new Date();
    const solStart = new Date(now.getTime() - solar(now).frac * 365.2422 * 86400000);
    const out: number[] = [];
    for (let w = 0; w < 52; w++) {
      const t = daysBetween(today, dayKey(new Date(solStart.getTime() + w * 7 * 86400000)));
      if (t > 0) out[w] = r.bands.find((b) => b.t >= t)?.p50 ?? r.endPurnata;
    }
    return out;
  }, [mode, state, today, tr]);

  if (!mounted) return <div className="gutter py-24 text-center text-text-3">Turning the wheel…</div>;
  const fresh = !state.vows.length && !state.deeds.length && !state.profile.onboarded;

  return (
    <div className="wh gutter pb-24 pt-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-[72ch]">
          <p className="eyebrow m-0">Kālacakra · कालचक्र</p>
          <h1 className="display m-0 mt-2 text-[clamp(34px,4.4vw,60px)]">The Wheel of Becoming</h1>
          <p className="m-0 mt-3 text-[16px] leading-relaxed text-text-2">
            A tracker for the one teaching every Upanishad repeats: <i className="font-serif">as one acts, so one becomes</i> <Cite id="BU_4.4.5" />. Plan your aims, keep your vows, see what you are becoming, and simulate where each path leads.
          </p>
        </div>
      </header>

      {fresh && (
        <div className="wh-card mb-6 grid gap-5 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <h3 className="m-0 font-serif text-[22px] font-medium">Begin your wheel</h3>
            <p className="m-0 mt-2 max-w-[70ch] text-[14.5px] leading-relaxed text-text-2">
              Three minutes: pick a few small vows across the five sheaths (body, energy, mind, intellect, bliss), mark one as your keystone, and log each day. Everything stays in this browser. Or look around first with a sample life of 84 days.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-accent btn-lg" onClick={() => { wheel.setProfile({ onboarded: true }); setTab("vows"); }}>Choose my vows</button>
            <button className="btn btn-lg" onClick={() => wheel.loadSample()}>Explore a sample life</button>
          </div>
        </div>
      )}

      <div className="wh-grid">
        <div className="wh-sticky">
          <TimeWheel state={state} today={today} tr={tr} mode={mode} futureWeeks={futureWeeks} />
        </div>
        <div className="min-w-0" id="wh-panel" style={{ scrollMarginTop: "calc(var(--nav-h) + 12px)" }}>
          <nav className="wh-tabs mb-4" aria-label="Wheel views">
            {TABS.map((t) => (
              <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}><b>{t.label}</b><span>{t.sub}</span></button>
            ))}
          </nav>
          {tab === "now" && <NowView state={state} today={today} ix={ix} onGo={setTab} />}
          {tab === "past" && <PastView state={state} today={today} tr={tr} />}
          {tab === "future" && <FutureView state={state} today={today} tr={tr} />}
          {tab === "vows" && <VowsView state={state} />}
          {tab === "coach" && <CoachView state={state} today={today} tr={tr} verses={verses} />}
          {tab === "flows" && <FlowsView verses={verses} />}
          <p className="mt-8 text-[12.5px] leading-relaxed text-text-4">
            The honest limit: having examined the worlds won by action, the seeker sees the uncreated is not reached by what is made <Cite id="MuU_1.2.12" />. This wheel measures actions, never your worth or the Self. Enjoy by letting go <Cite id="IU_1" />.
          </p>
        </div>
      </div>
    </div>
  );
}
