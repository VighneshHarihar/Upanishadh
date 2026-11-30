// Sync storage on Vercel Blob: one private blob per sync id, read past the CDN cache, written only if its
// ETag is still the one the client merged from (optimistic concurrency).
import { BlobNotFoundError, BlobPreconditionFailedError, del, get, put } from "@vercel/blob";
import type { Envelope, SyncStorage } from "./sync-core.js";

const path = (id: string) => `kalachakra-sync/${id}.json`;

export function blobStorage(): SyncStorage {
  return {
    async read(id) {
      try {
        const r = await get(path(id), { access: "private", useCache: false });
        if (!r || r.statusCode !== 200 || !r.stream) return null;
        const body = (await new Response(r.stream).json()) as Envelope;
        // A compressed read reports a weak ETag (W/"…") for the same content; writes need the strong form.
        return { etag: r.blob.etag.replace(/^W\//, ""), body };
      } catch (e) {
        if (e instanceof BlobNotFoundError) return null;
        throw e;
      }
    },
    async write(id, body, ifMatch) {
      try {
        const r = await put(path(id), JSON.stringify(body), {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          allowOverwrite: ifMatch !== null,
          ...(ifMatch !== null ? { ifMatch } : {}),
          cacheControlMaxAge: 60,
        });
        return { etag: r.etag };
      } catch (e) {
        if (e instanceof BlobPreconditionFailedError) return "conflict";
        // creating something that already exists
        if (ifMatch === null && /already exists/i.test((e as Error).message)) return "conflict";
        throw e;
      }
    },
    async remove(id) {
      await del(path(id));
    },
  };
}
