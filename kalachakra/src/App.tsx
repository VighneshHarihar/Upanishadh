// Kālacakra: the app shell. A phone-first layout with a bottom tab bar (a side rail on wide screens) around
// the three tenses of ChU 7.13–7.15: smṛti (past), prāṇa (now, the hub) and āśā (future), with the wheel at the centre.
import { useEffect, useMemo, useState } from "react";
import { useWheel, wheel } from "@/lib/store";
import { dayKey, indices, moon, trace } from "@/lib/engine";
import { ui, useUi, type Tab } from "@/lib/ui";
import { useInstall, promptInstall } from "@/lib/pwa";
import { NowView } from "@/components/NowView";
import { PastView } from "@/components/PastView";
import { FutureView } from "@/components/FutureView";
import { VowsView } from "@/components/VowsView";
import { FlowsView } from "@/components/FlowsView";
import { CoachView } from "@/components/CoachView";
import { WheelScreen } from "@/components/WheelScreen";
import { SettingsView } from "@/components/SettingsView";
import { Welcome } from "@/components/Welcome";
import { VerseSheet } from "@/components/VerseSheet";
import { NowPill, SpanSheet, Switcher } from "@/components/ThreadView";
import { Sheet } from "@/components/bits";
import { ALL_FLOWS } from "@/lib/canon";
import { IconChat, IconDownload, IconFuture, IconMoon, IconMore, IconReplay, IconSettings, IconSun, IconToday, IconVow, IconBook, WheelMark } from "@/components/Icons";

const NAV: { id: Tab; label: string; sub: string; icon: (p: { size?: number }) => React.ReactElement }[] = [
  { id: "now", label: "Today", sub: "prāṇa", icon: IconToday },
  { id: "past", label: "Past", sub: "smṛti", icon: IconReplay },
  { id: "wheel", label: "Wheel", sub: "kālacakra", icon: WheelMark },
  { id: "future", label: "Future", sub: "āśā", icon: IconFuture },
  { id: "sarathi", label: "Sārathi", sub: "AI", icon: IconChat },
];
const TITLES: Record<Tab, string> = { now: "Today", past: "Past", wheel: "The Wheel", future: "Future", sarathi: "Sārathi", vows: "Vows & activities", flows: `The ${ALL_FLOWS.length} flows`, settings: "Settings" };
const TABS = new Set<Tab>(["now", "past", "wheel", "future", "sarathi", "vows", "flows", "settings"]);

