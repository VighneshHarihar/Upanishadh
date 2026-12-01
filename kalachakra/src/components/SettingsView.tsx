// Settings: the AI model and key, the life profile, installation, and your data.
import { useEffect, useState } from "react";
import { PROVIDERS, PROVIDER_ORDER, baseFor, isConnected, saveAi, useAi, type ProviderId } from "@/lib/settings";
import { useWheel, wheel } from "@/lib/store";
import { saveBackup, saveThreadCsv, pickBackup } from "@/lib/backup";
import { notificationsAllowed, setAlerts, useAlerts } from "@/lib/alerts";
import { lastSavedAt, onSaved, storageMode } from "@/lib/persist";
import { promptInstall, useInstall } from "@/lib/pwa";
import { ui } from "@/lib/ui";
import { IconBell, IconDownload, IconEye, IconEyeOff, IconExternal, IconTrash } from "./Icons";
import { Cite } from "./bits";
import { SyncPanel } from "./SyncPanel";

export function SettingsView() {
  const ai = useAi();
  const state = useWheel();
  const install = useInstall();
  const alerts = useAlerts();
  const p = PROVIDERS[ai.provider];
  const [show, setShow] = useState(false);
  const [models, setModels] = useState<string[] | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [by, setBy] = useState(state.profile.birthYear ? String(state.profile.birthYear) : "");
  const mode = storageMode();
  const [saved, setSaved] = useState(lastSavedAt());
  useEffect(() => onSaved(setSaved) as () => void, []);
  const choose = (id: ProviderId) => { saveAi({ provider: id, model: PROVIDERS[id].defaultModel }); setModels(null); setStatus(null); };
  const test = async () => {
    setBusy(true); setStatus(null);
    try {
      const { complete } = await import("@/lib/ai");
      const t = await complete({ system: "Reply with exactly: Arise, awake.", user: "Test", maxTokens: 400 });
      setStatus({ ok: true, text: `Connected. The model said: “${t.trim().slice(0, 80)}”` });
    } catch (e) { setStatus({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };
  const load = async () => {
    setBusy(true); setStatus(null);
    try { const { listModels } = await import("@/lib/ai"); const m = await listModels(); setModels(m); setStatus({ ok: true, text: `${m.length} models available to this key.` }); }
    catch (e) { setStatus({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  };
  const modelOptions = [...new Set([...(models ?? []), ...p.models.map((m) => m.id), ai.model].filter(Boolean))];

  return (
    <div>
      <section className="wh-card">
        <div className="wh-h"><div><p className="wh-label m-0">Sārathi</p><h3 className="mt-1">Connect an AI model</h3></div><span className={`chip ${isConnected(ai) ? "chip-accent" : ""}`}>{isConnected(ai) ? "connected" : "not connected"}</span></div>
        <p className="m-0 mb-4 text-[13.5px] text-text-3">Bring your own key. It is stored only on this device and sent directly to the provider you pick, with each request; this app has no server. Everything else in Kālacakra works without a key.</p>
        <div className="wh-field mb-4"><span>Provider</span>
          <div className="wh-pills">{PROVIDER_ORDER.map((id) => <button key={id} aria-pressed={ai.provider === id} onClick={() => choose(id)}>{PROVIDERS[id].name}</button>)}</div>
          <span className="!font-normal">{p.note}</span>
        </div>
        {(p.needsKey || ai.provider === "compatible") && (
          <label className="wh-field mb-4"><span>API key {p.keyUrl && <a className="text-accent" href={p.keyUrl} target="_blank" rel="noreferrer">get one <IconExternal size={11} className="inline" /></a>}</span>
            <span className="flex gap-2">
              <input className="wh-input flex-1" type={show ? "text" : "password"} autoComplete="off" spellCheck={false} value={ai.keys[ai.provider] ?? ""} placeholder={p.needsKey ? "Paste your key" : "Optional"} onChange={(e) => saveAi({ keys: { ...ai.keys, [ai.provider]: e.target.value.trim() } })} />
              <button className="btn btn-icon" type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide key" : "Show key"}>{show ? <IconEyeOff size={16} /> : <IconEye size={16} />}</button>
            </span>
          </label>
        )}
        {(ai.provider === "ollama" || ai.provider === "compatible") && (
          <label className="wh-field mb-4"><span>Base URL</span><input className="wh-input" value={ai.baseUrls[ai.provider] ?? ""} placeholder={p.base || "https://…/v1"} onChange={(e) => saveAi({ baseUrls: { ...ai.baseUrls, [ai.provider]: e.target.value } })} /><span className="!font-normal">Requests go to {baseFor(ai) || "…"}/chat/completions</span></label>
        )}
        <label className="wh-field mb-3"><span>Model</span>
          <select className="wh-select" value={ai.model} onChange={(e) => saveAi({ model: e.target.value })}>
            {modelOptions.map((m) => <option key={m} value={m}>{p.models.find((x) => x.id === m)?.label ?? m}</option>)}
          </select>
          <input className="wh-input" value={ai.model} onChange={(e) => saveAi({ model: e.target.value.trim() })} placeholder="or type any model id" aria-label="Model id" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-sm" onClick={load} disabled={busy}>Load models</button>
          <button className="btn btn-sm btn-accent" onClick={test} disabled={busy || !isConnected(ai)}>{busy ? "Testing…" : "Test connection"}</button>
          {ai.keys[ai.provider] && <button className="btn btn-sm btn-ghost" onClick={() => saveAi({ keys: { ...ai.keys, [ai.provider]: "" } })}>Forget key</button>}
        </div>
        {status && <p className={`mb-0 mt-3 text-[13px] ${status.ok ? "text-accent" : "text-preyas"}`}>{status.text}</p>}
      </section>

      <section className="wh-card">
        <div className="wh-h"><h3>Your life span</h3><Cite id="ChU_3.16.1" /></div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="wh-field w-[140px]"><span>Birth year</span><input className="wh-input" inputMode="numeric" value={by} onChange={(e) => setBy(e.target.value.replace(/\D/g, "").slice(0, 4))} onBlur={() => { const y = Number(by); wheel.setProfile({ birthYear: y > 1900 && y <= new Date().getFullYear() ? y : undefined }); }} /></label>
          <div className="wh-field"><span>Span</span><div className="wh-pills">{([100, 116] as const).map((n) => <button key={n} aria-pressed={state.profile.lifespan === n} onClick={() => wheel.setProfile({ lifespan: n })}>{n} years</button>)}</div></div>
        </div>
        <p className="mb-0 mt-2 text-[12.5px] text-text-4">100 years from the Īśā (IU 2); 116 from the Chāndogya's three pressings (ChU 3.16).</p>
      </section>

      <section className="wh-card">
        <div className="wh-h"><div><p className="wh-label m-0">Sūtra · the thread</p><h3 className="mt-1">The measure's alert</h3></div><Cite id="MuU_2.2.4" /></div>
        <p className="m-0 mb-3 text-[13.5px] text-text-3">When what you are doing reaches its measure in minutes, Kālacakra says so once: as a notification while it is in the background, or a gentle buzz while it is open. A web app cannot wake itself after the phone closes it, so keep it open or in the background to hear it.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={`btn btn-sm ${alerts ? "btn-accent" : ""}`} aria-pressed={alerts} onClick={() => setAlerts(!alerts)}><IconBell size={14} /> {alerts ? "Alerts on" : "Alerts off"}</button>
          {alerts && typeof Notification !== "undefined" && !notificationsAllowed() && <span className="text-[12.5px] text-text-3">{Notification.permission === "denied" ? "Notifications are blocked for this site; alerts show inside the app." : "Allow notifications when asked, to hear it in the background."}</span>}
        </div>
      </section>

      <section className="wh-card">
        <div className="wh-h"><h3>The app</h3></div>
        {install === "installed" && <p className="m-0 text-[13.5px] text-text-2">Installed: you are using Kālacakra as an app. It works offline.</p>}
        {install === "prompt" && <button className="btn btn-accent" onClick={promptInstall}><IconDownload size={15} /> Install Kālacakra</button>}
        {install === "ios" && <p className="m-0 text-[13.5px] text-text-2">To install on iPhone or iPad: open this page in Safari, tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>}
        {install === "unavailable" && <p className="m-0 text-[13.5px] text-text-2">Open this page in Chrome, Edge or Safari on your phone to install it to the home screen. It works offline once loaded.</p>}
      </section>

      <SyncPanel />

      <section className="wh-card">
        <div className="wh-h"><h3>Your data</h3><span className={`chip ${mode === "sqlite" ? "chip-accent" : ""}`}>{mode === "sqlite" ? "SQLite database" : "browser storage"}</span></div>
        <p className="m-0 mb-3 text-[13.5px] text-text-3">
          {state.vows.length} vows · {state.deeds.length} deeds · {state.spans.length} spans on the thread · {state.activities.filter((a) => !a.archived).length} activities · {Object.keys(state.checkins).length} check-ins · {state.aims.length} aims.{" "}
          {mode === "sqlite"
            ? <>Everything lives in a SQLite database on this device{saved ? `, saved ${new Date(saved).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}` : ""}. Export it as a <b>.sqlite</b> file to keep a backup or move to a new phone; import that file and everything is back. The file opens in any SQLite tool too.</>
            : <>SQLite is not available in this browser, so the wheel is kept in browser storage and exports as JSON.</>}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-sm btn-accent" onClick={() => saveBackup()}><IconDownload size={14} /> Export {mode === "sqlite" ? "database" : "backup"}</button>
          <button className="btn btn-sm" onClick={() => saveThreadCsv()} disabled={!state.spans.length}><IconDownload size={14} /> Thread as CSV</button>
          <button className="btn btn-sm" onClick={() => { if ((!state.deeds.length && !state.spans.length) || confirm("Importing replaces everything on this device with the backup. Continue?")) pickBackup(() => ui.go("now")); }}>Import database</button>
          <button className="btn btn-sm" onClick={() => { if (confirm("Replace your wheel with the 84-day sample life? Export first if you want to keep yours.")) { wheel.loadSample(); ui.go("now"); } }}>Load sample life</button>
          <button className="btn btn-sm btn-ghost text-preyas" onClick={() => { if (confirm("Erase every vow, deed, span and check-in on this device? This cannot be undone.")) { wheel.reset(); ui.go("now"); } }}><IconTrash size={14} /> Erase all</button>
        </div>
        <p className="mb-0 mt-3 text-[12px] text-text-4">Your AI key is never put in the database file. Clearing this site's data in the browser erases the database: export now and then.</p>
      </section>

      <section className="wh-card">
        <div className="wh-h"><h3>About</h3></div>
        <p className="m-0 text-[13.5px] leading-relaxed text-text-3">
          Kālacakra turns teachings of the thirteen Principal Upanishads into a practical tracker; every mechanism cites its passage (see The flows). Version 2 strings every hour of the day on one continuous thread, so time spent and what you become are one record. Translations come from the UpaSārathi corpus. It measures actions, never your worth or the Self <Cite id="MuU_1.2.12" />. It is not medical or psychological advice.
        </p>
      </section>
    </div>
  );
}
