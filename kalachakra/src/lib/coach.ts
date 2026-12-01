// The AI charioteer: whichever model you connect (Claude, OpenAI, Gemini, Groq, OpenRouter, Ollama, any
// OpenAI-compatible endpoint) reads the wheel and answers grounded in the exact verses the Wheel rests on.
// The key stays on this device and goes straight to the provider with each request.
import { ALL_FLOWS, KOSHA, KOSHAS, refLabel } from "./canon";
import { summarize, type WheelState } from "./engine";
import { VERSES } from "./verses";

export type CoachTask = "read" | "time" | "plan" | "choice" | "branches" | "review" | "chat";
export const TASKS: Record<CoachTask, { label: string; hint: string; placeholder?: string; needsInput: boolean }> = {
  read: { label: "Read my wheel", hint: "A charioteer's reading of where you stand today, and the one move that matters most.", needsInput: false },
  time: { label: "Where my time goes", hint: "A reading of your thread: the good, sustaining and pleasant hours of your week, your sleep, and one hour to reclaim.", needsInput: false },
  plan: { label: "Turn an aim into vows", hint: "Describe something you want. Get saṅkalpa → vows → embers mapped to the five sheaths, ready to import.", placeholder: "e.g. I want to run a half marathon by June and stop feeling scattered at work", needsInput: true },
  choice: { label: "Śreyas or preyas?", hint: "A decision you face. The good and the pleasant are separated, as in Kaṭha 1.2.", placeholder: "e.g. Take the higher-paying job that leaves no evenings, or stay and build my own thing?", needsInput: true },
  branches: { label: "Narrate my branches", hint: "Where each path leads from your actual numbers, and what would tip you onto the northern one.", needsInput: false },
  review: { label: "Bhṛgu weekly review", hint: "Climb the five sheaths with your week's data: food → breath → mind → understanding → bliss.", needsInput: false },
  chat: { label: "Ask freely", hint: "Anything about your practice, with your wheel as context.", placeholder: "Ask the charioteer…", needsInput: true },
};

function canonText(): string {
  const verses = VERSES;
  const lines: string[] = [];
  for (const f of ALL_FLOWS) {
    lines.push(`## ${f.n}. ${f.iast}: ${f.title}`);
    lines.push(`Teaching (paraphrase): ${f.teaching}`);
    lines.push(`In the app: ${f.mechanism.slice(0, f.n <= 16 ? 260 : 170)}`);
    // the sixteen flows quote two passages, the companions one (the rest are listed by reference)
    const quoted = f.n <= 16 ? 2 : 1;
    for (const r of f.refs.slice(0, quoted)) {
      const v = verses[r];
      if (!v) continue;
      const text = v.tr;
      // centre the excerpt on the flow's key line, and keep the whole canon under the relay's 24k-character limit
      const at = r === f.refs[0] && f.focus ? Math.max(0, text.indexOf(f.focus)) : 0;
      const len = f.n <= 16 ? 200 : 130;
      const t = text.slice(at, at + len);
      lines.push(`[${v.label}] “${at ? "…" : ""}${t}${at + len < text.length ? "…" : ""}”`);
    }
    if (f.refs.length > quoted) lines.push(`Also: ${f.refs.slice(quoted).map((r) => `[${refLabel(r)}]`).join(" ")}`);
    lines.push("");
  }
  return lines.join("\n");
}

const SYSTEM = () => `You are the Sārathi, the charioteer of Kaṭha Upaniṣad 1.3.3: the steady intellect that drives. You coach one person through "Kālacakra, the Wheel of Becoming", a practical potential tracker built on the 13 Principal Upanishads. Their day is also recorded as one continuous thread of time (every minute belongs to one span; spans are good, sustaining or pleasant), and time spent on the good or the pleasant counts as deeds. You are warm, direct and practical, never preachy, never flattering. You choose śreyas (the good) over preyas (the pleasant) in what you say too: if the data shows drift, say so kindly and plainly.

Rules:
- Ground every teaching in the passages below. Cite them exactly in square brackets, like [KaU 1.2.2]. Cite ONLY references that appear below; never invent a verse, a quote or a reference.
- Do not quote Sanskrit unless it appears below. Paraphrase in plain modern English.
- Be concrete: name specific vows, numbers, days and next actions from the person's data. Prefer one small act today over grand plans (the ember, ChU 6.7.5).
- Use short sections with headings, short paragraphs and lists. Keep the answer under about 350 words unless asked for more.
- You are not a doctor or therapist; if something sounds like a health or safety crisis, gently suggest professional help.
- The five sheaths are: ${KOSHAS.map((k) => `${KOSHA[k].en} (${KOSHA[k].iast}: ${KOSHA[k].domain})`).join("; ")}.

THE CANON OF THE WHEEL (its 26 flows and the passages they rest on):

${canonText()}`;