export function App() {
  const state = useWheel();
  const { tab, toast } = useUi();
  const [today, setToday] = useState(() => dayKey());
  const [more, setMore] = useState(false);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "dark");
  const install = useInstall();

  useEffect(() => {
    const fromHash = () => {
      const join = location.hash.match(/^#join=([0-9A-Za-z-]+)/);
      if (join) {
        ui.startJoin(join[1]);
        history.replaceState(null, "", "#settings"); // the code does not linger in the address bar
        return;
      }
      if (location.hash === "#switch") {
        // the home-screen shortcut: straight to "what are you doing now?"
        ui.go("now");
        ui.openSwitcher();
        return;
      }
      const h = location.hash.slice(1) as Tab;
      if (TABS.has(h) && h !== ui.get().tab) ui.go(h);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    // a new day can start while the app sits open on a phone
    const tick = () => setToday(dayKey());
    const id = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.removeEventListener("hashchange", fromHash); clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f3f2ee" : "#0a0c0b");
    try { localStorage.setItem("kalachakra:theme", theme); } catch { /* private mode */ }
  }, [theme]);

  const tr = useMemo(() => trace(state, today), [state, today]);
  const ix = useMemo(() => indices(state, today, tr), [state, today, tr]);
  const mn = moon(new Date());
  const fresh = !state.vows.length && !state.deeds.length && !state.profile.onboarded;

  return (
    <div className="app">
      <header className="app-header">
        <button className="flex min-w-0 items-center gap-2.5" onClick={() => ui.go("now")} aria-label="Kālacakra, today">
          <WheelMark size={28} />
          <span className="min-w-0 text-left leading-tight">
            <span className="block truncate text-[16px] font-semibold tracking-tight">{fresh ? "Kālacakra" : TITLES[tab]}</span>
            <span className="block truncate text-[11.5px] text-text-3">
              {new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })} · tithi {((mn.tithi - 1) % 15) + 1}, {mn.paksha === "shukla" ? "bright" : "dark"} fortnight
            </span>
          </span>
        </button>
        <div className="flex-1" />
        {!fresh && <NowPill state={state} />}
        {install === "prompt" && <button className="btn btn-sm btn-accent hidden sm:inline-flex" onClick={promptInstall}><IconDownload size={14} /> Install</button>}
        <button className="btn btn-ghost btn-icon" onClick={() => setMore(true)} aria-label="More"><IconMore size={20} /></button>
      </header>

      <nav className="app-nav" aria-label="Main">
        <div className="app-rail-brand"><WheelMark size={30} /></div>
        {NAV.map((n) => (
          <button key={n.id} className={`app-nav-item ${n.id === "wheel" ? "is-wheel" : ""}`} aria-current={tab === n.id ? "page" : undefined} onClick={() => ui.go(n.id)}>
            <span className="ico"><n.icon size={n.id === "wheel" ? 30 : 21} /></span>
            <span className="lbl">{n.label}</span>
          </button>
        ))}
      </nav>

      <main className="app-main">
        {fresh && tab !== "vows" && tab !== "flows" && tab !== "settings" ? (
          <Welcome />
        ) : (
          <div key={tab} className="app-screen">
            {tab === "now" && <NowView state={state} today={today} ix={ix} tr={tr} onGo={(t) => ui.go(t)} />}
            {tab === "past" && <PastView state={state} today={today} tr={tr} />}
            {tab === "wheel" && <WheelScreen state={state} today={today} tr={tr} />}
            {tab === "future" && <FutureView state={state} today={today} tr={tr} />}
            {tab === "sarathi" && <CoachView state={state} today={today} tr={tr} />}
            {tab === "vows" && <VowsView state={state} />}
            {tab === "flows" && <FlowsView />}
            {tab === "settings" && <SettingsView />}
          </div>
        )}
      </main>

      <Sheet open={more} onClose={() => setMore(false)} title="Kālacakra">
        <div className="grid gap-1">
          {([
            ["vows", "Vows & activities", "The practices that turn your wheel, and the rest of your day", IconVow],
            ["flows", `The ${ALL_FLOWS.length} flows`, "Each teaching, its verses and its formula", IconBook],
            ["settings", "Settings", "AI model and key, your profile, your data", IconSettings],
          ] as const).map(([t, l, d, I]) => (
            <button key={t} className="menu-item !py-3" onClick={() => { setMore(false); ui.go(t); }}>
              <I size={19} /><span><span className="block text-[15px] text-text">{l}</span><span className="block text-[12.5px] text-text-3">{d}</span></span>
            </button>
          ))}
          <button className="menu-item !py-3" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <IconSun size={19} /> : <IconMoon size={19} />}<span className="text-[15px] text-text">{theme === "dark" ? "Light theme" : "Dark theme"}</span>
          </button>
          {install === "prompt" && <button className="menu-item !py-3" onClick={() => { setMore(false); promptInstall(); }}><IconDownload size={19} /><span className="text-[15px] text-text">Install the app</span></button>}
          {install === "ios" && <p className="m-0 mt-2 rounded-xl bg-surface-2 p-3 text-[13px] text-text-2">To install on iPhone or iPad: tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.</p>}
        </div>
      </Sheet>

      <Switcher state={state} today={today} />
      <SpanSheet state={state} />
      <VerseSheet />
      {toast && (
        <div className="app-toast" role="status">
          <span>{toast.text}</span>
          {toast.action && <button className="btn btn-sm btn-accent" onClick={() => { toast.action!.run(); ui.dismissToast(); }}>{toast.action.label}</button>}
          <button className="opacity-60" aria-label="Dismiss" onClick={ui.dismissToast}>×</button>
        </div>
      )}
    </div>
  );
}
