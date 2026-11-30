// Model text → React elements (never raw HTML): paragraphs, lists, headings, quotes, **bold**, *italic*,
// and verse citations like [KaU 1.2.2], which become chips only when the passage is one the app ships.
import { Fragment, type ReactNode } from "react";
import { VERSES } from "@/lib/verses";
import { Cite } from "./bits";

type Block = { kind: "p" | "h" | "quote"; text: string } | { kind: "ul" | "ol"; items: string[] };

export function RichText({ text, caret = false, className = "" }: { text: string; caret?: boolean; className?: string }) {
  const blocks = toBlocks(text);
  return (
    <div className={`answer ${className}`}>
      {blocks.map((b, i) => {
        const last = caret && i === blocks.length - 1 ? "caret" : "";
        if (b.kind === "h") return <h3 key={i}>{inline(b.text)}</h3>;
        if (b.kind === "quote") return <blockquote key={i}>{inline(b.text)}</blockquote>;
        if (b.kind === "ul") return <ul key={i} className={last}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>;
        if (b.kind === "ol") return <ol key={i} className={last}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>;
        return <p key={i} className={last}>{inline("text" in b ? b.text : "")}</p>;
      })}
      {!blocks.length && caret && <p className="caret" />}
    </div>
  );
}

function toBlocks(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.replace(/\r/g, "").replace(/```(?:json|markdown)?/g, "").split("\n")) {
    const l = raw.trimEnd();
    if (!l.trim() || /^-{3,}$/.test(l.trim())) { flush(); continue; }
    const h = l.match(/^#{1,6}\s+(.*)/);
    if (h) { flush(); out.push({ kind: "h", text: h[1] }); continue; }
    if (/^\s*>/.test(l)) { flush(); out.push({ kind: "quote", text: l.replace(/^\s*>\s?/, "") }); continue; }
    const ul = l.match(/^\s*[-*•]\s+(.*)/);
    const ol = l.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const prev = out[out.length - 1];
      if (prev && prev.kind === kind) prev.items.push((ul ?? ol)![1]);
      else out.push({ kind, items: [(ul ?? ol)![1]] });
      continue;
    }
    para.push(l.trim());
  }
  flush();
  return out;
}

const CITE = /\[([A-Za-z]{2,4})\s+(\d+(?:\.\d+){0,2})\]/g;
function inline(raw: string): ReactNode {
  const s = raw.replace(/\*\*(\s*\[[^\]\n]{2,40}\]\s*)\*\*/g, "$1");
  const parts: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of s.matchAll(CITE)) {
    const id = `${m[1]}_${m[2]}`;
    if (!VERSES[id]) continue; // an unknown reference stays as plain text: never dressed up as a source
    parts.push(<Fragment key={k++}>{emph(s.slice(last, m.index))}</Fragment>);
    parts.push(<Cite key={k++} id={id} />);
    last = m.index! + m[0].length;
  }
  parts.push(<Fragment key={k++}>{emph(s.slice(last))}</Fragment>);
  return parts;
}
function emph(s: string): ReactNode {
  return s.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((p, i) =>
    /^\*\*.*\*\*$/.test(p) ? <strong key={i}>{p.slice(2, -2)}</strong> : /^\*.*\*$/.test(p) ? <em key={i}>{p.slice(1, -1)}</em> : <Fragment key={i}>{p}</Fragment>,
  );
}
