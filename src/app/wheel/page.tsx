import type { Metadata } from "next";
import { Ready } from "@/components/ui/Ready";
import { WheelApp } from "@/components/wheel/WheelApp";
import { getCorpus, getIndex } from "@/lib/server/data";
import { ALL_REFS, refLabel } from "@/lib/wheel/canon";
import type { VerseMap } from "@/lib/wheel/coach";

export const metadata: Metadata = {
  title: "The Wheel of Becoming",
  description: "A practical potential tracker built on the Upanishads: aims, vows and deeds across the five sheaths, a time wheel of past, present and future, Monte Carlo branches of where each path leads, and an AI charioteer grounded in the texts.",
};

/** The real translations of every passage the Wheel rests on, loaded from the corpus at build time. */
function loadVerses(): VerseMap {
  const where = new Map(getIndex().verseIds.map(([id, up, ref]) => [id, { up, ref }]));
  const out: VerseMap = {};
  for (const id of ALL_REFS) {
    const w = where.get(id);
    if (!w) continue;
    const v = getCorpus(w.up).find((x) => x.ref === w.ref);
    if (!v?.tr?.text) continue;
    out[id] = { label: refLabel(id), text: v.tr.text, href: `/u/${w.up}/${w.ref}`, iast: v.iast[0] };
  }
  return out;
}

export default function WheelPage() {
  return (
    <>
      <Ready />
      <WheelApp verses={loadVerses()} />
    </>
  );
}
