// The thread (sūtra, BU 3.7.2): continuous time inside the wheel. What you are doing now, the one-tap switch, the
// day's spans with their retroactive editor (TU 1.11), and where the time went (MaiU 6.15).
import { useEffect, useMemo, useState } from "react";
import { KOSHA, KOSHAS, TIME_QUALITY, type Activity, type Kosha, type TimeQuality } from "@/lib/canon";
import { activeSpan, addDays, dayKey, dayOfMs, dayPieces, dayStartMs, ledger, potency, spanDeeds, weekStart, type Span, type WheelState } from "@/lib/engine";
import { snapOfActivity, snapOfIntention, snapOfVow, type Snap } from "@/lib/thread";
import { wheel } from "@/lib/store";
import { haptic, ui, useUi } from "@/lib/ui";
import { saveThreadCsv } from "@/lib/backup";
import { IconDownload, IconEdit, IconPlus, IconSearch, IconSwitch, IconThread } from "@/components/Icons";
import { Cite, KDot, KoshaPicker, Sheet, fmtDay } from "./bits";

// ── time helpers ──────────────────────────────────────────────────────────────────────────────────────────────────
/** A clock that re-renders every `ms` (the banner ticks each second, lists each half minute). */
export function useNow(ms = 1000) {
  const [tick, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    const vis = () => setNow(Date.now());
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, [ms]);
  // never older than this render: a span begun a moment ago must already show
  return Math.max(tick, Date.now());
}
const pad = (n: number) => String(n).padStart(2, "0");
export const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
/** 1 h 05 · 42 min */
export const dur = (minutes: number) => {
  const m = Math.max(0, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${pad(m % 60)}` : ""}`;
};
/** HH:MM:SS, tabular. */
export const elapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};
const shortElapsed = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${pad(m % 60)}`;
};
/** For <input type="datetime-local">: local time to the minute, and back. */
const toInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromInput = (v: string) => new Date(v).getTime();
const spanColor = (s: Pick<Span, "kosha" | "quality">) => (s.quality === "preyas" ? "var(--preyas)" : KOSHA[s.kosha].color);
const spanOpacity = (s: Pick<Span, "quality">) => (s.quality === "sustain" ? 0.42 : 0.9);

/** The thing a span is about, as a choice in the pickers: "v:<vow>" or "k:<activity>". */
const keyOf = (s: Pick<Span, "vowId" | "activityId">) => (s.vowId ? `v:${s.vowId}` : s.activityId ? `k:${s.activityId}` : "");
function snapFor(state: WheelState, key: string): Snap | null {
  if (key.startsWith("v:")) { const v = state.vows.find((x) => x.id === key.slice(2)); return v ? snapOfVow(v) : null; }
  if (key.startsWith("k:")) { const a = state.activities.find((x) => x.id === key.slice(2)); return a ? snapOfActivity(a) : null; }
  return null;
}
function ThingSelect({ state, value, onChange, label }: { state: WheelState; value: string; onChange: (k: string) => void; label: string }) {
  const vows = state.vows.filter((v) => !v.archived && (v.minutes > 0 || `v:${v.id}` === value));
  const acts = state.activities.filter((a) => !a.archived || `k:${a.id}` === value);
  return (
    <select className="wh-select" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {!value && <option value="">(as it was recorded)</option>}
      {vows.length > 0 && <optgroup label="Vows">{vows.map((v) => <option key={v.id} value={`v:${v.id}`}>{v.title}</option>)}</optgroup>}
      {KOSHAS.map((k) => {
        const xs = acts.filter((a) => a.kosha === k);
        return xs.length ? <optgroup key={k} label={KOSHA[k].en}>{xs.map((a) => <option key={a.id} value={`k:${a.id}`}>{a.title}</option>)}</optgroup> : null;
      })}
    </select>
  );
}
const QualityChip = ({ q }: { q: TimeQuality }) => (
  <span className={`chip !text-[11.5px] ${q === "shreyas" ? "chip-accent" : q === "preyas" ? "chip-preyas" : ""}`} title={TIME_QUALITY[q].desc}>{TIME_QUALITY[q].en}</span>
);

// ── now: the header pill and the banner ─────────────────────────────────────────────────────────────────────────────
/** In the header on every screen: what is being done now; tap to switch. */
export function NowPill({ state }: { state: WheelState }) {
  const now = useNow(15000);
  const a = activeSpan(state);
  if (!state.spans.length || !a)
    return <button className="now-pill" onClick={ui.openSwitcher} aria-label="Begin the thread: what are you doing now?"><IconThread size={15} /><span className="hidden sm:inline">Begin the thread</span></button>;
  return (
    <button className="now-pill" onClick={ui.openSwitcher} aria-label={`Now: ${a.title}, for ${dur((now - a.start) / 60000)}. Switch.`}>
      <KDot k={a.kosha} size={8} /><span className="min-w-0 truncate">{a.title}</span><b className="num">{shortElapsed(now - a.start)}</b>
    </button>
  );
}

/** Prāṇa, now: the one thing being done, live (ChronoLog's active banner, at the hub of the day). */
export function NowBanner({ state }: { state: WheelState }) {
  const now = useNow(1000);
  const a = activeSpan(state);
  if (!a)
    return (
      <div className="wh-card thread-now">
        <p className="wh-label m-0">Sūtra · the thread</p>
        <h3 className="m-0 mt-1 font-serif text-[22px] font-medium">What are you doing right now?</h3>
        <p className="m-0 mt-2 text-[13.5px] text-text-3">
          Name it once. From then on every minute of your day is strung on one thread: beginning the next thing ends the last at the same instant, with no gaps and no overlaps <Cite id="BU_3.7.2" />. Time on a vow keeps it, time on the good builds its sheath, the pleasant erodes it, and sleep and meals sustain <Cite id="TU_3.7" />.
        </p>
        <button className="btn btn-accent btn-lg mt-4" onClick={ui.openSwitcher}><IconThread size={17} /> {state.spans.length ? "Resume the thread" : "Begin the thread"}</button>
      </div>
    );
  const ms = now - a.start;
  const target = a.target ? a.target * 60000 : 0;
  const frac = target ? ms / target : 0;
  const vow = a.vowId ? state.vows.find((v) => v.id === a.vowId) : undefined;
  return (
    <div className="wh-card thread-now" style={{ ["--k" as string]: spanColor(a) }}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="wh-label m-0">Sūtra · now</p>
        <span className="kchip"><KDot k={a.kosha} /> {KOSHA[a.kosha].en}</span>
        <QualityChip q={a.quality} />
        <span className="ml-auto text-[12.5px] text-text-3">since {clock(a.start)}{dayOfMs(a.start) !== dayKey(new Date(now)) ? ` ${fmtDay(dayOfMs(a.start), { weekday: "short" })}` : ""}</span>
      </div>
      <h2 className="m-0 mt-2 font-serif text-[26px] font-medium leading-tight">{a.title}</h2>
      <div className="num mt-1 font-serif text-[44px] leading-none tracking-[0.02em]" aria-live="off">{elapsed(ms)}</div>
      {target > 0 && (
        <div className="mt-3">
          <div className="thread-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, frac) * 100)} aria-label="Measure">
            <i style={{ width: `${Math.min(1, frac) * 100}%`, background: frac > 1 && a.quality === "preyas" ? "var(--preyas)" : "var(--accent)" }} />
          </div>
          <p className="m-0 mt-1.5 text-[12.5px] text-text-3">
            {frac < 1 ? <>Measure {dur(a.target!)} · complete at {clock(a.start + target)}</> : <>Past its measure of {dur(a.target!)} by {dur((ms - target) / 60000)}{a.quality === "preyas" ? ": the arrow is hit only by one who is not careless" : ""}</>} <Cite id="MuU_2.2.4" />
          </p>
        </div>
      )}
      {vow && <p className="m-0 mt-2 text-[13px] text-text-2">Doing this keeps your vow “{vow.title}”{vow.minutes ? `; under ${Math.ceil(vow.minutes / 2)} min it counts as its ember` : ""} <Cite id="ChU_6.7.5" />.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn btn-accent btn-lg flex-1 sm:flex-none" onClick={ui.openSwitcher}><IconSwitch size={17} /> Switch</button>
        <button className="btn btn-lg" onClick={() => ui.editSpan(a.id)}><IconEdit size={16} /> Edit</button>
      </div>
    </div>
  );
}

// ── the switcher: two taps from anywhere ────────────────────────────────────────────────────────────────────────────
const AGO = [0, 5, 10, 15, 30, 60];
export function Switcher({ state, today }: { state: WheelState; today: string }) {
  const { switcher } = useUi();
  return switcher ? <SwitcherSheet state={state} today={today} /> : null;
}
function SwitcherSheet({ state, today }: { state: WheelState; today: string }) {
  const [q, setQ] = useState("");
  const [ago, setAgo] = useState(0);
  const [k, setK] = useState<Kosha>("manas");
  const [qual, setQual] = useState<TimeQuality>("shreyas");
  const now = useNow(15000);
  const a = activeSpan(state);
  const match = (t: string) => !q.trim() || t.toLowerCase().includes(q.trim().toLowerCase());
  // vows that take time (a yes/no vow such as "asleep by 11" is ticked, not begun)
  const vows = state.vows.filter((v) => !v.archived && v.minutes > 0 && match(v.title)).sort((x, y) => Number(Boolean(y.keystone)) - Number(Boolean(x.keystone)));
  const ints = state.intentions.filter((i) => i.day === today && !i.deedId && match(i.title));
  const acts = state.activities.filter((x) => !x.archived && match(x.title)).sort((x, y) => x.order - y.order);
  const recent = useMemo(() => {
    const seen = new Set<string>();
    const out: Snap[] = [];
    for (let i = state.spans.length - 1; i >= 0 && out.length < 6; i--) {
      const s = state.spans[i];
      const key = keyOf(s) || `t:${s.title}`;
      if (seen.has(key) || (a && (keyOf(a) || `t:${a.title}`) === key)) { seen.add(key); continue; }
      seen.add(key);
      const fresh = snapFor(state, keyOf(s));
      if (fresh || !keyOf(s)) out.push(fresh ?? { title: s.title, kosha: s.kosha, sphere: s.sphere, quality: s.quality, ...(s.rest ? { rest: true } : {}) });
    }
    return out.filter((x) => match(x.title));
  }, [state, a, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const exact = q.trim() && [...state.activities, ...state.vows].some((x) => x.title.toLowerCase() === q.trim().toLowerCase());
  const go = (snap: Snap) => {
    const err = wheel.thread.begin(snap, ago);
    if (err) { ui.toast(err, undefined, 5000); return; }
    haptic(18);
    ui.closeSwitcher();
    ui.toast(`Now: ${snap.title}${ago ? `, since ${clock(now - ago * 60000)}` : ""}`);
  };
  const isNow = (snap: Snap) => Boolean(a && !ago && (snap.vowId ? a.vowId === snap.vowId : snap.activityId ? a.activityId === snap.activityId && !a.vowId : false));
  const Item = ({ snap, sub }: { snap: Snap; sub?: string }) => (
    <button className="sw-item" aria-current={isNow(snap) ? "true" : undefined} onClick={() => go(snap)}>
      <i className="sw-bar" style={{ background: spanColor(snap), opacity: spanOpacity(snap) }} />
      <span className="min-w-0"><span className="block truncate text-[14px] text-text">{snap.title}</span>
        <span className="block truncate text-[11.5px] text-text-3">{sub ?? `${TIME_QUALITY[snap.quality].en}${snap.target ? ` · ${dur(snap.target)}` : ""}${snap.rest ? " · rest" : ""}`}</span></span>
    </button>
  );
  return (
    <Sheet open onClose={ui.closeSwitcher} title="What are you doing now?">
      <div className="space-y-4">
        <label className="relative block">
          <IconSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-3" />
          <input className="wh-input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find, or name something new…" aria-label="Find an activity" />
        </label>
        <div className="wh-field">
          <span>It began</span>
          <div className="wh-pills" role="group" aria-label="It began">
            {AGO.map((m) => <button key={m} type="button" aria-pressed={ago === m} onClick={() => setAgo(m)}>{m ? `${m} min ago` : "Now"}</button>)}
          </div>
        </div>
        {a && <p className="m-0 text-[12.5px] text-text-3">Now: <b className="text-text-2">{a.title}</b> for {dur((now - a.start) / 60000)}. Beginning something else ends it at that very instant <Cite id="BU_3.7.2" />.</p>}
        {vows.length > 0 && <Section title="Your vows" sub="time on a vow keeps it">{vows.map((v) => <Item key={v.id} snap={snapOfVow(v)} sub={`vow · ${KOSHA[v.kosha].en}${v.minutes ? ` · ${dur(v.minutes)}` : ""}${v.keystone ? " · keystone" : ""}`} />)}</Section>}
        {ints.length > 0 && <Section title="Today's saṅkalpa" sub="beginning it keeps it">{ints.map((i) => <Item key={i.id} snap={snapOfIntention(i)} sub={`saṅkalpa · ${KOSHA[i.kosha].en}`} />)}</Section>}
        {recent.length > 0 && <Section title="Recent">{recent.map((s) => <Item key={`${s.vowId ?? s.activityId ?? s.title}`} snap={s} />)}</Section>}
        {KOSHAS.map((kk) => {
          const xs = acts.filter((x) => x.kosha === kk);
          return xs.length ? <Section key={kk} title={KOSHA[kk].en} sub={KOSHA[kk].iast} dot={kk}>{xs.map((x) => <Item key={x.id} snap={snapOfActivity(x)} />)}</Section> : null;
        })}
        {q.trim() && !exact && (
          <div className="rounded-xl border border-dashed border-line-3 p-3">
            <p className="m-0 mb-2 text-[13.5px] font-semibold">Begin “{q.trim()}” as a new activity</p>
            <KoshaPicker value={k} onChange={setK} />
            <div className="wh-pills mt-2" role="group" aria-label="Quality">
              {(["shreyas", "sustain", "preyas"] as TimeQuality[]).map((x) => <button key={x} type="button" aria-pressed={qual === x} onClick={() => setQual(x)}>{TIME_QUALITY[x].en}</button>)}
            </div>
            <button className="btn btn-accent mt-3" onClick={() => go(snapOfActivity(wheel.addActivity({ title: q.trim().slice(0, 80), kosha: k, sphere: KOSHA[k].sphere, quality: qual, minutes: 0 })))}><IconPlus size={15} /> Begin it now</button>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-line pt-3">
          <button className="btn btn-sm btn-ghost" onClick={() => { ui.closeSwitcher(); ui.go("vows"); }}>Edit activities</button>
          <span className="text-[12px] text-text-4">Every minute belongs to one span.</span>
        </div>
      </div>
    </Sheet>
  );
}
function Section({ title, sub, dot, children }: { title: string; sub?: string; dot?: Kosha; children: React.ReactNode }) {
  return (
    <section>
      <p className="wh-label m-0 mb-2 flex items-center gap-2">{dot && <KDot k={dot} />}{title}{sub && <span className="font-serif text-[12px] normal-case italic tracking-normal text-text-4">{sub}</span>}</p>
      <div className="sw-grid">{children}</div>
    </section>
  );
}

// ── the thread of one day ──────────────────────────────────────────────────────────────────────────────────────────
/** A 24-hour strip of the day's spans, coloured by sheath (the pleasant in its own colour, sustaining time paler). */
export function DayStrip({ state, day, now }: { state: WheelState; day: string; now: number }) {
  const ds = dayStartMs(day);
  const de = dayStartMs(addDays(day, 1));
  const ps = dayPieces(state.spans, day, now);
  const x = (ms: number) => ((ms - ds) / (de - ds)) * 100;
  return (
    <div>
      <div className="thread-strip" role="img" aria-label={`The thread of ${fmtDay(day, { weekday: "long", day: "numeric", month: "long" })}: ${ps.map((p) => `${p.span.title} ${clock(p.from)} to ${clock(p.to)}`).join("; ") || "nothing yet"}`}>
        {ps.map((p) => <i key={`${p.span.id}${p.day}`} style={{ left: `${x(p.from)}%`, width: `${x(p.to) - x(p.from)}%`, background: spanColor(p.span), opacity: spanOpacity(p.span) }} title={`${clock(p.from)}–${clock(p.to)} ${p.span.title}`} />)}
        {now >= ds && now < de && <b style={{ left: `${x(now)}%` }} />}
      </div>
      <div className="mt-1 flex justify-between text-[10.5px] text-text-4" aria-hidden><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}

/** The day's spans, in order, each one editable (moving a boundary moves both neighbours). */
export function DayThread({ state, day, compact = false }: { state: WheelState; day: string; compact?: boolean }) {
  const now = useNow(30000);
  const [all, setAll] = useState(!compact);
  const [painting, setPainting] = useState(false);
  const ps = dayPieces(state.spans, day, now);
  const shown = all ? ps : ps.slice(-5);
  const begun = state.spans.length > 0;
  return (
    <div>
      <DayStrip state={state} day={day} now={now} />
      <div className="mt-3">
        {!ps.length && <p className="muted m-0 text-[13.5px]">{!begun ? "The thread has not begun." : dayStartMs(day) > now ? "Still ahead." : "The thread began after this day."}</p>}
        {!all && ps.length > shown.length && <button className="btn btn-sm btn-ghost mb-1" onClick={() => setAll(true)}>Show the whole day ({ps.length} spans)</button>}
        {shown.map((p) => {
          const sp = p.span;
          const open = sp.end === null;
          const mins = (p.to - p.from) / 60000;
          return (
            <button key={`${sp.id}${p.day}`} className="thread-row" data-open={open ? "1" : undefined} onClick={() => ui.editSpan(sp.id)} aria-label={`${sp.title}, ${clock(p.from)} to ${open ? "now" : clock(p.to)}, ${dur(mins)}. Edit.`}>
              <i className="thread-bar" style={{ background: spanColor(sp), opacity: spanOpacity(sp) }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-[560] text-text">{sp.title}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-text-3">
                  <span className="num">{p.fromBefore ? `${fmtDay(dayOfMs(sp.start), { weekday: "short" })} ${clock(sp.start)}` : clock(p.from)}–{open ? "now" : p.intoAfter ? `${fmtDay(dayOfMs(sp.end! - 1), { weekday: "short" })} ${clock(sp.end!)}` : clock(p.to)} · {dur(mins)}{p.fromBefore || p.intoAfter ? " today" : ""}</span>
                  <span className="inline-flex items-center gap-1"><KDot k={sp.kosha} size={7} />{KOSHA[sp.kosha].en}</span>
                  {sp.quality !== "shreyas" && <span className={sp.quality === "preyas" ? "text-preyas" : ""}>{TIME_QUALITY[sp.quality].en.toLowerCase()}</span>}
                  {sp.vowId && <span className="text-accent">vow kept</span>}
                  {sp.notes && <span className="truncate italic">“{sp.notes}”</span>}
                </span>
              </span>
              {open && <span className="chip chip-gold !text-[11px]">now</span>}
            </button>
          );
        })}
      </div>
      {begun && dayStartMs(day) <= now && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className="btn btn-sm" onClick={() => setPainting(true)}><IconPlus size={14} /> Paint in a missed block</button>
          <span className="text-[12px] text-text-4">Tap a span to move its boundaries, split it or mend it <Cite id="TU_1.11" />.</span>
        </div>
      )}
      {painting && <PaintSheet state={state} day={day} onClose={() => setPainting(false)} />}
    </div>
  );
}

// ── editing: a span, and a missed block ────────────────────────────────────────────────────────────────────────────
export function SpanSheet({ state }: { state: WheelState }) {
  const { span } = useUi();
  const sp = span ? state.spans.find((x) => x.id === span) : undefined;
  return sp ? <SpanEditor key={sp.id} sp={sp} state={state} /> : null;
}
function SpanEditor({ sp, state }: { sp: Span; state: WheelState }) {
  const now = useNow(30000);
  const i = state.spans.indexOf(sp);
  const prev = state.spans[i - 1];
  const next = state.spans[i + 1];
  const open = sp.end === null;
  const [thing, setThing] = useState(keyOf(sp));
  const [start, setStart] = useState(toInput(sp.start));
  const [end, setEnd] = useState(open ? "" : toInput(sp.end!));
  const [notes, setNotes] = useState(sp.notes ?? "");
  const [m, setM] = useState({ vidya: Boolean(sp.vidya), shraddha: Boolean(sp.shraddha), upanishad: Boolean(sp.upanishad) });
  const [splitAt, setSplitAt] = useState(toInput(sp.start + ((sp.end ?? now) - sp.start) / 2));
  const [splitThing, setSplitThing] = useState(keyOf(sp));
  const [err, setErr] = useState("");
  const close = () => ui.editSpan(null);
  const snap = snapFor(state, thing);
  const quality = snap?.quality ?? sp.quality;
  const preview = spanDeeds([{ ...sp, ...(snap ?? {}), ...m, end: sp.end ?? now }], now).reduce((a, d) => a + potency(d), 0);
  const save = () => {
    const steps: (() => string | null)[] = [];
    if (thing && thing !== keyOf(sp) && snap) steps.push(() => wheel.thread.relabel(sp.id, snap));
    if (start !== toInput(sp.start) && start) steps.push(() => wheel.thread.moveStart(sp.id, fromInput(start)));
    if (!open && end && end !== toInput(sp.end!)) steps.push(() => wheel.thread.moveEnd(sp.id, fromInput(end)));
    steps.push(() => wheel.thread.annotate(sp.id, { notes: notes.trim(), ...m }));
    for (const s of steps) {
      const e = s();
      if (e) { setErr(e); return; }
    }
    haptic();
    close();
  };
  const doSplit = () => {
    const e = wheel.thread.split(sp.id, fromInput(splitAt), splitThing && splitThing !== keyOf(sp) ? snapFor(state, splitThing) ?? undefined : undefined);
    if (e) setErr(e);
    else { haptic(); close(); }
  };
  return (
    <Sheet open onClose={close} title={open ? "Now, on the thread" : "A span of the thread"}>
      <div className="space-y-4">
        <div className="wh-field"><span>What it was</span><ThingSelect state={state} value={thing} onChange={setThing} label="What it was" />
          {!thing && <span className="!font-normal">Recorded as “{sp.title}” ({KOSHA[sp.kosha].en}, {TIME_QUALITY[sp.quality].en.toLowerCase()}).</span>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="wh-field"><span>Began{prev ? ` (moves the end of “${prev.title}”)` : ""}</span><input className="wh-input" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          {open
            ? <div className="wh-field"><span>Ends</span><p className="m-0 flex h-10 items-center text-[13.5px] text-text-2">Still going: it ends when you switch.</p></div>
            : <label className="wh-field"><span>Ended{next ? ` (moves the start of “${next.title}”)` : ""}</span><input className="wh-input" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} /></label>}
        </div>
        <p className="m-0 -mt-2 text-[12px] text-text-4">A boundary is shared: moving one end of a span moves its neighbour with it, so the thread never gains a gap or an overlap <Cite id="BU_3.7.2" />.</p>
        {quality === "shreyas" && (
          <div className="wh-field"><span>Was it done with… <Cite id="ChU_1.1.10" /></span>
            <div className="wh-mult">
              {([["vidya", "Knowledge", "I knew why"], ["shraddha", "Faith", "I believed in it"], ["upanishad", "Attention", "I was present"]] as const).map(([k, b, s]) => (
                <button key={k} type="button" aria-pressed={m[k]} onClick={() => setM({ ...m, [k]: !m[k] })}><b>{b}</b><span>{s}</span></button>
              ))}
            </div>
          </div>
        )}
        <label className="wh-field"><span>Notes</span><input className="wh-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to remember about it" /></label>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px] text-text-3">
          <span>{dur(((sp.end ?? now) - sp.start) / 60000)} · {quality === "sustain" ? "sustaining time: counted, never judged" : "as a deed in its sheath"} <Cite id={TIME_QUALITY[quality].ref} /></span>
          {quality !== "sustain" && <b className={`num font-serif text-[20px] ${preview < 0 ? "text-preyas" : "text-accent"}`}>{preview >= 0 ? "+" : ""}{preview.toFixed(2)}</b>}
        </div>
        {err && <p className="m-0 text-[13px] text-preyas" role="alert">{err}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn btn-ghost" onClick={close}>Cancel</button>
          <button className="btn btn-accent" onClick={save}>Save</button>
        </div>
        <details className="rounded-xl border border-line p-3">
          <summary className="text-[13.5px] font-semibold text-text-2">Split this span</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="wh-field"><span>At</span><input className="wh-input" type="datetime-local" value={splitAt} onChange={(e) => setSplitAt(e.target.value)} /></label>
            <div className="wh-field"><span>From then on it was</span><ThingSelect state={state} value={splitThing} onChange={setSplitThing} label="Second part" /></div>
          </div>
          <button className="btn btn-sm mt-3" onClick={doSplit}>Split here</button>
        </details>
        <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-[12px] text-text-4">{prev ? `Removing it lets “${prev.title}” grow over its time.` : "Removing the first span lets the thread begin with the next."}</span>
          <button className="btn btn-sm btn-ghost text-preyas" onClick={() => { if (!confirm("Remove this span from the thread?")) return; const e = wheel.thread.remove(sp.id); if (e) setErr(e); else close(); }}>Remove</button>
        </div>
      </div>
    </Sheet>
  );
}

function PaintSheet({ state, day, onClose }: { state: WheelState; day: string; onClose: () => void }) {
  const now = Date.now();
  const isToday = day === dayKey(new Date(now));
  const threadStart = state.spans[0]?.start ?? now;
  const from0 = Math.min(now - 2 * 60000, Math.max(threadStart, isToday ? Math.max(dayStartMs(day), now - 60 * 60000) : dayStartMs(day) + 12 * 3600000));
  const [from, setFrom] = useState(toInput(from0));
  const [to, setTo] = useState(toInput(Math.min(now - 60000, from0 + 30 * 60000)));
  const firstAct = state.activities.find((a) => !a.archived);
  const [thing, setThing] = useState(firstAct ? `k:${firstAct.id}` : "");
  const [err, setErr] = useState("");
  const save = () => {
    const snap = snapFor(state, thing);
    if (!snap) { setErr("Choose what it was."); return; }
    const e = wheel.thread.paint(snap, fromInput(from), fromInput(to));
    if (e) setErr(e);
    else { haptic(); onClose(); }
  };
  return (
    <Sheet open onClose={onClose} title="Paint in a missed block">
      <div className="space-y-4">
        <p className="m-0 text-[13.5px] text-text-3">Whatever the thread holds in this window is trimmed or split around it; nothing else moves, and no gap opens <Cite id="TU_1.11" />.</p>
        <div className="wh-field"><span>What it was</span><ThingSelect state={state} value={thing} onChange={setThing} label="What it was" /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="wh-field"><span>From</span><input className="wh-input" type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="wh-field"><span>To</span><input className="wh-input" type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        {err && <p className="m-0 text-[13px] text-preyas" role="alert">{err}</p>}
        <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-accent" onClick={save}>Paint it in</button></div>
      </div>
    </Sheet>
  );
}

// ── where the time went (MaiU 6.15) ─────────────────────────────────────────────────────────────────────────────────
type Period = "day" | "week" | "month" | "year";
function windowOf(p: Period, anchor: string): { lo: string; hi: string; label: string } {
  if (p === "day") return { lo: anchor, hi: addDays(anchor, 1), label: fmtDay(anchor, { weekday: "short", day: "numeric", month: "short" }) };
  if (p === "week") { const lo = weekStart(anchor); return { lo, hi: addDays(lo, 7), label: `Week of ${fmtDay(lo)}` }; }
  const [y, m] = anchor.split("-").map(Number);
  if (p === "month") { const lo = `${y}-${pad(m)}-01`; const hi = m === 12 ? `${y + 1}-01-01` : `${y}-${pad(m + 1)}-01`; return { lo, hi, label: fmtDay(lo, { month: "long", year: "numeric" }) }; }
  return { lo: `${y}-01-01`, hi: `${y + 1}-01-01`, label: String(y) };
}
function shift(p: Period, anchor: string, dir: number) {
  if (p === "day") return addDays(anchor, dir);
  if (p === "week") return addDays(anchor, 7 * dir);
  const [y, m] = anchor.split("-").map(Number);
  if (p === "month") { const mm = m - 1 + dir; return `${y + Math.floor(mm / 12)}-${pad(((mm % 12) + 12) % 12 + 1)}-01`; }
  return `${y + dir}-01-01`;
}

export function TimeLedger({ state, today }: { state: WheelState; today: string }) {
  const [period, setPeriod] = useState<Period>("week");
  const [anchor, setAnchor] = useState(today);
  const now = useNow(60000);
  const w = windowOf(period, anchor);
  const L = useMemo(() => ledger(state, dayStartMs(w.lo), dayStartMs(w.hi), now), [state, w.lo, w.hi, now]);
  const [more, setMore] = useState(false);
  const perDay = (m: number) => (L.days > 1 ? m / L.days : m);
  const sheathTotal = (k: Kosha) => L.sheath[k].shreyas + L.sheath[k].sustain + L.sheath[k].preyas;
  const rows = more ? L.rows : L.rows.slice(0, 10);
  if (!state.spans.length) return null;
  return (
    <>
      <div className="wh-card">
        <div className="wh-h">
          <div><p className="wh-label m-0">Kālaḥ pacati · time cooks all beings</p><h3 className="mt-1">Where the time went</h3></div>
          <Cite id="MaiU_6.15" />
        </div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="wh-pills" role="group" aria-label="Period">{(["day", "week", "month", "year"] as Period[]).map((p) => <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p[0].toUpperCase() + p.slice(1)}</button>)}</div>
          <div className="flex items-center gap-1">
            <button className="btn btn-sm btn-ghost !px-2.5" aria-label="Earlier" onClick={() => setAnchor(shift(period, anchor, -1))}>‹</button>
            <span className="min-w-[120px] text-center text-[13.5px] font-semibold">{w.label}</span>
            <button className="btn btn-sm btn-ghost !px-2.5" aria-label="Later" disabled={dayStartMs(w.hi) > now} onClick={() => setAnchor(shift(period, anchor, 1) > today ? today : shift(period, anchor, 1))}>›</button>
          </div>
        </div>
        {L.total <= 0 ? <p className="muted m-0">Nothing on the thread in this window.</p> : (
          <div className="grid items-center gap-5 md:grid-cols-[minmax(0,240px)_1fr]">
            <Donut parts={KOSHAS.map((k) => ({ k, v: sheathTotal(k) }))} center={dur(perDay(L.total))} sub={L.days > 1 ? `a day, over ${L.days} days` : "accounted"} />
            <div className="space-y-4">
              <div>
                <p className="wh-label mb-2">The good, the sustaining, the pleasant{L.days > 1 ? " · per day" : ""}</p>
                <div className="thread-quality" aria-hidden>
                  {(["shreyas", "sustain", "preyas"] as TimeQuality[]).map((q) => <i key={q} style={{ width: `${(L.quality[q] / L.total) * 100}%`, background: TIME_QUALITY[q].color, opacity: q === "sustain" ? 0.45 : 0.9 }} />)}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-[12.5px]">
                  {(["shreyas", "sustain", "preyas"] as TimeQuality[]).map((q) => <div key={q}><b className="num block font-serif text-[20px] font-normal text-text">{dur(perDay(L.quality[q]))}</b><span className="text-text-3">{TIME_QUALITY[q].en} <Cite id={TIME_QUALITY[q].ref} /></span></div>)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="wh-stat"><span className="n">Dhīra of time</span><div className="v">{L.dhira === null ? "–" : Math.round(L.dhira * 100)}<small>%</small></div><div className="d">Good hours over good and pleasant <Cite id="KaU_1.2.2" /></div></div>
                <div className="wh-stat"><span className="n">Sleep</span><div className="v">{L.sleep.mean === null ? "–" : dur(L.sleep.mean)}</div><div className="d">{L.sleep.nights ? `a night, over ${L.sleep.nights} night${L.sleep.nights > 1 ? "s" : ""}` : "Mark sleep as rest to measure it"} <Cite id="ChU_6.8.1" /></div></div>
              </div>
              <div className="wh-legend">{KOSHAS.filter((k) => sheathTotal(k) > 0).map((k) => <span key={k}><KDot k={k} /> {KOSHA[k].en} {dur(perDay(sheathTotal(k)))} · {Math.round((sheathTotal(k) / L.total) * 100)}%</span>)}</div>
            </div>
          </div>
        )}
        {L.rows.length > 0 && (
          <div className="mt-5">
            <p className="wh-label mb-2">Each activity against its measure{L.days > 1 ? " · per day" : ""} <Cite id="MuU_2.2.4" /></p>
            <div className="space-y-1.5">
              {rows.map((r) => {
                const actual = perDay(r.minutes);
                const max = Math.max(actual, r.target, 1);
                const over = r.target > 0 && actual > r.target;
                return (
                  <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_minmax(80px,38%)_auto] items-center gap-3 text-[13px]">
                    <span className="flex min-w-0 items-center gap-1.5 text-text-2"><KDot k={r.kosha} /><span className="truncate">{r.title}</span></span>
                    <span className="relative h-2.5 rounded bg-surface-3">
                      <i className="absolute inset-y-0 left-0 block rounded" style={{ width: `${(actual / max) * 100}%`, background: r.quality === "preyas" ? "var(--preyas)" : KOSHA[r.kosha].color, opacity: r.quality === "sustain" ? 0.5 : 0.9 }} />
                      {r.target > 0 && <b className="absolute -top-1 bottom-[-4px] w-[2px] rounded bg-text-2" style={{ left: `calc(${(r.target / max) * 100}% - 1px)` }} title={`Measure ${dur(r.target)}`} />}
                    </span>
                    <span className="num whitespace-nowrap text-right text-text-3"><b className={over && r.quality === "preyas" ? "text-preyas" : "text-text"}>{dur(actual)}</b>{r.target ? ` / ${dur(r.target)}` : ""}</span>
                  </div>
                );
              })}
            </div>
            {L.rows.length > 10 && <button className="btn btn-sm btn-ghost mt-2" onClick={() => setMore(!more)}>{more ? "Fewer" : `All ${L.rows.length} activities`}</button>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <span className="text-[12px] text-text-4">Every minute since the thread began belongs to exactly one span.</span>
          <button className="btn btn-sm" onClick={() => saveThreadCsv()}><IconDownload size={14} /> Export the thread (CSV)</button>
        </div>
      </div>
      {period === "day" && (
        <div className="wh-card">
          <div className="wh-h"><h3>The thread of {fmtDay(anchor, { weekday: "long", day: "numeric", month: "short" })}</h3><Cite id="TU_1.11" /></div>
          <DayThread state={state} day={anchor} />
        </div>
      )}
    </>
  );
}

function Donut({ parts, center, sub }: { parts: { k: Kosha; v: number }[]; center: string; sub: string }) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1;
  const R = 80, r = 54, C = 100;
  let a0 = 0;
  const arc = (from: number, to: number) => {
    const p = (ang: number, rad: number) => [C + rad * Math.sin(ang), C - rad * Math.cos(ang)];
    const large = to - from > Math.PI ? 1 : 0;
    const [x0, y0] = p(from, R), [x1, y1] = p(to, R), [x2, y2] = p(to, r), [x3, y3] = p(from, r);
    return `M${x0},${y0}A${R},${R} 0 ${large} 1 ${x1},${y1}L${x2},${y2}A${r},${r} 0 ${large} 0 ${x3},${y3}Z`;
  };
  return (
    <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-[240px]" role="img" aria-label={`Time by sheath: ${parts.filter((p) => p.v > 0).map((p) => `${KOSHA[p.k].en} ${Math.round((p.v / tot) * 100)}%`).join(", ")}`}>
      {parts.filter((p) => p.v > 0).map((p) => {
        const a1 = a0 + (p.v / tot) * Math.PI * 2 - (p.v === tot ? 0.0001 : 0);
        const d = arc(a0 + 0.012, Math.max(a0 + 0.013, a1 - 0.012));
        a0 = a1;
        return <path key={p.k} d={d} fill={KOSHA[p.k].color} />;
      })}
      <text x={C} y={C + 4} textAnchor="middle" fontSize={22} fontFamily="var(--f-serif)" fill="var(--text)" style={{ fontVariantNumeric: "tabular-nums" }}>{center}</text>
      <text x={C} y={C + 22} textAnchor="middle" fontSize={10} fill="var(--text-3)">{sub}</text>
    </svg>
  );
}

// ── kriyā: the catalog of activities (ChronoLog's categories and actions, as sheaths) ──────────────────────────────────
export function ActivitiesCard({ state }: { state: WheelState }) {
  const [edit, setEdit] = useState<Activity | "new" | null>(null);
  const [archived, setArchived] = useState(false);
  const acts = [...state.activities].sort((a, b) => a.order - b.order);
  const nArch = acts.filter((a) => a.archived).length;
  return (
    <div className="wh-card">
      <div className="wh-h">
        <div><p className="wh-label m-0">Kriyā · activities</p><h3 className="mt-1">The rest of your day</h3></div>
        <button className="btn btn-sm btn-accent" onClick={() => setEdit("new")}><IconPlus size={14} /> New activity</button>
      </div>
      <p className="m-0 mb-4 text-[13.5px] text-text-3">
        Everything your hours go to, besides your vows: each belongs to a sheath, is good, sustaining or pleasant, and may carry a measure in minutes. These are what the switcher offers <Cite id="BU_3.7.2" />. Archive one to retire it; its past spans keep their names.
      </p>
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {KOSHAS.map((k) => {
          const xs = acts.filter((a) => a.kosha === k && (archived || !a.archived));
          return (
            <div key={k} className="rounded-xl border border-line bg-surface-2 p-3">
              <div className="mb-2 flex items-center gap-2"><KDot k={k} size={10} /><b className="text-[14px]">{KOSHA[k].en}</b><span className="font-serif text-[13px] italic text-text-3">{KOSHA[k].iast}</span></div>
              {xs.map((a) => (
                <button key={a.id} className="menu-item !items-start" onClick={() => setEdit(a)} style={{ opacity: a.archived ? 0.5 : 1 }}>
                  <i className="mt-1.5 h-3 w-1 flex-none rounded" style={{ background: spanColor(a), opacity: spanOpacity(a) }} />
                  <span className="min-w-0"><span className="block text-text">{a.title}</span><span className="block text-[12px] text-text-3">{TIME_QUALITY[a.quality].en}{a.minutes ? ` · ${dur(a.minutes)}` : ""}{a.rest ? " · rest" : ""}{a.archived ? " · archived" : ""}</span></span>
                </button>
              ))}
              {!xs.length && <p className="m-0 text-[12.5px] text-text-4">None yet.</p>}
            </div>
          );
        })}
      </div>
      {nArch > 0 && <button className="btn btn-sm btn-ghost mt-3" onClick={() => setArchived(!archived)}>{archived ? "Hide archived" : `Show archived (${nArch})`}</button>}
      {edit && <ActivitySheet key={edit === "new" ? "new" : edit.id} act={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
function ActivitySheet({ act, onClose }: { act: Activity | null; onClose: () => void }) {
  const [d, setD] = useState<Omit<Activity, "id" | "order">>(act ?? { title: "", kosha: "vijnana", sphere: "outer", quality: "shreyas", minutes: 30 });
  const upd = (p: Partial<Activity>) => setD({ ...d, ...p });
  const save = () => {
    if (!d.title.trim()) return;
    const clean = { ...d, title: d.title.trim().slice(0, 80) };
    if (act) wheel.updateActivity(act.id, clean);
    else wheel.addActivity(clean);
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={act ? "Edit activity" : "A new activity"}>
      <div className="space-y-4">
        <label className="wh-field"><span>Activity</span><input className="wh-input" value={d.title} onChange={(e) => upd({ title: e.target.value })} placeholder="e.g. Piano practice" /></label>
        <div className="wh-field"><span>Sheath</span><KoshaPicker value={d.kosha} onChange={(k) => upd({ kosha: k, sphere: KOSHA[k].sphere })} /></div>
        <div className="wh-field"><span>Its quality</span>
          <div className="wh-pills">{(["shreyas", "sustain", "preyas"] as TimeQuality[]).map((q) => <button key={q} type="button" aria-pressed={d.quality === q} onClick={() => upd({ quality: q })}>{TIME_QUALITY[q].en}: {TIME_QUALITY[q].desc}</button>)}</div>
        </div>
        <label className="wh-field"><span>Measure: <b className="num text-text">{d.minutes ? dur(d.minutes) : "none"}</b> (progress and an alert while it runs)</span><input type="range" className="wh-range" min={0} max={600} step={5} value={d.minutes} onChange={(e) => upd({ minutes: Number(e.target.value) })} /></label>
        <label className="flex items-center gap-2 text-[13.5px] text-text-2"><input type="checkbox" className="!w-auto" checked={Boolean(d.rest)} onChange={(e) => upd({ rest: e.target.checked || undefined })} /> This is rest: count it as the night's sleep <Cite id="ChU_6.8.1" /></label>
        <div className="flex justify-between gap-2">
          {act ? <button className="btn btn-ghost" onClick={() => { wheel.updateActivity(act.id, { archived: !act.archived }); onClose(); }}>{act.archived ? "Restore" : "Archive"}</button> : <span />}
          <div className="flex gap-2"><button className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-accent" onClick={save} disabled={!d.title.trim()}>Save</button></div>
        </div>
      </div>
    </Sheet>
  );
}
