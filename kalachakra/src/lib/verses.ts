// Every passage the Wheel cites, bundled from the UpaSārathi corpus by scripts/build-verses.mjs (works offline).
import data from "@/data/verses.json";

export interface Verse {
  label: string;
  up: string;
  text: string;
  en: string;
  ref: string;
  sa: string[];
  iast: string[];
  tr: string;
  by: string | null;
  source: string | null;
}
export const VERSES = data as Record<string, Verse>;
/** The same passage in the full UpaSārathi reader (Śaṅkara's commentary, chant, word by word). */
export const readerUrl = (v: Verse) => `https://upasarathi.vercel.app/u/${v.up}/${v.ref}`;
