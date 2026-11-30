// Installability, updates and durable storage for the PWA.
import { useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";
import { ui } from "./ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const isStandalone = () => matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function initPwa() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    emit();
    ui.toast("Installed. Kālacakra now opens from your home screen.");
  });
  if ("serviceWorker" in navigator && import.meta.env.PROD) {
    const update = registerSW({
      onNeedRefresh() {
        ui.toast("A new version is ready.", { label: "Reload", run: () => update(true) });
      },
      onOfflineReady() {
        ui.toast("Ready to work offline.");
      },
    });
  }
  // Ask the browser not to evict this app's data under storage pressure.
  navigator.storage?.persist?.().catch(() => {});
}

export type InstallState = "installed" | "prompt" | "ios" | "unavailable";
const installState = (): InstallState => (isStandalone() ? "installed" : deferred ? "prompt" : isIos() ? "ios" : "unavailable");
export const useInstall = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    installState,
    installState,
  );
export async function promptInstall() {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice;
  deferred = null;
  emit();
}
