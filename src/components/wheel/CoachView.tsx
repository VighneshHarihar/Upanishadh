"use client";
// The AI Sārathi: any model you connect reads your wheel, grounded in the passages it rests on.
import { useMemo, useState } from "react";
import { RichAnswer } from "@/components/harness/RichAnswer";
import { useSettings, hasKey } from "@/lib/client/settings";
import { ui } from "@/lib/client/ui-store";
import { PROVIDERS } from "@/lib/core/llm";
import { BRANCH, KOSHA } from "@/lib/wheel/canon";
import { TASKS, citationsFor, parsePlan, runCoach, type CoachTask, type PlanResult, type VerseMap } from "@/lib/wheel/coach";
import { addDays, simInput, simulate, type Trace, type WheelState } from "@/lib/wheel/engine";
import { wheel } from "@/lib/wheel/store";
import { IconKey, IconSend } from "@/components/ui/Icons";
import { Cite, KDot } from "./bits";

export function CoachView({ state, today, tr, verses }: { state: WheelState; today: string; tr: Trace; verses: VerseMap }) {
  const settings = useSettings();
  const connected = hasKey(settings);
  const [task, setTask] = useState<CoachTask>("read");
  const [input, setInput] = useState("");
  const [out, setOut] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [imported, setImported] = useState(false);
  const cites = useMemo(() => citationsFor(verses), [verses]);
  const t = TASKS[task];

  const go = async () => {
    if (t.needsInput && !input.trim()) return;
    setBusy(true); setErr(""); setOut(""); setPlan(null); setImported(false);
    try {
      let extra: string | undefined;
      if (task === "branches" || task === "read") {
        const inp = simInput(state, today, tr);
        const r = (["uttara", "dakshina", "tritiya"] as const).map((b) => simulate(inp, b, 365, { runs: 120 }));
        extra = `PROJECTIONS (Monte Carlo, 1 year, median wholeness now ${Math.round(tr.points.at(-1)?.purnata ?? 0)}):\n${r.map((x) => `- ${BRANCH[x.id].iast} (${BRANCH[x.id].en}): ${Math.round(x.endPurnata)} [p10 ${Math.round(x.bands.at(-1)!.p10)}, p90 ${Math.round(x.bands.at(-1)!.p90)}]`).join("\n")}`;
      }
      const text = await runCoach(state, today, verses, { task, input: input.trim(), extra, onToken: setOut, onWait: setWait });
      setWait(0);
      if (task === "plan") {
        const p = parsePlan(text);
        if (p) setPlan(p);
        else setOut(text);
      } else setOut(text);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const importPlan = () => {
    if (!plan) return;
    const aim = wheel.addAim({ title: plan.aim.title, boon: plan.aim.boon, kosha: plan.aim.kosha, why: plan.aim.why, by: addDays(today, plan.aim.weeks * 7) });
    for (const v of plan.vows) wheel.addVow({ ...v, aimId: aim.id });
    if (plan.first) wheel.addIntention({ day: today, title: plan.first.slice(0, 120), kosha: plan.aim.kosha, sphere: KOSHA[plan.aim.kosha].sphere });
    setImported(true);
  };

  return (
    <div>
      <div className="wh-card">
        <div className="wh-h">
          <div><p className="wh-label m-0">Sārathi · the charioteer</p><h3 className="mt-1">Ask an AI to drive with you</h3></div>
          <button className="btn btn-sm" onClick={ui.openSettings}>
            <span className="dot" style={{ background: connected ? "var(--accent)" : "var(--text-4)" }} />
            {connected ? `${PROVIDERS[settings.provider].name} · ${settings.model}` : <><IconKey size={13} /> Connect a model</>}
          </button>
        </div>
        <p className="m-0 mb-4 text-[13.5px] text-text-3">
          The intellect is the charioteer <Cite id="KaU_1.3.3" />. Bring your own key for Claude, OpenAI, Gemini, Groq or OpenRouter, or run Ollama or any OpenAI-compatible model locally. Your key stays in this browser and is sent only with each request, through a relay that stores nothing. The model receives your wheel's summary and the 26 flows with their verses, and is told to cite only those.
        </p>
        <div className="wh-pills mb-3">
          {(Object.keys(TASKS) as CoachTask[]).map((k) => <button key={k} aria-pressed={task === k} onClick={() => { setTask(k); setOut(""); setPlan(null); setErr(""); }}>{TASKS[k].label}</button>)}
        </div>
        <p className="m-0 mb-3 text-[13.5px] text-text-2">{t.hint}</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go(); }}>
          {t.needsInput ? (
            <textarea className="wh-textarea flex-1 !min-h-[64px]" value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.placeholder} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go(); }} />
          ) : <div className="flex-1" />}
          <button className="btn btn-accent self-end" type="submit" disabled={busy || !connected || (t.needsInput && !input.trim())}>
            <IconSend size={15} /> {busy ? "Driving…" : t.needsInput ? "Ask" : t.label}
          </button>
        </form>
        {!connected && <p className="mb-0 mt-3 text-[13px] text-text-3">No model connected yet. <button className="text-accent underline" onClick={ui.openSettings}>Connect one</button> (Groq and OpenRouter have free tiers). Without a key, the rule-based charioteer on the Now tab still reads your wheel.</p>}
        {wait > 0 && <p className="mb-0 mt-3 text-[13px] text-text-3">Rate limited; retrying in {Math.ceil(wait / 1000)} s…</p>}
        {err && <p className="mb-0 mt-3 text-[13.5px] text-preyas">{err}</p>}
      </div>

      {(out || (busy && task !== "plan")) && (
        <div className="wh-card">
          <RichAnswer text={out} cites={cites} caret={busy} />
          {!busy && <p className="mb-0 mt-3 text-[12px] text-text-4">Generated by {settings.model}. Citations open the real passage; check the teaching against the text.</p>}
        </div>
      )}
      {busy && task === "plan" && <div className="wh-card text-text-3">Weaving saṅkalpa into vows…</div>}

      {plan && (
        <div className="wh-card">
          <div className="wh-h"><h3>{plan.aim.title}</h3><span className="sub">{plan.aim.weeks} weeks · {plan.aim.boon}</span></div>
          <p className="m-0 mb-3 font-serif italic text-text-2">“{plan.aim.why}”</p>
          {plan.vows.map((v, i) => (
            <div key={i} className="wh-row">
              <KDot k={v.kosha} size={10} />
              <div className="min-w-0 flex-1">
                <div className="t">{v.title}</div>
                <div className="s">{KOSHA[v.kosha].en} · {v.sphere} · {v.cadence}×/week{v.minutes ? ` · ${v.minutes} min` : ""} · ember: {v.ember}</div>
                {v.why && <div className="mt-1 text-[12.5px] text-text-3"><RichAnswer text={v.why} cites={cites} className="!text-[12.5px]" /></div>}
              </div>
            </div>
          ))}
          <div className="mt-3 rounded-xl border border-line bg-surface-2 p-3 text-[14px]"><b>First, today:</b> {plan.first}</div>
          {plan.note && <RichAnswer text={plan.note} cites={cites} className="mt-3" />}
          <div className="mt-3 flex justify-end">
            <button className="btn btn-accent" onClick={importPlan} disabled={imported}>{imported ? "Added to your wheel" : "Add aim, vows and today's first step"}</button>
          </div>
        </div>
      )}
    </div>
  );
}
