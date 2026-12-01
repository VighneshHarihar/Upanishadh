// The measure's alert (MuU 2.2.4): when what you are doing reaches its measure in minutes, say so once.
// A web app cannot wake itself once the phone has closed it, so this fires while Kālacakra is open or in the
// background: as a system notification when it is hidden (if allowed), otherwise as a toast and a buzz.
import { activeSpan } from "./engine";
import { useSyncExternalStore } from "react";
import { onLocalChange, wheel } from "./store";
import { haptic, ui } from "./ui";

const KEY = "kalachakra:alerts";
let enabled = (() => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
})();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let armedFor = "";

export const useAlerts = () => useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), () => enabled, () => enabled);
export const notificationsAllowed = () => typeof Notification !== "undefined" && Notification.permission === "granted";

export async function setAlerts(on: boolean) {
  enabled = on;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  if (on && typeof Notification !== "undefined" && Notification.permission === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      /* unsupported */
    }
  }
  listeners.forEach((l) => l());
  arm();
}

async function fire(title: string, minutes: number) {
  const body = `${minutes} minutes: “${title}” has reached its measure.`;
  if (document.visibilityState === "hidden" && notificationsAllowed()) {
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) {
        await reg.showNotification("Kālacakra", { body, tag: "kalachakra-measure", icon: "icons/icon-192.png", badge: "icons/icon-192.png" });
        return;
      }
      new Notification("Kālacakra", { body, tag: "kalachakra-measure" });
      return;
    } catch {
      /* fall through to the toast */
    }
  }
  haptic(60);
  ui.toast(body, { label: "Switch", run: ui.openSwitcher });
}

/** Schedule the one pending alert for the open span (re-armed after every change on this device). */
function arm() {
  clearTimeout(timer);
  const a = activeSpan(wheel.get());
  if (!enabled || !a?.target) return;
  const at = a.start + a.target * 60000;
  const key = `${a.id}:${at}`;
  const wait = at - Date.now();
  if (wait <= 0) return; // already past the measure when the app opened: no stale alert
  armedFor = key;
  // setTimeout caps at ~24.8 days; measures are far shorter, but stay safe
  timer = setTimeout(() => {
    if (armedFor === key) void fire(a.title, a.target!);
  }, Math.min(wait, 2 ** 31 - 1));
}

export function initAlerts() {
  arm();
  onLocalChange(arm);
  // applying a sync does not count as a local change; re-arm when the app comes back to the front as well
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && arm());
}
