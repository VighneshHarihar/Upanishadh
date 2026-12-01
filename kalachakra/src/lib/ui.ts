// App-wide UI state: the open verse, the open sheet, and toasts.
import { useSyncExternalStore } from "react";

export type Tab = "now" | "past" | "wheel" | "future" | "sarathi" | "vows" | "flows" | "settings";
interface Ui {
  tab: Tab;
  verse: string | null;
  toast: { id: number; text: string; action?: { label: string; run: () => void } } | null;
  /** A sync code arriving in a link (#join=…), waiting for the passphrase. */
  joinCode: string | null;
  /** The switcher: what are you doing now? (open from anywhere, two taps to switch) */
  switcher: boolean;
  /** A span of the thread open for editing. */
  span: string | null;
}
let state: Ui = { tab: "now", verse: null, toast: null, joinCode: null, switcher: false, span: null };
const listeners = new Set<() => void>();
const set = (p: Partial<Ui>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};
export const useUi = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
    () => state,
  );
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export const ui = {
  get: () => state,
  go(tab: Tab) {
    set({ tab });
    try {
      history.replaceState(null, "", `#${tab}`);
    } catch {
      /* sandboxed */
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  },
  openVerse: (id: string) => set({ verse: id }),
  startJoin: (code: string) => set({ joinCode: code, tab: "settings" }),
  clearJoin: () => set({ joinCode: null }),
  closeVerse: () => set({ verse: null }),
  openSwitcher: () => set({ switcher: true }),
  closeSwitcher: () => set({ switcher: false }),
  editSpan: (id: string | null) => set({ span: id }),
  toast(text: string, action?: { label: string; run: () => void }, ms = 3500) {
    clearTimeout(toastTimer);
    set({ toast: { id: Date.now(), text, action } });
    if (!action) toastTimer = setTimeout(() => set({ toast: null }), ms);
  },
  dismissToast: () => set({ toast: null }),
};
/** A short tap of the motor on phones that support it. */
export const haptic = (ms = 12) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* unsupported */
  }
};
