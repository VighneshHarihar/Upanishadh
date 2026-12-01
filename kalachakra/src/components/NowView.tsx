// Prāṇa, the hub (ChU 7.15.1): today. Saṅkalpa → karma, the evening check-in, and the charioteer's reading.
import { useMemo, useRef, useState } from "react";
import { KOSHA, KOSHAS, type Kosha } from "@/lib/canon";
import { activeSpan, advise, base, deedsOf, type Trace, gunaAdvice, multiplier, normalizeGuna, potency, sleepMinutes, vowStats, FULL_MULT, type CheckIn, type Deed, type Indices, type Quality, type Sphere, type Vow, type WheelState } from "@/lib/engine";
import { wheel } from "@/lib/store";
import { snapOfIntention, snapOfVow, type Snap } from "@/lib/thread";
import { haptic, ui } from "@/lib/ui";
import { IconCheck, IconPlay, IconPlus, IconTrash } from "@/components/Icons";
import { Cite, KDot, KoshaPicker, Moon, Radar, Sheet, Stat, pct } from "./bits";
import { DayThread, NowBanner } from "./ThreadView";

export function NowView({ state, today, ix, tr, onGo }: { state: WheelState; today: string; ix: Indices; tr: Trace; onGo: (tab: "vows" | "sarathi" | "wheel") => void }) {
  const [sheet, setSheet] = useState<null | { vow?: Vow; intentionId?: string; title?: string; kosha?: Kosha; sphere?: Sphere }>(null);
  const [newInt, setNewInt] = useState("");
  const [newK, setNewK] = useState<Kosha>("vijnana");
  const vows = state.vows.filter((v) => !v.archived);
  const stats = useMemo(() => vows.map((v) => vowStats(state, v, today)), [state, today, vows]);
  const ints = state.intentions.filter((i) => i.day === today);
  const todays = state.deeds.filter((d) => d.day === today);
  const unplanned = todays.filter((d) => !d.vowId && !ints.some((i) => i.deedId === d.id));
  const ordered = [...stats].sort((a, b) => Number(b.vow.keystone ?? 0) - Number(a.vow.keystone ?? 0) || Number(a.keptToday) - Number(b.keptToday) || KOSHAS.indexOf(a.vow.kosha) - KOSHAS.indexOf(b.vow.kosha));
  const advice = useMemo(() => advise(state, today, ix).slice(0, 4), [state, today, ix]);
  const hour = new Date().getHours();
  const greet = hour < 5 ? "Still night." : hour < 12 ? "Uttiṣṭhata. Arise, awake." : hour < 17 ? "The day is prāṇa." : "Evening: the watching bird.";
  const planned = vows.length + ints.length;
  const doneCount = stats.filter((s) => s.keptToday).length + ints.filter((i) => i.deedId).length;

  const ember = (v: Vow) => { haptic(); return wheel.logDeed({ day: today, title: v.ember, kosha: v.kosha, sphere: v.sphere, quality: "shreyas", minutes: 0, vowId: v.id, planned: true, ember: true }); };
  /** Kept by a tick: undo it. Kept on the thread: open that span, where it can be mended. */
  const undo = (vowId: string) => {
    const d = [...todays].reverse().find((x) => x.vowId === vowId);
    if (d) { wheel.removeDeed(d.id); return; }
    const sp = [...deedsOf(state)].reverse().find((x) => x.day === today && x.vowId === vowId && x.span);
    if (sp?.span) ui.editSpan(sp.span);
  };
  const act = activeSpan(state);
  /** Begin it on the thread: whatever was being done ends now. */
  const begin = (snap: Snap) => {
    const err = wheel.thread.begin(snap);
    if (err) ui.toast(err);
    else { haptic(18); ui.toast(`Now: ${snap.title}`); }
  };

  const last = tr.points[tr.points.length - 1];
  const [allAdvice, setAllAdvice] = useState(false);
  return (
    <div>
      <NowBanner state={state} />

      <section className="wh-card" aria-labelledby="practice-h">
        <div className="wh-h !mb-2">
          <div>
            <p className="wh-label m-0">Prāṇa · today</p>
            <h3 id="practice-h" className="mt-1">{greet}</h3>
          </div>
          {planned > 0 && <span className="sub num">{doneCount} of {planned} kept</span>}
        </div>
        {planned > 0 && <div className="thread-progress mb-4" aria-hidden><i style={{ width: `${(doneCount / Math.max(1, planned)) * 100}%`, background: "var(--accent)" }} /></div>}

        {!vows.length && (
          <div className="wh-empty">
            <p className="m-0 mb-3">No vows yet. A wheel turns from the hub outwards <Cite id="ChU_7.15.1" />.</p>
            <button className="btn btn-accent" onClick={() => onGo("vows")}>Choose your first vows</button>
          </div>
        )}

        {ordered.map((s) => {
          const v = s.vow;
          const done = deedsOf(state).filter((d) => d.day === today && d.vowId === v.id);
          const full = done.find((d) => !d.ember);
          const doing = act?.vowId === v.id;
          return (
            <div key={v.id} className="practice" data-done={s.keptToday ? "1" : undefined}>
              <button className="wh-check" aria-pressed={s.keptToday} aria-label={s.keptToday ? `Undo ${v.title}` : `Log ${v.title}`} onClick={() => (s.keptToday ? undo(v.id) : setSheet({ vow: v }))}>
                {s.keptToday && <IconCheck size={16} />}
              </button>
              <div className="min-w-0 flex-1">
                <div className="t clamp-2">{v.title}</div>
                <div className="s">
                  {v.keystone && <span className="text-gold" title="Eka-vrata: your one keystone vow (BU 1.5.23)">keystone</span>}
                  <span className="inline-flex items-center gap-1.5"><KDot k={v.kosha} size={7} /> {KOSHA[v.kosha].en}</span>
                  <span title="Tapas: heat of this vow, 0–100 (half-life 7 days)">{Math.round(s.heat)}°</span>
                  {s.streak > 1 && <span>{s.streak}-day thread</span>}
                  {doing && <span className="text-gold">on the thread now</span>}
                  {done.length > 0 && !doing && <span className="text-accent">{done.some((d) => d.span) ? `kept on the thread · ${done.reduce((a, d) => a + d.minutes, 0)} min` : full ? `×${multiplier(full).toFixed(2)} potency` : "ember kept"}</span>}
                  {s.fatigue && <span className="text-preyas">fatigue: halve it</span>}
                </div>
                {!doing && (v.minutes > 0 || !s.keptToday) && (
                  <div className="acts">
                    {v.minutes > 0 && <button className="go" onClick={() => begin(snapOfVow(v))} aria-label={`Begin ${v.title} on the thread`}><IconPlay size={11} /> Begin</button>}
                    {!s.keptToday && <button onClick={() => ember(v)} title={`Just the ember: ${v.ember}`}>Ember only</button>}
                  </div>
                )}
              </div>
              <Moon kala={s.kala} size={28} title={`Mastery ${s.kala}/16 kalās`} />
            </div>
          );
        })}

        {ints.map((i) => (
          <div key={i.id} className="practice" data-done={i.deedId ? "1" : undefined}>
            <button className="wh-check" aria-pressed={Boolean(i.deedId)} aria-label={i.deedId ? `Undo ${i.title}` : `Done: ${i.title}`} onClick={() => (i.deedId?.startsWith("s:") ? ui.editSpan(i.deedId.slice(2)) : i.deedId ? wheel.removeDeed(i.deedId) : setSheet({ intentionId: i.id, title: i.title, kosha: i.kosha, sphere: i.sphere }))}>
              {i.deedId && <IconCheck size={16} />}
            </button>
            <div className="min-w-0 flex-1">
              <div className="t clamp-2">{i.title}</div>
              <div className="s"><span className="inline-flex items-center gap-1.5"><KDot k={i.kosha} size={7} /> {KOSHA[i.kosha].en}</span><span>saṅkalpa</span>{i.deedId?.startsWith("s:") && <span className={act?.intentionId === i.id ? "text-gold" : "text-accent"}>{act?.intentionId === i.id ? "on the thread now" : "kept on the thread"}</span>}</div>
              {!i.deedId && <div className="acts"><button className="go" onClick={() => begin(snapOfIntention(i))}><IconPlay size={11} /> Begin</button></div>}
            </div>
            <button className="btn btn-ghost btn-icon -mr-1 -mt-1" aria-label={`Remove ${i.title}`} onClick={() => wheel.removeIntention(i.id)}><IconTrash size={15} /></button>
          </div>
        ))}

        <form className="intend" onSubmit={(e) => { e.preventDefault(); if (!newInt.trim()) return; wheel.addIntention({ day: today, title: newInt.trim(), kosha: newK, sphere: KOSHA[newK].sphere }); setNewInt(""); }}>
          <input className="wh-input" placeholder="Add a saṅkalpa for today…" value={newInt} onChange={(e) => setNewInt(e.target.value)} aria-label="New intention" />
          <div className="flex gap-2">
            <select className="wh-select flex-1" value={newK} onChange={(e) => setNewK(e.target.value as Kosha)} aria-label="Sheath">
              {KOSHAS.map((k) => <option key={k} value={k}>{KOSHA[k].en}</option>)}
            </select>
            <button className="btn flex-none" type="submit" disabled={!newInt.trim()}><IconPlus size={15} /> Intend</button>
          </div>
        </form>

        <div className="mt-4 border-t border-line pt-4">
          <button className="btn w-full sm:w-auto" onClick={() => setSheet({})}><IconPlus size={15} /> Log a moment</button>
          <p className="m-0 mt-2 text-[12.5px] text-text-3">A good act on impulse, or something pleasant you gave in to. Honesty makes the wheel true <Cite id="KaU_1.2.2" />.</p>
        </div>
        {unplanned.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {unplanned.map((d) => (
              <span key={d.id} className={`chip ${d.quality === "preyas" ? "chip-preyas" : ""}`}>
                <KDot k={d.kosha} /> {d.title}
                <button className="-my-2 ml-1 px-1 py-2 opacity-60 hover:opacity-100" aria-label={`Remove ${d.title}`} onClick={() => wheel.removeDeed(d.id)}>×</button>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="wh-card" aria-labelledby="thread-h">
        <div className="wh-h"><div><p className="wh-label m-0">Sūtra · the thread</p><h3 id="thread-h" className="mt-1">Today's thread</h3></div><Cite id="BU_3.7.2" /></div>
        {state.spans.length ? <DayThread state={state} day={today} compact /> : <p className="muted m-0 text-[13.5px]">Begin the thread above, and the hours of your day collect here, each one editable.</p>}
      </section>

      <section className="wh-card" aria-labelledby="reading-h">
        <div className="wh-h"><h3 id="reading-h">The charioteer's reading</h3><button className="btn btn-sm" onClick={() => onGo("sarathi")}>Ask the Sārathi</button></div>
        {advice.length ? (
          <ul className="m-0 list-none space-y-3 p-0">
            {advice.slice(0, allAdvice ? 4 : 2).map((a) => (
              <li key={a.id} className="flex gap-3 text-[14.5px] leading-relaxed text-text-2">
                <span className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                <span>{a.text} <Cite id={a.ref} /></span>
              </li>
            ))}
          </ul>
        ) : <p className="muted m-0">Nothing to correct. Keep the thread.</p>}
        {advice.length > 2 && <button className="btn btn-sm btn-ghost mt-2" onClick={() => setAllAdvice(!allAdvice)}>{allAdvice ? "Less" : `${advice.length - 2} more`}</button>}
      </section>

      <button className="wh-card wh-hub w-full text-left" onClick={() => onGo("wheel")} aria-label={`Wholeness ${Math.round(ix.purnata)} of 100. Open the wheel`}>
        <div className="min-w-0 flex-1">
          <p className="wh-label m-0">Pūrṇatā · wholeness</p>
          <div className="mt-1 flex items-baseline gap-2"><span className="num font-serif text-[44px] leading-none">{Math.round(ix.purnata)}</span><span className="text-[13px] text-text-3">/ 100</span></div>
          <div className="mt-3 space-y-1.5">
            {KOSHAS.map((k) => (
              <div key={k} className="grid grid-cols-[64px_1fr_24px] items-center gap-2 text-[12px] text-text-3">
                <span className="inline-flex items-center gap-1.5"><KDot k={k} size={7} />{KOSHA[k].en}</span>
                <span className="h-[6px] overflow-hidden rounded bg-surface-3"><i className="block h-full rounded" style={{ width: `${last?.level[k] ?? 0}%`, background: KOSHA[k].color }} /></span>
                <span className="num text-right">{Math.round(last?.level[k] ?? 0)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden w-[140px] flex-none min-[400px]:block">{last && <Radar level={last.level} labels={false} size={150} />}</div>
      </button>

      <details className="wh-card disclose">
        <summary><span><span className="wh-label block">Each a teaching made measurable</span><span className="mt-1 block font-serif text-[19px] text-text">Your indices</span></span></summary>
        <div className="wh-stats mt-3">
          <Stat name="Sārathi" value={ix.sarathi === null ? "–" : `${Math.round(ix.sarathi)}`} frac={ix.sarathi === null ? null : ix.sarathi / 100} refs={["KaU_1.3.9"]} desc={`Follow-through ${pct(ix.followThrough)}% × your chariot.`} />
          <Stat name="Dhīra" value={pct(ix.dhira)} unit="%" frac={ix.dhira} refs={["KaU_1.2.2"]} desc="The good over the pleasant, 7 days." />
          <Stat name="Vidyā·Avidyā" value={ix.balance === null ? "–" : ix.balance.toFixed(2)} frac={ix.balance} refs={["IU_11"]} desc={ix.balance === null ? "Inner and outer." : ix.outer > ix.inner * 1.2 ? "Leaning outer: add inner." : ix.inner > ix.outer * 1.2 ? "Leaning inner: add outer." : "Inner and outer together."} />
          <Stat name="Niṣṭhā" value={pct(ix.nishtha)} unit="%" frac={ix.nishtha} refs={["ChU_7.21.1"]} desc="Days with a good deed, of 21." />
          <Stat name="Tapas" value={ix.heat === null ? "–" : `${Math.round(ix.heat)}°`} frac={ix.heat === null ? null : ix.heat / 100} refs={["PU_1.2"]} desc="Average heat of your vows." />
          <Stat name="Pūrṇatā" value={`${Math.round(ix.purnata)}`} unit="/100" frac={ix.purnata / 100} refs={["TU_2.2"]} desc="Geometric mean of the sheaths." />
        </div>
        <Funnel ix={ix} />
      </details>

      <CheckInCard key={`${today}:${state.checkins[today] ? "saved" : "new"}`} state={state} today={today} />

      <DeedSheet key={sheet ? JSON.stringify(sheet) : "x"} open={Boolean(sheet)} onClose={() => setSheet(null)} today={today} preset={sheet ?? {}} />
    </div>
  );
}

function Funnel({ ix }: { ix: Indices }) {
  const f = ix.funnel;
  const rows = [
    { k: "Āśā", en: "open aims", v: f.aims, ref: "ChU_7.14.1" },
    { k: "Kratu", en: "intended this week", v: f.intended, ref: "BU_4.4.5" },
    { k: "Karma", en: "kept as intended", v: f.done, ref: "ChU_7.21.1" },
    { k: "Svabhāva", en: "good on impulse", v: f.impulse, ref: "BU_4.4.5" },
    { k: "Preyas", en: "pleasant indulgences", v: f.preyas, ref: "KaU_1.2.1" },
  ];
  const max = Math.max(1, ...rows.map((r) => r.v));
  return (
    <div className="mt-5">
      <p className="wh-label mb-2">The pipeline of becoming · 7 days</p>
      <div className="space-y-1.5">
        {rows.map((r) => (
          <div key={r.k} className="grid grid-cols-[110px_1fr_36px] items-center gap-3 text-[13px] sm:grid-cols-[170px_1fr_36px]">
            <span className="truncate text-text-2"><b className="font-semibold">{r.k}</b> <span className="text-text-3">{r.en}</span></span>
            <span className="h-[14px] overflow-hidden rounded-[4px] bg-surface-3"><i className="block h-full rounded-[4px]" style={{ width: `${(r.v / max) * 100}%`, background: r.k === "Preyas" ? "var(--preyas)" : "var(--accent)", opacity: r.k === "Preyas" ? 0.8 : 0.4 + (0.6 * (rows.length - rows.indexOf(r))) / rows.length }} /></span>
            <span className="num text-right text-text-2">{r.v}</span>
          </div>
        ))}
      </div>
      {f.intended > 0 && <p className="mb-0 mt-2 text-[12.5px] text-text-3">Conversion from intention to deed: <b className="text-text-2">{Math.round((f.done / f.intended) * 100)}%</b>. Where the bars narrow is where potential leaks.</p>}
    </div>
  );
}

function DeedSheet({ open, onClose, today, preset }: { open: boolean; onClose: () => void; today: string; preset: { vow?: Vow; intentionId?: string; title?: string; kosha?: Kosha; sphere?: Sphere } }) {
  const v = preset.vow;
  const [title, setTitle] = useState(v?.title ?? preset.title ?? "");
  const [kosha, setKosha] = useState<Kosha>(v?.kosha ?? preset.kosha ?? "anna");
  const [quality, setQuality] = useState<Quality>("shreyas");
  const [minutes, setMinutes] = useState(v?.minutes ?? 20);
  const [m, setM] = useState({ vidya: false, shraddha: false, upanishad: false });
  const planned = Boolean(v || preset.intentionId);
  const draft: Deed = { id: "", day: today, at: "", title, kosha, sphere: v?.sphere ?? preset.sphere ?? KOSHA[kosha].sphere, quality, minutes, vowId: v?.id, planned, ...m };
  const pot = potency(draft);
  const save = () => {
    if (!title.trim()) return;
    const { id: _i, at: _a, ...rest } = draft;
    const d = { ...rest, title: title.trim() };
    if (preset.intentionId) wheel.completeIntention(preset.intentionId, d);
    else wheel.logDeed(d);
    haptic(18);
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title={v ? "Keep the vow" : preset.intentionId ? "Saṅkalpa kept" : "Log a deed"}>
      <div className="space-y-4">
        <label className="wh-field"><span>What did you do?</span><input className="wh-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Ran 5 km" /></label>
        {!v && <div className="wh-field"><span>Sheath</span><KoshaPicker value={kosha} onChange={setKosha} /></div>}
        {!planned && (
          <div className="wh-field">
            <span>The good or the pleasant? <Cite id="KaU_1.2.2" /></span>
            <div className="wh-pills">
              <button type="button" aria-pressed={quality === "shreyas"} onClick={() => setQuality("shreyas")}>Śreyas: good, even if hard</button>
              <button type="button" aria-pressed={quality === "preyas"} onClick={() => setQuality("preyas")}>Preyas: pleasant now, costly later</button>
            </div>
          </div>
        )}
        <label className="wh-field">
          <span>Minutes: <b className="num text-text">{minutes}</b> (0 for a yes/no act)</span>
          <input type="range" className="wh-range" min={0} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
        </label>
        {quality === "shreyas" && (
          <div className="wh-field">
            <span>Was it done with… <Cite id="ChU_1.1.10" /></span>
            <div className="wh-mult">
              {([["vidya", "Knowledge", "I knew why I did it"], ["shraddha", "Faith", "I believed in it"], ["upanishad", "Attention", "I was fully present"]] as const).map(([k, b, s]) => (
                <button key={k} type="button" aria-pressed={m[k]} onClick={() => setM({ ...m, [k]: !m[k] })}><b>{b}</b><span>{s}</span></button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3">
          <span className="text-[13px] text-text-3">Potency <span className="num">{base(minutes).toFixed(2)}{quality === "shreyas" ? ` × ${multiplier(m).toFixed(2)}` : ` × −0.6`}</span></span>
          <b className={`num font-serif text-[22px] ${pot < 0 ? "text-preyas" : "text-accent"}`}>{pot >= 0 ? "+" : ""}{pot.toFixed(2)}</b>
        </div>
        {quality === "shreyas" && multiplier(m) < FULL_MULT && <p className="m-0 text-[12.5px] text-text-3">The same act done with knowledge, faith and attention is {FULL_MULT.toFixed(2)}× as potent.</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-accent" onClick={save} disabled={!title.trim()}>Log it</button>
        </div>
      </div>
    </Sheet>
  );
}

const DEFAULT_CI = (day: string): CheckIn => ({ day, sattva: 34, rajas: 33, tamas: 33, horses: 3, reins: 3, driver: 3, sleep: 7, ahara: 3, damyata: false, datta: false, dayadhvam: false, witness: "" });

function CheckInCard({ state, today }: { state: WheelState; today: string }) {
  const saved = state.checkins[today];
  // the night's sleep, measured from rest spans on the thread (ChU 6.8.1)
  const measured = state.spans.length ? sleepMinutes(state.spans, today, Date.now()) : 0;
  const [c, setC] = useState<CheckIn>(saved ?? { ...DEFAULT_CI(today), ...(measured > 0 ? { sleep: Math.min(11, Math.max(3, Math.round((measured / 60) * 2) / 2)) } : {}) });
  const [dirty, setDirty] = useState(false);
  const set = (p: Partial<CheckIn>) => { setC({ ...c, ...p }); setDirty(true); };
  const g = gunaAdvice(c);
  const [open, setOpen] = useState(!saved && new Date().getHours() >= 18);
  if (!open)
    return (
      <button className="wh-card flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(true)} aria-expanded={false}>
        <span><span className="wh-label block">Evening · two minutes</span><span className="mt-1 block font-serif text-[19px]">Check-in</span>
          <span className="mt-0.5 block text-[12.5px] text-text-3">{saved ? `Saved · sattva ${Math.round(saved.sattva)}, sleep ${saved.sleep} h` : "Guṇas, the chariot, sleep, intake, the three Da's, the witness"}</span></span>
        <span className="btn btn-sm flex-none">{saved ? "Edit" : "Begin"}</span>
      </button>
    );
  return (
    <div className="wh-card">
      <div className="wh-h"><h3>Evening check-in</h3><span className="sub">{saved ? (dirty ? "unsaved changes" : "saved for today") : "two minutes, once a day"}</span></div>
      <div className="grid gap-5 md:grid-cols-[minmax(0,240px)_1fr]">
        <div>
          <p className="wh-label mb-1">Today's state <Cite id="MaiU_5.5" /></p>
          <div className="mx-auto max-w-[260px]"><GunaTriangle value={c} onChange={(x) => set(x)} /></div>
          <p className="m-0 mt-1 text-[12.5px] leading-snug text-text-3">{g.text}</p>
        </div>
        <div className="space-y-4">
          <div>
            <p className="wh-label mb-2">The chariot <Cite id="KaU_1.3.3" /></p>
            {([["horses", "Horses: senses", "wild", "well-trained"], ["reins", "Reins: mind", "slack", "steady"], ["driver", "Driver: intellect", "asleep", "clear"]] as const).map(([k, l, lo, hi]) => (
              <div key={k} className="mb-2 grid grid-cols-[96px_1fr] items-center gap-2 text-[13px] sm:grid-cols-[132px_1fr]">
                <span className="text-text-2">{l}</span>
                <div className="wh-pills !flex-nowrap !gap-1" role="group" aria-label={l}>
                  {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="!h-8 !w-8 !justify-center !px-0 sm:!w-9" aria-pressed={c[k] === n} onClick={() => set({ [k]: n })} title={n === 1 ? lo : n === 5 ? hi : undefined}>{n}</button>)}
                </div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="wh-field"><span>Sleep last night: <b className="num text-text">{c.sleep} h</b>{measured > 0 && <> (the thread measured {(measured / 60).toFixed(1)} h <Cite id="ChU_6.8.1" />)</>}</span><input type="range" className="wh-range" min={3} max={11} step={0.5} value={c.sleep} onChange={(e) => set({ sleep: Number(e.target.value) })} /></label>
            <label className="wh-field"><span>Purity of intake (food, media, company): <b className="num text-text">{c.ahara}/5</b> <Cite id="ChU_7.26.2" /></span><input type="range" className="wh-range" min={1} max={5} step={1} value={c.ahara} onChange={(e) => set({ ahara: Number(e.target.value) })} /></label>
          </div>
          <div>
            <p className="wh-label mb-2">The thunder's three Da's <Cite id="BU_5.2.3" /></p>
            <div className="wh-pills">
              {([["damyata", "Dāmyata: I restrained"], ["datta", "Datta: I gave"], ["dayadhvam", "Dayadhvam: I was kind"]] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={c[k]} onClick={() => set({ [k]: !c[k] })}>{c[k] && <IconCheck size={13} />}{l}</button>
              ))}
            </div>
          </div>
          <label className="wh-field"><span>The watching bird: one sentence about today, seen from outside <Cite id="MuU_3.1.1" /></span><input className="wh-input" value={c.witness} onChange={(e) => set({ witness: e.target.value })} placeholder="e.g. Noticed the urge to scroll, and let it pass." /></label>
          <div className="flex justify-end"><button className="btn btn-accent" onClick={() => { wheel.setCheckIn({ ...c, ...normalizeGuna(c.sattva, c.rajas, c.tamas), day: today }); setDirty(false); setOpen(false); haptic(18); }}>{saved ? "Update check-in" : "Save check-in"}</button></div>
        </div>
      </div>
    </div>
  );
}

/** Drag a point inside the triangle of sattva (top), rajas (right), tamas (left). */
export function GunaTriangle({ value, onChange, trail }: { value: { sattva: number; rajas: number; tamas: number }; onChange?: (v: { sattva: number; rajas: number; tamas: number }) => void; trail?: { sattva: number; rajas: number; tamas: number }[] }) {
  const svg = useRef<SVGSVGElement>(null);
  const W = 240, H = 214;
  const S = [W / 2, 18] as const, Rj = [W - 16, H - 26] as const, Tm = [16, H - 26] as const;
  const toXY = (g: { sattva: number; rajas: number; tamas: number }) => {
    const n = normalizeGuna(g.sattva, g.rajas, g.tamas);
    return [(S[0] * n.sattva + Rj[0] * n.rajas + Tm[0] * n.tamas) / 100, (S[1] * n.sattva + Rj[1] * n.rajas + Tm[1] * n.tamas) / 100] as const;
  };
  const fromXY = (x: number, y: number) => {
    const det = (Rj[1] - Tm[1]) * (S[0] - Tm[0]) + (Tm[0] - Rj[0]) * (S[1] - Tm[1]);
    let a = ((Rj[1] - Tm[1]) * (x - Tm[0]) + (Tm[0] - Rj[0]) * (y - Tm[1])) / det;
    let b = ((Tm[1] - S[1]) * (x - Tm[0]) + (S[0] - Tm[0]) * (y - Tm[1])) / det;
    a = Math.max(0, a); b = Math.max(0, b);
    let c = 1 - a - b;
    if (c < 0) { const t = a + b; a /= t; b /= t; c = 0; }
    return { sattva: a * 100, rajas: b * 100, tamas: c * 100 };
  };
  const drag = (e: React.PointerEvent) => {
    if (!onChange || (e.type === "pointermove" && e.buttons === 0)) return;
    const r = svg.current!.getBoundingClientRect();
    onChange(fromXY(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H));
  };
  const [px, py] = toXY(value);
  const n = normalizeGuna(value.sattva, value.rajas, value.tamas);
  const nudge = (k: "sattva" | "rajas" | "tamas", d: number) => {
    const v = { ...n, [k]: Math.max(0, Math.min(100, n[k] + d)) };
    onChange?.(normalizeGuna(v.sattva, v.rajas, v.tamas));
  };
  return (
    <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className={`w-full ${onChange ? "wh-guna" : ""}`} onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); drag(e); }} onPointerMove={drag}
      role={onChange ? "slider" : "img"} tabIndex={onChange ? 0 : undefined} aria-label={`Guṇas: sattva ${Math.round(n.sattva)}, rajas ${Math.round(n.rajas)}, tamas ${Math.round(n.tamas)}`}
      aria-valuetext={`sattva ${Math.round(n.sattva)}%, rajas ${Math.round(n.rajas)}%, tamas ${Math.round(n.tamas)}%`}
      onKeyDown={(e) => { if (e.key === "ArrowUp") nudge("sattva", 5); else if (e.key === "ArrowRight") nudge("rajas", 5); else if (e.key === "ArrowLeft") nudge("tamas", 5); else if (e.key === "ArrowDown") nudge("sattva", -5); else return; e.preventDefault(); }}>
      <polygon points={`${S.join(",")} ${Rj.join(",")} ${Tm.join(",")}`} fill="var(--surface-2)" stroke="var(--line-3)" strokeWidth={1.2} />
      {[1 / 3, 2 / 3].map((t) => (
        <g key={t} stroke="var(--line)" fill="none">
          <polyline points={`${Tm[0] + (S[0] - Tm[0]) * t},${Tm[1] + (S[1] - Tm[1]) * t} ${Rj[0] + (S[0] - Rj[0]) * t},${Rj[1] + (S[1] - Rj[1]) * t}`} />
        </g>
      ))}
      {trail && trail.length > 1 && <polyline points={trail.map((g) => toXY(g).join(",")).join(" ")} fill="none" stroke="var(--text-4)" strokeWidth={1.2} strokeDasharray="2 3" />}
      {trail?.map((g, i) => { const [x, y] = toXY(g); return <circle key={i} cx={x} cy={y} r={2.6} fill="var(--text-3)" opacity={0.25 + (0.75 * i) / trail.length} />; })}
      <text x={S[0]} y={S[1] - 6} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="var(--text-2)">Sattva {Math.round(n.sattva)}</text>
      <text x={Rj[0]} y={Rj[1] + 18} textAnchor="end" fontSize={11.5} fontWeight={600} fill="var(--text-2)">Rajas {Math.round(n.rajas)}</text>
      <text x={Tm[0]} y={Tm[1] + 18} textAnchor="start" fontSize={11.5} fontWeight={600} fill="var(--text-2)">Tamas {Math.round(n.tamas)}</text>
      <circle cx={px} cy={py} r={9} fill="var(--accent)" stroke="var(--surface)" strokeWidth={3} />
    </svg>
  );
}
