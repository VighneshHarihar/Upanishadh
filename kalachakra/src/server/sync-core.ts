// The sync server's whole job: keep one encrypted copy per sync id, and let only holders of the code
// read or replace it. It never sees the code, the passphrase or the wheel itself.
//
//   GET    /api/sync?id=<64 hex>   header x-sync-auth   → 200 { etag, savedAt, device, data } | 404
//   PUT    /api/sync?id=<64 hex>   header x-sync-auth   body { data, device, base: etag | null }
//          → 200 { etag } | 409 { etag } when someone saved in between (merge, then retry)
//   DELETE /api/sync?id=<64 hex>   header x-sync-auth   → 204
// Self-contained (no relative imports) so it runs both in the Vercel function and in the unit tests.

export interface Envelope {
  v: 1;
  authHash: string;
  savedAt: string;
  device: string;
  data: string;
}
export interface SyncStorage {
  read(id: string): Promise<{ etag: string; body: Envelope } | null>;
  /** ifMatch null: create only (fails if it exists). Returns "conflict" when the precondition fails. */
  write(id: string, body: Envelope, ifMatch: string | null): Promise<{ etag: string } | "conflict">;
  remove(id: string): Promise<void>;
}

export const MAX_DATA = 3_500_000; // base64 characters (~2.6 MB of encrypted, compressed wheel)
const HEX64 = /^[0-9a-f]{64}$/;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const sha256Hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function handleSync(req: Request, storage: SyncStorage): Promise<Response> {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const auth = req.headers.get("x-sync-auth") ?? "";
  if (!HEX64.test(id) || !HEX64.test(auth)) return json({ error: "Bad sync id or auth." }, 400);
  const authHash = await sha256Hex(auth);
  const current = await storage.read(id);
  if (current && current.body.authHash !== authHash) return json({ error: "Not allowed." }, 403);

  if (req.method === "GET") {
    if (!current) return json({ error: "Nothing synced under this code yet." }, 404);
    const { savedAt, device, data } = current.body;
    return json({ etag: current.etag, savedAt, device, data });
  }
  if (req.method === "PUT") {
    let body: { data?: unknown; device?: unknown; base?: unknown };
    try {
      body = (await req.json()) as typeof body;
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }
    if (typeof body.data !== "string" || !body.data || body.data.length > MAX_DATA || !/^[A-Za-z0-9+/=]+$/.test(body.data)) return json({ error: "Invalid or too large." }, 413);
    const base = typeof body.base === "string" ? body.base : null;
    if (current && base !== current.etag) return json({ error: "Changed since you last read it.", etag: current.etag }, 409);
    if (!current && base !== null) return json({ error: "Nothing synced under this code any more.", etag: null }, 409);
    const env: Envelope = { v: 1, authHash, savedAt: new Date().toISOString(), device: String(body.device ?? "").slice(0, 60), data: body.data };
    const r = await storage.write(id, env, current ? current.etag : null);
    if (r === "conflict") {
      const now = await storage.read(id);
      return json({ error: "Changed since you last read it.", etag: now?.etag ?? null }, 409);
    }
    return json({ etag: r.etag });
  }
  if (req.method === "DELETE") {
    if (current) await storage.remove(id);
    return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  }
  return json({ error: "Method not allowed." }, 405);
}

/** In-memory storage, for tests and local development. */
export function memoryStorage(): SyncStorage & { size(): number } {
  const m = new Map<string, { etag: string; body: Envelope }>();
  let n = 0;
  return {
    async read(id) {
      return m.get(id) ?? null;
    },
    async write(id, body, ifMatch) {
      const cur = m.get(id);
      if ((ifMatch === null && cur) || (ifMatch !== null && cur?.etag !== ifMatch)) return "conflict";
      const etag = `"m${++n}"`;
      m.set(id, { etag, body });
      return { etag };
    },
    async remove(id) {
      m.delete(id);
    },
    size: () => m.size,
  };
}
