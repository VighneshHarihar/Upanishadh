// Settings → Sync across devices: start, join with a code, see the status, stop.
import { useEffect, useState } from "react";
import { disableSync, enableSync, joinSync, syncNow, useSync } from "@/lib/sync";
import { formatCode, normalizeCode } from "@/lib/sync-crypto";
import { ui, useUi } from "@/lib/ui";
import { isIos } from "@/lib/pwa";
import { IconCloud, IconCopy } from "./Icons";

const ago = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  return s < 45 ? "just now" : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : new Date(iso).toLocaleDateString();
};
const joinLink = (code: string) => `${location.origin}${import.meta.env.BASE_URL}#join=${formatCode(code)}`;

function QR({ text }: { text: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    import("qrcode").then((q) => q.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } })).then((s) => live && setSvg(s));
    return () => { live = false; };
  }, [text]);
  // the SVG is generated locally from our own link; it holds no outside markup
  return <div className="mx-auto w-[200px] rounded-xl bg-white p-2" aria-label="QR code to join sync" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function SyncPanel() {
  const s = useSync();
  const { joinCode } = useUi();
  const [mode, setMode] = useState<"idle" | "start" | "join">(joinCode ? "join" : "idle");
  const [code, setCode] = useState(joinCode ?? "");
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showCode, setShowCode] = useState(false);
  useEffect(() => { if (joinCode) { setMode("join"); setCode(joinCode); } }, [joinCode]);

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setErr("");
    try { await f(); setP1(""); setP2(""); setMode("idle"); ui.clearJoin(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const start = () => run(async () => {
    if (p1.length < 8) throw new Error("Use a passphrase of at least 8 characters; a few words is best.");
    if (p1 !== p2) throw new Error("The two passphrases differ.");
    await enableSync(p1);
    setShowCode(true);
  });
  const join = () => run(async () => {
    if (!normalizeCode(code)) throw new Error("That code is not complete: it has 26 letters and digits.");
    if (!p1) throw new Error("Enter the passphrase you chose on the other device.");
    await joinSync(code, p1);
    ui.toast("Joined. This device now syncs with your other devices.");
  });

  return (
    <section className="wh-card">
      <div className="wh-h">
        <div><p className="wh-label m-0">Sync across devices</p><h3 className="mt-1">Phone and laptop, one wheel</h3></div>
        <span className={`chip ${s.enabled ? "chip-accent" : ""}`}><IconCloud size={13} /> {s.enabled ? (s.busy ? "syncing…" : "on") : "off"}</span>
      </div>

      {s.enabled ? (
        <div>
          <p className="m-0 text-[13.5px] text-text-2">
            Synced <b>{ago(s.lastSync)}</b>{s.lastDevice ? <> · last saved by {s.lastDevice}</> : null}. Changes sync on their own within seconds, when you open the app, and every few minutes.
          </p>
          {s.error && <p className="m-0 mt-2 text-[13px] text-preyas">{s.error}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-sm btn-accent" onClick={() => syncNow()} disabled={s.busy}>{s.busy ? "Syncing…" : "Sync now"}</button>
            <button className="btn btn-sm" onClick={() => setShowCode(!showCode)}>{showCode ? "Hide code" : "Add another device"}</button>
          </div>
          {showCode && s.code && (
            <div className="mt-4 rounded-xl border border-line bg-surface-2 p-4 text-center">
              <p className="m-0 mb-3 text-[13.5px] text-text-2">On the other device, open Kālacakra → Settings → <b>Join with a code</b>, enter this code and the same passphrase. Or scan the QR code with its camera.</p>
              <QR text={joinLink(s.code)} />
              <p className="num m-0 mt-3 select-all font-mono text-[17px] tracking-wider">{formatCode(s.code)}</p>
              <button className="btn btn-sm btn-ghost mt-1" onClick={() => { navigator.clipboard?.writeText(formatCode(s.code!)); ui.toast("Code copied."); }}><IconCopy size={14} /> Copy code</button>
              {isIos() && <p className="m-0 mt-2 text-[12px] text-text-4">On iPhone, type the code inside the installed app: a scanned link opens Safari, which keeps separate data.</p>}
              <p className="m-0 mt-2 text-[12px] text-text-4">Keep the code and your passphrase somewhere safe. Without both, nobody can open your data, not even us.</p>
            </div>
          )}
          <details className="mt-4">
            <summary className="text-[13px] text-text-3 underline">Stop syncing</summary>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="btn btn-sm" onClick={() => { if (confirm("Stop syncing on this device? Your data stays here; other devices keep syncing.")) void disableSync(false); }}>Stop on this device</button>
              <button className="btn btn-sm btn-ghost text-preyas" onClick={() => { if (confirm("Stop syncing everywhere and delete the encrypted copy from the server? Each device keeps its own data.")) disableSync(true).catch((e) => ui.toast((e as Error).message)); }}>Stop everywhere and delete server copy</button>
            </div>
          </details>
        </div>
      ) : mode === "idle" ? (
        <div>
          <p className="m-0 mb-3 text-[13.5px] text-text-3">
            Keep the same wheel on your phone and laptop. No account: one device makes a <b>sync code</b>, you choose a <b>passphrase</b>, and everything is encrypted on the device before it leaves. The server only stores scrambled data it cannot read. Edits from every device are merged, never overwritten.
          </p>
          {s.error && <p className="m-0 mb-3 text-[13px] text-preyas">{s.error}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-sm btn-accent" onClick={() => setMode("start")}>Start syncing</button>
            <button className="btn btn-sm" onClick={() => setMode("join")}>Join with a code</button>
          </div>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void (mode === "start" ? start() : join()); }}>
          <p className="m-0 text-[13.5px] text-text-3">{mode === "start" ? "Choose a passphrase. You will type it once on each device you add. It is never stored or sent anywhere; if you forget it, the synced copy cannot be opened (your devices keep their data)." : "Enter the code shown on your other device (Settings → Sync → Add another device), and the passphrase you chose there. Your data on this device will be merged in, not lost."}</p>
          {mode === "join" && <label className="wh-field"><span>Sync code</span><input className="wh-input font-mono uppercase tracking-wider" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX" autoCapitalize="characters" autoCorrect="off" spellCheck={false} /></label>}
          <label className="wh-field"><span>Passphrase</span><input className="wh-input" type="password" autoComplete={mode === "start" ? "new-password" : "current-password"} value={p1} onChange={(e) => setP1(e.target.value)} placeholder="e.g. four words you will remember" /></label>
          {mode === "start" && <label className="wh-field"><span>Passphrase again</span><input className="wh-input" type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} /></label>}
          {err && <p className="m-0 text-[13px] text-preyas">{err}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-sm btn-accent" type="submit" disabled={busy}>{busy ? (mode === "start" ? "Encrypting…" : "Joining…") : mode === "start" ? "Start syncing" : "Join"}</button>
            <button className="btn btn-sm btn-ghost" type="button" onClick={() => { setMode("idle"); setErr(""); ui.clearJoin(); }}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}
