// Calls the model you connect, straight from this device: Claude through the official Anthropic SDK, every other
// provider through the OpenAI chat-completions protocol. No server of ours sits in between.
import Anthropic from "@anthropic-ai/sdk";
import { PROVIDERS, baseFor, getAi, type AiSettings, type ProviderId } from "./settings";

export interface CompleteRequest {
  system: string;
  user: string;
  /** Ask for a JSON object back (OpenAI-style providers that support it; others follow the prompt). */
  json?: boolean;
  maxTokens?: number;
  onText?: (full: string) => void;
  signal?: AbortSignal;
}
export class AiError extends Error {
  kind: "no-key" | "auth" | "model" | "rate" | "network" | "refusal" | "empty" | "other";
  constructor(kind: AiError["kind"], message: string) {
    super(message);
    this.kind = kind;
  }
}

/** Models that accept the server-side refusal fallback (route by category, no model list to maintain). */
const FALLBACK_MODELS = /^claude-(opus-5-5|opus-5$|fable-5-[12]|sonnet-5-5)/;

export async function complete(req: CompleteRequest, s: AiSettings = getAi()): Promise<string> {
  const p = PROVIDERS[s.provider];
  const key = s.keys[s.provider]?.trim();
  if (p.needsKey && !key) throw new AiError("no-key", `Add your ${p.name} key in Settings first.`);
  if (!s.model.trim()) throw new AiError("model", "Choose a model in Settings.");
  return p.kind === "anthropic" ? claude(req, s, key!) : openaiStyle(req, s, key);
}

async function claude(req: CompleteRequest, s: AiSettings, apiKey: string): Promise<string> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 });
  const fallback = FALLBACK_MODELS.test(s.model);
  let full = "";
  try {
    const stream = client.beta.messages.stream(
      {
        model: s.model,
        max_tokens: req.maxTokens ?? 16000,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
        // On a safety decline, the API re-runs the request on a suitable fallback model inside the same call.
        ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal: req.signal },
    );
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
        full += ev.delta.text;
        req.onText?.(full);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") throw new AiError("refusal", "The model declined this request. Try rephrasing it.");
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("auth", "Anthropic rejected the key. Check it in Settings.");
    if (e instanceof Anthropic.NotFoundError) throw new AiError("model", `Model “${s.model}” is not available to this key.`);
    if (e instanceof Anthropic.RateLimitError) throw new AiError("rate", "Rate limited by Anthropic. Wait a moment and try again.");
    if (e instanceof Anthropic.APIConnectionError) throw new AiError("network", "Could not reach Anthropic. Are you online?");
    if (e instanceof Anthropic.APIError) throw new AiError("other", `Anthropic error ${e.status ?? ""}: ${e.message}`);
    throw new AiError("other", (e as Error).message);
  }
  if (!full.trim()) throw new AiError("empty", "The model returned an empty answer.");
  return full;
}

async function openaiStyle(req: CompleteRequest, s: AiSettings, key: string | undefined): Promise<string> {
  const p = PROVIDERS[s.provider];
  const base = baseFor(s);
  if (!base) throw new AiError("model", "Give the endpoint's base URL in Settings.");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key) headers.Authorization = `Bearer ${key}`;
  if (s.provider === "openrouter") {
    headers["HTTP-Referer"] = location.origin;
    headers["X-Title"] = "Kalachakra";
  }
  const reasoning = /gpt-oss|qwen3|deepseek-r1|^o\d|gpt-5|reason|think/i.test(s.model);
  const newOpenAi = s.provider === "openai" && /^(o\d|gpt-5)/i.test(s.model);
  const max = Math.max(req.maxTokens ?? 1600, reasoning ? 4096 : 0);
  const body = {
    model: s.model,
    stream: true,
    messages: [{ role: "system", content: req.system }, { role: "user", content: req.user }],
    ...(newOpenAi ? { max_completion_tokens: max } : { max_tokens: max, temperature: req.json ? 0.4 : 0.7 }),
    ...(req.json && p.jsonMode ? { response_format: { type: "json_object" } } : {}),
  };
  let res: Response;
  try {
    res = await fetch(`${base}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body), signal: req.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new AiError("network", s.provider === "ollama" || s.provider === "compatible" ? `Could not reach ${base}. Is it running, and does it allow browser (CORS) requests?` : `Could not reach ${p.name}. Are you online?`);
  }
  if (!res.ok || !res.body) throw classify(res.status, await res.text().catch(() => ""), p.name);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let full = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const j = JSON.parse(data) as { choices?: { delta?: { content?: string } }[]; error?: { message?: string } };
        if (j.error) throw new AiError("other", j.error.message ?? "Provider error");
        const d = j.choices?.[0]?.delta?.content;
        if (d) {
          full += d;
          req.onText?.(stripThinking(full));
        }
      } catch (e) {
        if (e instanceof AiError) throw e;
      }
    }
  }
  const text = stripThinking(full);
  if (!text) throw new AiError("empty", "The model returned an empty answer (a reasoning model may have spent its budget thinking).");
  return text;
}
const stripThinking = (t: string) => t.replace(/<think>[\s\S]*?(<\/think>|$)/gi, "").trim();

function classify(status: number, body: string, name: string): AiError {
  let msg = body.slice(0, 300);
  try {
    const j = JSON.parse(body) as { error?: { message?: string } | string; message?: string };
    msg = (typeof j.error === "string" ? j.error : j.error?.message) || j.message || msg;
  } catch {
    /* not JSON */
  }
  if (status === 401 || status === 403) return new AiError("auth", `${name} rejected the key (${status}). Check it in Settings.`);
  if (status === 404) return new AiError("model", `Model not found: ${msg}`);
  if (status === 429) return new AiError("rate", `Rate limited by ${name}: ${msg}`);
  return new AiError("other", `${name} error ${status}: ${msg}`);
}

/** Models the current key can use, live from the provider. */
export async function listModels(s: AiSettings = getAi()): Promise<string[]> {
  const p = PROVIDERS[s.provider];
  const key = s.keys[s.provider]?.trim();
  if (p.kind === "anthropic") {
    if (!key) throw new AiError("no-key", "Add your key first.");
    const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });
    const ids: string[] = [];
    for await (const m of client.models.list()) ids.push(m.id);
    return ids;
  }
  const res = await fetch(`${baseFor(s)}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
  if (!res.ok) throw classify(res.status, await res.text().catch(() => ""), p.name);
  const j = (await res.json()) as { data?: { id: string }[]; models?: { name?: string; id?: string }[] };
  return (j.data?.map((m) => m.id) ?? j.models?.map((m) => m.id ?? m.name ?? "") ?? []).filter(Boolean).sort();
}

export type { ProviderId };
