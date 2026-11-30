// Copies every passage the Wheel cites (src/lib/canon.ts → ALL_REFS) out of the UpaSārathi corpus
// (../data/corpus) into src/data/verses.json, so the app ships them and works offline.
// Run after changing the canon: npm run verses
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ALL_REFS } from "../src/lib/canon.ts";

const here = dirname(fileURLToPath(import.meta.url));
const corpus = join(here, "..", "..", "data", "corpus");
const byAbbrev = new Map();
for (const up of readdirSync(corpus)) {
  const meta = JSON.parse(readFileSync(join(corpus, up, "meta.json"), "utf8"));
  byAbbrev.set(meta.abbrev, { up, meta, verses: JSON.parse(readFileSync(join(corpus, up, "verses.json"), "utf8")) });
}
const out = {};
const missing = [];
for (const id of ALL_REFS) {
  const [ab, ref] = id.split("_");
  const t = byAbbrev.get(ab);
  const v = t?.verses.find((x) => x.ref === ref);
  if (!v?.tr?.text) { missing.push(id); continue; }
  out[id] = { label: `${ab} ${ref}`, up: t.up, text: t.meta.iast, en: t.meta.en, ref, sa: v.sa, iast: v.iast, tr: v.tr.text, by: v.tr.by ?? null, source: v.tr.source ?? null };
}
if (missing.length) { console.error("Missing:", missing.join(", ")); process.exit(1); }
mkdirSync(join(here, "..", "src", "data"), { recursive: true });
writeFileSync(join(here, "..", "src", "data", "verses.json"), JSON.stringify(out, null, 0));
console.log(`Wrote ${Object.keys(out).length} passages.`);
