"use client";
// The codex: each flow of the Upanishads that drives the Wheel, with its passages (real translations from the
// corpus), what the app computes, and the formula.
import Link from "next/link";
import { useState } from "react";
import { COMPANIONS, FLOWS, type Flow } from "@/lib/wheel/canon";
import type { VerseMap } from "@/lib/wheel/coach";
import { IconArrow } from "@/components/ui/Icons";
import { Cite } from "./bits";

const WHERE: Record<Flow["where"], string> = { now: "Now", past: "Past", future: "Future", vows: "Vows", wheel: "The wheel" };

export function FlowsView({ verses }: { verses: VerseMap }) {
  const [q, setQ] = useState("");
  const match = (f: Flow) => !q.trim() || `${f.iast} ${f.title} ${f.teaching} ${f.mechanism}`.toLowerCase().includes(q.toLowerCase());
  return (
    <div>
      <div className="wh-card">
        <p className="wh-label m-0">The codex</p>
        <h3 className="mt-1 font-serif text-[24px] font-medium">Sixteen flows that turn the wheel, and ten companions</h3>
        <p className="m-0 mt-2 text-[14px] leading-relaxed text-text-2">
          A person of sixteen parts, like spokes in a hub <Cite id="PU_6.6" />. Each flow below is a teaching found in the thirteen Principal Upanishads, turned into something the app measures or does. The passages are the real translations in this library: tap a reference to read it in full, with Sanskrit and Śaṅkara's commentary. Paraphrases are editorial.
        </p>
        <input className="wh-input mt-3" placeholder="Filter the flows…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter flows" />
      </div>
      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-2">{FLOWS.filter(match).map((f) => <FlowCard key={f.id} f={f} verses={verses} />)}</div>
      <h3 className="display mb-0 mt-10 text-[24px]">Companions in the practice</h3>
      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-2">{COMPANIONS.filter(match).map((f) => <FlowCard key={f.id} f={f} verses={verses} />)}</div>
    </div>
  );
}

function FlowCard({ f, verses }: { f: Flow; verses: VerseMap }) {
  const v = verses[f.refs[0]];
  return (
    <article className="wh-flow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="no">{String(f.n).padStart(2, "0")} · {WHERE[f.where]}</span>
          <h4 className="m-0 mt-0.5 font-serif text-[19px] font-medium leading-snug">{f.iast}</h4>
          <p className="m-0 text-[14px] text-text-2">{f.title}</p>
        </div>
      </div>
      {f.deva && <p className="deva m-0 text-[16px] leading-[1.7] text-gold">{f.deva}</p>}
      {v && (
        <blockquote className="wh-quote m-0">
          “{excerpt(v.text, f.focus)}”
          <Link href={v.href} className="ml-2 inline-flex items-center gap-1 whitespace-nowrap font-sans text-[12px] text-accent">{v.label} <IconArrow size={12} /></Link>
        </blockquote>
      )}
      <p className="m-0 text-[14px] leading-relaxed text-text-2"><b className="text-text">The teaching.</b> {f.teaching}</p>
      <p className="m-0 text-[14px] leading-relaxed text-text-2"><b className="text-text">In the wheel.</b> {f.mechanism}</p>
      {f.formula && <pre className="wh-formula m-0">{f.formula}</pre>}
      <div className="flex flex-wrap items-center gap-1.5 pt-1"><span className="text-[12px] text-text-4">Sources</span>{f.refs.map((r) => <Cite key={r} id={r} />)}</div>
    </article>
  );
}

/** About 360 characters of the passage, starting near the focus words when given. */
function excerpt(text: string, focus?: string): string {
  const at = focus ? text.indexOf(focus) : -1;
  const start = at > 0 ? Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 40)) + 1) : 0;
  const body = text.slice(start, start + 360);
  const cut = start + 360 < text.length ? `${body.replace(/\s+\S*$/, "")}…` : body;
  return `${start > 0 ? "…" : ""}${cut}`;
}
