// AI settings, kept on this device only (localStorage). The key goes straight from the browser to the provider
// you choose, with each request; this app has no server and never sees it.
import { useSyncExternalStore } from "react";

export type ProviderId = "anthropic" | "openai" | "gemini" | "groq" | "openrouter" | "ollama" | "compatible";
export interface ProviderInfo {
  id: ProviderId;
  name: string;
  /** "anthropic" goes through the Anthropic SDK; the rest speak the OpenAI chat-completions protocol. */
  kind: "anthropic" | "openai";
  base: string;
  keyUrl: string;
  needsKey: boolean;
  jsonMode: boolean;
  defaultModel: string;
  models: { id: string; label: string }[];
  note: string;
}
export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    id: "anthropic", name: "Claude", kind: "anthropic", base: "https://api.anthropic.com", keyUrl: "https://console.anthropic.com/settings/keys", needsKey: true, jsonMode: false,
    defaultModel: "claude-opus-5-5",
    models: [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
      { id: "claude-fable-5-2", label: "Claude Fable 5.2" },
    ],
    note: "Anthropic's models. Calls go directly from this device to api.anthropic.com.",
  },
  openai: {
    id: "openai", name: "OpenAI", kind: "openai", base: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys", needsKey: true, jsonMode: true,
    defaultModel: "gpt-4o-mini", models: [{ id: "gpt-4o-mini", label: "GPT-4o mini" }, { id: "gpt-4o", label: "GPT-4o" }],
    note: "Use “Load models” to see every model your key can use.",
  },
  gemini: {
    id: "gemini", name: "Gemini", kind: "openai", base: "https://generativelanguage.googleapis.com/v1beta/openai", keyUrl: "https://aistudio.google.com/apikey", needsKey: true, jsonMode: true,
    defaultModel: "gemini-2.5-flash", models: [{ id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" }, { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" }],
    note: "Google AI Studio key; has a free tier.",
  },
  groq: {
    id: "groq", name: "Groq", kind: "openai", base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys", needsKey: true, jsonMode: true,
    defaultModel: "openai/gpt-oss-120b", models: [{ id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" }, { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B" }],
    note: "Fast, with a free tier and daily limits.",
  },
  openrouter: {
    id: "openrouter", name: "OpenRouter", kind: "openai", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/keys", needsKey: true, jsonMode: false,
    defaultModel: "meta-llama/llama-3.3-70b-instruct:free", models: [{ id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (free)" }, { id: "google/gemma-3-27b-it:free", label: "Gemma 3 27B (free)" }, { id: "deepseek/deepseek-r1:free", label: "DeepSeek R1 (free)" }],
    note: "Hundreds of models behind one key, including free ones.",
  },
  ollama: {
    id: "ollama", name: "Ollama (local)", kind: "openai", base: "http://localhost:11434/v1", keyUrl: "https://ollama.com/download", needsKey: false, jsonMode: true,
    defaultModel: "llama3.1", models: [{ id: "llama3.1", label: "Llama 3.1" }, { id: "qwen2.5", label: "Qwen 2.5" }],
    note: "Runs on your own computer. Start it with OLLAMA_ORIGINS=* so the browser may call it.",
  },
  compatible: {
    id: "compatible", name: "Any OpenAI-compatible", kind: "openai", base: "", keyUrl: "", needsKey: false, jsonMode: false,
    defaultModel: "", models: [],
    note: "LM Studio, vLLM, Together, Fireworks, DeepSeek, Mistral… give its base URL (it must allow browser requests).",
  },
};
export const PROVIDER_ORDER: ProviderId[] = ["anthropic", "openai", "gemini", "groq", "openrouter", "ollama", "compatible"];

export interface AiSettings {
  provider: ProviderId;
  model: string;
  keys: Partial<Record<ProviderId, string>>;
  baseUrls: Partial<Record<ProviderId, string>>;
}
const KEY = "kalachakra:ai";
const DEFAULTS: AiSettings = { provider: "anthropic", model: PROVIDERS.anthropic.defaultModel, keys: {}, baseUrls: {} };
let current = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();
function load(): AiSettings {
  if (loaded) return current;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const j = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AiSettings>) };
      current = j.provider in PROVIDERS ? j : DEFAULTS;
    }
  } catch {
    /* storage unavailable */
  }
  return current;
}
export const getAi = load;
export function saveAi(patch: Partial<AiSettings>) {
  current = { ...load(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* private mode */
  }
  listeners.forEach((l) => l());
}
export const useAi = () =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    load,
    load,
  );
export const baseFor = (s: AiSettings, p: ProviderId = s.provider) => (s.baseUrls[p]?.trim() || PROVIDERS[p].base).replace(/\/+$/, "");
export const isConnected = (s: AiSettings) => (PROVIDERS[s.provider].needsKey ? Boolean(s.keys[s.provider]?.trim()) : Boolean(baseFor(s))) && Boolean(s.model.trim());
