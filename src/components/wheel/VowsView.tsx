"use client";
// Vrata: the vows that turn the wheel. Each has a sheath, a cadence, an ember, and at most one is the keystone.
import { useMemo, useRef, useState } from "react";
import { KOSHA, KOSHAS, TEMPLATES, type Kosha } from "@/lib/wheel/canon";
import { dayKey, vowStats, type Sphere, type Vow, type WheelState } from "@/lib/wheel/engine";
import { wheel } from "@/lib/wheel/store";
import { IconDownload, IconPlus, IconTrash } from "@/components/ui/Icons";
import { Cite, KDot, KoshaPicker, Moon, Sheet } from "./bits";

type Draft = Omit<Vow, "id" | "created">;
const blank = (k: Kosha = "anna"): Draft => ({ title: "", kosha: k, sphere: KOSHA[k].sphere, cadence: 5, minutes: 15, ember: "", why: "" });

export function VowsView({ state }: { state: WheelState }) {
  const today = dayKey();
  const [edit, setEdit] = useState<{ id?: string; d: Draft } | null>(null);
  const vows = state.vows.filter((v) => !v.archived);
  const stats = useMemo(() => new Map(vows.map((v) => [v.id, vowStats(state, v, today)])), [state, today, vows]);
  const covered = new Set(vows.map((v) => v.kosha));
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  return (
    <div>
      <div className="wh-card">
        <div className="wh-h">
          <div><p className="wh-label m-0">Vrata · vows</p><h3 className="mt-1">The vows that turn your wheel</h3></div>
          <button className="btn btn-sm btn-accent" onClick={() => setEdit({ d: blank() })}><IconPlus size={14} /> New vow</button>
        </div>
        <p className="m-0 mb-4 text-[13.5px] text-text-3">
          Keep them small enough to keep like breath <Cite id="BU_1.5.23" />. Choose one as your keystone (eka-vrata). Every vow has an ember: its smallest version for hard days <Cite id="ChU_6.7.5" />. Measure the doing, not the fruit <Cite id="IU_1" />.
        </p>
        {vows.map((v) => {
          const s = stats.get(v.id)!;
          return (
            <div key={v.id} className="wh-row">
              <Moon kala={s.kala} size={28} />
              <div className="min-w-0 flex-1">
                <div className="t truncate">{v.title}</div>
                <div className="s flex flex-wrap gap-x-3 gap-y-0.5">
                  <span className="inline-flex items-center gap-1.5"><KDot k={v.kosha} />{KOSHA[v.kosha].en}</span>
                  <span>{v.cadence}×/week{v.minutes ? ` · ${v.minutes} min` : ""}</span>
                  <span>{v.sphere === "inner" ? "inner · vidyā" : "outer · avidyā"}</span>
                  <span>ember: {v.ember || "–"}</span>
                  <span>{Math.round(s.heat)}°</span>
                </div>
              </div>
              <button className={`chip ${v.keystone ? "chip-gold" : ""} hidden cursor-pointer sm:inline-flex`} onClick={() => wheel.updateVow(v.id, { keystone: !v.keystone })} title="Eka-vrata: the one vow kept first (BU 1.5.23)">{v.keystone ? "keystone" : "make keystone"}</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setEdit({ id: v.id, d: { ...v } })}>Edit</button>
            </div>
          );
        })}
        {!vows.length && <p className="muted m-0">No vows yet. Pick from the shelves below, one per sheath is a fine start.</p>}
      </div>

      <div className="wh-card">
        <div className="wh-h"><h3>Shelves of practice</h3><span className="sub">tap to add · edit anything afterwards</span></div>
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {KOSHAS.map((k) => (
            <div key={k} className="rounded-xl border border-line bg-surface-2 p-3">
              <div className="mb-2 flex items-center gap-2"><KDot k={k} size={10} /><b className="text-[14px]">{KOSHA[k].en}</b><span className="font-serif text-[13px] italic text-text-3">{KOSHA[k].iast}</span>{!covered.has(k) && <span className="chip chip-preyas ml-auto !text-[11px]">empty sheath</span>}</div>
              <p className="m-0 mb-2 text-[12px] text-text-3">{KOSHA[k].domain}</p>
              {TEMPLATES.filter((t) => t.kosha === k).map((t) => {
                const has = vows.some((v) => v.title === t.title);
                return (
                  <button key={t.title} disabled={has} className="menu-item !items-start disabled:opacity-50" onClick={() => wheel.addVow({ title: t.title, kosha: t.kosha, sphere: KOSHA[t.kosha].sphere, cadence: t.cadence, minutes: t.minutes, ember: t.ember, why: t.why, keystone: !vows.length })}>
                    <IconPlus size={14} className="mt-1 flex-none" />
                    <span><span className="block text-text">{t.title}</span><span className="block text-[12px] text-text-3">{t.cadence}×/wk · ember: {t.ember} · {t.why}</span></span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="wh-card">
        <div className="wh-h"><h3>Your data</h3><span className="sub">kept only in this browser; nothing is sent anywhere</span></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-sm" onClick={() => { const b = new Blob([wheel.exportJson()], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `wheel-${today}.json`; a.click(); URL.revokeObjectURL(a.href); }}><IconDownload size={14} /> Export</button>
          <button className="btn btn-sm" onClick={() => file.current?.click()}>Import</button>
          <input ref={file} type="file" accept="application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { wheel.importJson(await f.text()); setMsg("Imported."); } catch (err) { setMsg((err as Error).message); } e.target.value = ""; }} />
          <button className="btn btn-sm" onClick={() => { if (confirm("Replace your wheel with the sample life? Export first if you want to keep yours.")) wheel.loadSample(); }}>Load sample life</button>
          <button className="btn btn-sm btn-ghost text-preyas" onClick={() => { if (confirm("Erase every vow, deed and check-in on this device? This cannot be undone.")) wheel.reset(); }}><IconTrash size={14} /> Erase all</button>
        </div>
        {msg && <p className="mb-0 mt-2 text-[12.5px] text-text-3">{msg}</p>}
      </div>

      <VowSheet key={edit?.id ?? (edit ? "new" : "none")} edit={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function VowSheet({ edit, onClose }: { edit: { id?: string; d: Draft } | null; onClose: () => void }) {
  const [d, setD] = useState<Draft>(edit?.d ?? blank());
  const upd = (p: Partial<Draft>) => setD({ ...d, ...p });
  const save = () => {
    if (!d.title.trim()) return;
    const clean = { ...d, title: d.title.trim(), ember: d.ember.trim() || "The smallest version" };
    if (edit?.id) wheel.updateVow(edit.id, clean);
    else wheel.addVow(clean);
    onClose();
  };
  return (
    <Sheet open={Boolean(edit)} onClose={onClose} title={edit?.id ? "Edit vow" : "A new vow"}>
      <div className="space-y-4">
        <label className="wh-field"><span>The vow</span><input className="wh-input" value={d.title} onChange={(e) => upd({ title: e.target.value })} placeholder="e.g. Write 500 words" /></label>
        <div className="wh-field"><span>Sheath</span><KoshaPicker value={d.kosha} onChange={(k) => upd({ kosha: k, sphere: KOSHA[k].sphere })} /></div>
        <div className="wh-field"><span>Inner or outer? <Cite id="IU_11" /></span>
          <div className="wh-pills">{(["outer", "inner"] as Sphere[]).map((s) => <button key={s} type="button" aria-pressed={d.sphere === s} onClick={() => upd({ sphere: s })}>{s === "outer" ? "Outer (avidyā): world, work, body" : "Inner (vidyā): mind, meaning, self"}</button>)}</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="wh-field"><span>Days a week: <b className="num text-text">{d.cadence}</b></span><input type="range" className="wh-range" min={1} max={7} value={d.cadence} onChange={(e) => upd({ cadence: Number(e.target.value) })} /></label>
          <label className="wh-field"><span>Minutes: <b className="num text-text">{d.minutes}</b></span><input type="range" className="wh-range" min={0} max={180} step={5} value={d.minutes} onChange={(e) => upd({ minutes: Number(e.target.value) })} /></label>
        </div>
        {d.minutes > 45 && <p className="m-0 text-[12.5px] text-preyas">Over 45 minutes is hard to keep like breath. Consider a smaller vow and let it grow <Cite id="BU_1.5.21" />.</p>}
        <label className="wh-field"><span>Its ember: the smallest version that still counts</span><input className="wh-input" value={d.ember} onChange={(e) => upd({ ember: e.target.value })} placeholder="e.g. Write one sentence" /></label>
        <label className="wh-field"><span>Why (optional)</span><input className="wh-input" value={d.why ?? ""} onChange={(e) => upd({ why: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-[13.5px] text-text-2"><input type="checkbox" checked={Boolean(d.keystone)} onChange={(e) => upd({ keystone: e.target.checked })} /> Make this my keystone vow (only one)</label>
        <div className="flex justify-between gap-2">
          {edit?.id ? <button className="btn btn-ghost text-preyas" onClick={() => { if (confirm("Delete this vow? Its past deeds stay in your history.")) { wheel.removeVow(edit.id!); onClose(); } }}>Delete</button> : <span />}
          <div className="flex gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-accent" onClick={save} disabled={!d.title.trim()}>Save vow</button></div>
        </div>
      </div>
    </Sheet>
  );
}