const PROMPT: Record<CoachTask, (input: string) => string> = {
  read: () => "Read my wheel. 1) Where I stand (two or three observations with numbers). 2) The leak: where my kāma → kratu → karma pipeline loses most. 3) The one move for today, with its ember version. 4) One line to remember, with a citation.",
  time: () => "Read my thread, the continuous record of my hours [MaiU 6.15]. 1) Where my time goes: the good, the sustaining and the pleasant, with numbers. 2) The hour to reclaim: which pleasant activity, at what time of day, and which of my vows to give it to [KaU 1.2.2]. 3) Sleep, from my rest spans [ChU 6.8.1]. 4) One switch to make tomorrow, at a named time. If the thread has not begun, explain in three lines why to begin it [BU 3.7.2].",
  plan: (aim) => `My aim: "${aim}".
Turn it into practice. Reply with ONLY a JSON object (no prose, no code fence) of this shape:
{"aim":{"title":string,"boon":"peace"|"fire"|"truth","kosha":"anna"|"prana"|"manas"|"vijnana"|"ananda","why":string,"weeks":number},
 "vows":[{"title":string,"kosha":"anna"|"prana"|"manas"|"vijnana"|"ananda","sphere":"outer"|"inner","cadence":1-7,"minutes":number,"ember":string,"why":string}],
 "first":string,
 "note":string}
Rules: 2 to 4 vows, small enough to keep like breath (BU 1.5.23); every vow has an ember (the tiniest version); cover at least one inner and one outer vow (IU 11); "why" cites a reference in brackets from the canon; "first" is the very first action for today; "note" is one or two sentences of counsel with a citation. Account for my existing vows so you do not duplicate them.`,
  choice: (q) => `A choice I face: "${q}".
Separate the good from the pleasant as in [KaU 1.2.2]. Sections: The pleasant (what pulls, and what it costs over time); The good (what it asks now, and what it compounds into); Through the five sheaths (one line each on how each option touches body, energy, mind, intellect, bliss); A test (one question that would make the choice clear); If you choose the good (the first ember-sized step). Do not decide for me; make the choice clear.`,
  branches: () => "Narrate my three branches from the projection numbers in my state (and my vows' heat and probability). For each of Uttara, Dakṣiṇa and Tṛtīya: where it leads in a year in plain words, and which of my behaviours sends me there. Then: the two smallest changes that would move me from my current path to the northern one. Cite [PU 1.9], [PU 1.10] or [ChU 5.10.8] where fitting.",
  review: () => "Run my Bhṛgu weekly review [TU 3.1]. Climb the sheaths in order: Body, Energy, Mind, Intellect, Bliss. For each: what my week's data shows (one line), one question to reflect on, one adjustment for next week. End with which sheath to feed first, and why (wholeness is a product).",
  chat: (q) => q,
};

export interface CoachRun {
  task: CoachTask;
  input: string;
  extra?: string;
  onToken?: (full: string) => void;
  signal?: AbortSignal;
}
export async function runCoach(state: WheelState, today: string, run: CoachRun): Promise<string> {
  const user = `MY WHEEL (computed by the app):\n${summarize(state, today)}${run.extra ? `\n\n${run.extra}` : ""}\n\nREQUEST:\n${PROMPT[run.task](run.input)}`;
  // The AI client (and the Anthropic SDK) loads only when you first ask; the rest of the app stays light.
  const { complete } = await import("./ai");
  return complete({ system: SYSTEM(), user, json: run.task === "plan", maxTokens: run.task === "plan" ? 4000 : 16000, onText: run.onToken, signal: run.signal });
}
/** The system prompt, exported for the size test. */
export const systemPrompt = () => SYSTEM();

export { parsePlan, type PlanResult } from "./plan";
export { refLabel };
