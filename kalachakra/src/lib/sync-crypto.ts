// End-to-end encryption for sync, with the Web Crypto API (the same in browsers and Node).
//
//   sync code   128 random bits, shown as 26 characters (Crockford base32), e.g. K7QF-2M9D-…
//   storage id  SHA-256("kalachakra:id:" + code): where the encrypted copy is kept; reveals nothing
//   auth        SHA-256("kalachakra:auth:" + code): proves to the server you may read or replace it
//   key         PBKDF2-SHA-256(passphrase, salt = "kalachakra:salt:" + code, 600 000 rounds) → AES-256-GCM
//
// The server only ever sees the storage id, a hash of the auth value, and ciphertext. Without the code AND
// the passphrase nobody, including whoever runs the server, can read the wheel.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // Crockford: no I, L, O, U
const enc = new TextEncoder();
const subtle = () => globalThis.crypto.subtle;
export const PBKDF2_ROUNDS = 600_000;

export function newCode(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(17));
  let bits = 0, value = 0, out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5 && out.length < 26) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out.slice(0, 26);
}
/** Accepts any spacing, dashes, lower case and the usual look-alikes (O→0, I/L→1). */
export function normalizeCode(raw: string): string | null {
  const c = raw.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return /^[0-9A-HJKMNP-TV-Z]{26}$/.test(c) ? c : null;
}
export const formatCode = (c: string) => c.replace(/(.{4})(?=.)/g, "$1-");

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256Hex = async (s: string) => hex(await subtle().digest("SHA-256", enc.encode(s)));

export interface SyncKeys {
  id: string;
  auth: string;
  key: CryptoKey;
}
export async function deriveKeys(code: string, passphrase: string, rounds = PBKDF2_ROUNDS): Promise<SyncKeys> {
  const base = await subtle().importKey("raw", enc.encode(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle().deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(`kalachakra:salt:${code}`), iterations: rounds },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { id: await sha256Hex(`kalachakra:id:${code}`), auth: await sha256Hex(`kalachakra:auth:${code}`), key };
}

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
const b64 = (u: Uint8Array) => {
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const MAGIC = "KCS1";
/** JSON → gzip → AES-GCM (the storage id is bound as associated data) → base64. */
export async function seal(value: unknown, k: SyncKeys): Promise<string> {
  const plain = await pipe(enc.encode(JSON.stringify(value)), new CompressionStream("gzip"));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(k.id) }, k.key, plain as BufferSource));
  const out = new Uint8Array(4 + 12 + ct.length);
  out.set(enc.encode(MAGIC), 0);
  out.set(iv, 4);
  out.set(ct, 16);
  return b64(out);
}
export class WrongPassphrase extends Error {
  constructor() {
    super("Could not unlock the synced wheel: the passphrase (or the code) is not right.");
  }
}
export async function open<T>(sealed: string, k: SyncKeys): Promise<T> {
  const buf = unb64(sealed);
  if (new TextDecoder().decode(buf.slice(0, 4)) !== MAGIC) throw new Error("Unknown sync data format.");
  let plain: ArrayBuffer;
  try {
    plain = await subtle().decrypt({ name: "AES-GCM", iv: buf.slice(4, 16), additionalData: enc.encode(k.id) }, k.key, buf.slice(16));
  } catch {
    throw new WrongPassphrase();
  }
  return JSON.parse(new TextDecoder().decode(await pipe(new Uint8Array(plain), new DecompressionStream("gzip")))) as T;
}
