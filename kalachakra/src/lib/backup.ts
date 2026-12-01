// Saving the backup file: the share sheet on phones (Files, Drive, WhatsApp, email…), a download elsewhere.
import { dayKey } from "./engine";
import { wheel } from "./store";
import { ui } from "./ui";

export async function saveBackup() {
  const { bytes, ext } = await wheel.exportFile();
  const name = `kalachakra-${dayKey()}.${ext}`;
  const type = ext === "sqlite" ? "application/vnd.sqlite3" : "application/json";
  await saveFile(bytes, name, type, "Kālacakra backup");
}

/** The thread as a spreadsheet: one row per span (ChronoLog's CSV export, continued). */
export async function saveThreadCsv() {
  const { threadCsv } = await import("./thread");
  const csv = threadCsv(wheel.get().spans, Date.now());
  await saveFile(new TextEncoder().encode(csv), `kalachakra-thread-${dayKey()}.csv`, "text/csv", "Kālacakra thread");
}

/** Share a file on phones (Files, Drive, WhatsApp, email…), download it elsewhere. */
export async function saveFile(bytes: Uint8Array, name: string, type: string, title: string) {
  const file = new File([bytes as BlobPart], name, { type });
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      /* share failed: fall back to a download */
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  ui.toast(`Saved ${name}`);
}

/** Open a file picker and restore the chosen backup. */
export function pickBackup(onDone?: () => void) {
  const input = document.createElement("input");
  input.type = "file";
  // application/octet-stream lets phones pick .sqlite files that have no registered type
  input.accept = ".sqlite,.sqlite3,.db,.json,application/vnd.sqlite3,application/x-sqlite3,application/octet-stream,application/json";
  input.onchange = async () => {
    const f = input.files?.[0];
    if (!f) return;
    try {
      await wheel.importFile(f);
      ui.toast("Backup restored. Everything is back.");
      onDone?.();
    } catch (e) {
      ui.toast((e as Error).message, undefined, 6000);
    }
  };
  input.click();
}
