// Parse and sanitise an AI-proposed plan (aim → vows). Model output is untrusted: clamp every field.
import { KOSHAS, type Boon, type Kosha } from "./canon.ts";

export interface PlanResult {
  aim: { title: string; boon: Boon; kosha: Kosha; why: string; weeks: number };
  vows: { title: string; kosha: Kosha; sphere: "outer" | "inner"; cadence: number; minutes: number; ember: string; why: string }[];
  first: string;
  note: string;
}
const isKosha = (x: unknown): x is Kosha => typeof x === "string" && (KOSHAS as string[]).includes(x);
export function parsePlan(text: string): PlanResult | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]) as PlanResult;
    if (!j.aim || !Array.isArray(j.vows)) return null;
    j.aim.kosha = isKosha(j.aim.kosha) ? j.aim.kosha : "vijnana";
    j.aim.boon = (["peace", "fire", "truth"] as const).includes(j.aim.boon) ? j.aim.boon : "fire";
    j.aim.weeks = Math.max(1, Math.min(520, Number(j.aim.weeks) || 12));
    j.vows = j.vows.slice(0, 6).map((v) => ({
      title: String(v.title || "Practice").slice(0, 80),
      kosha: isKosha(v.kosha) ? v.kosha : "vijnana",
      sphere: v.sphere === "inner" ? "inner" : "outer",
      cadence: Math.max(1, Math.min(7, Math.round(Number(v.cadence) || 5))),
      minutes: Math.max(0, Math.min(240, Math.round(Number(v.minutes) || 0))),
      ember: String(v.ember || "The smallest version").slice(0, 80),
      why: String(v.why || "").slice(0, 240),
    }));
    return j;
  } catch {
    return null;
  }
}
