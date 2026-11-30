// Vercel Function: the end-to-end-encrypted sync relay (see src/server/sync-core.ts).
import { handleSync } from "../src/server/sync-core.js";
import { blobStorage } from "../src/server/blob-storage.js";

const storage = blobStorage();
export const GET = (req: Request) => handleSync(req, storage);
export const PUT = (req: Request) => handleSync(req, storage);
export const DELETE = (req: Request) => handleSync(req, storage);
