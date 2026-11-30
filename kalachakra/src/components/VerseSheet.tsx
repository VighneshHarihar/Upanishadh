// The passage behind any citation, read in place: Devanāgarī, IAST, translation and its translator.
import { useState } from "react";
import { ALL_FLOWS, refLabel } from "@/lib/canon";
import { VERSES, readerUrl } from "@/lib/verses";
import { ui, useUi } from "@/lib/ui";
import { IconExternal } from "./Icons";
import { Sheet } from "./bits";

export function VerseSheet() {
  const { verse } = useUi();
  const v = verse ? VERSES[verse] : null;
  const [showIast, setShowIast] = useState(true);
  const flows = verse ? ALL_FLOWS.filter((f) => f.refs.includes(verse)) : [];
  return (
    <Sheet open={Boolean(v)} onClose={ui.closeVerse} title={v ? `${v.text} Upaniṣad ${v.ref}` : ""}>
      {v && (
        <div className="space-y-4">
          <p className="deva m-0 text-[19px] leading-[1.9] text-gold">{v.sa.map((l, i) => <span key={i} className="block">{l}</span>)}</p>
          {showIast && <p className="iast m-0 text-[14.5px] leading-relaxed">{v.iast.map((l, i) => <span key={i} className="block">{l}</span>)}</p>}
          <button className="text-[12.5px] text-text-3 underline" onClick={() => setShowIast(!showIast)}>{showIast ? "Hide" : "Show"} transliteration</button>
          <p className="reading m-0 !text-[16px]">{v.tr}</p>
          <p className="m-0 text-[12px] text-text-4">Translation: {v.by ?? "see source"}{v.source ? ` · ${v.source}` : ""}.</p>
          {flows.length > 0 && (
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="wh-label m-0 mb-1.5">In the wheel</p>
              <ul className="m-0 list-none space-y-1 p-0 text-[13.5px] text-text-2">
                {flows.map((f) => <li key={f.id}><b className="text-text">{f.iast}</b>: {f.title}</li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-sm" href={readerUrl(v)} target="_blank" rel="noreferrer"><IconExternal size={14} /> Full reader with commentary</a>
            <button className="btn btn-sm btn-ghost" onClick={() => { navigator.clipboard?.writeText(`${v.tr}\n— ${refLabel(verse!)}`); ui.toast("Copied."); }}>Copy</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
