// SHA-256 over EXACT bytes. No normalization, no trimming, no re-encoding.

const HEX = "0123456789abcdef";

export interface EvidenceDigest {
  algorithm: "sha256";
  /** 32-byte digest */
  bytes: Uint8Array;
  /** lowercase hex */
  hex: string;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += HEX[b >> 4] + HEX[b & 15];
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (clean.length % 2 !== 0) throw new Error("hex length must be even");
  if (!/^[0-9a-f]*$/.test(clean)) throw new Error("invalid hex");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

let sha256Provider: ((bytes: Uint8Array) => Promise<Uint8Array>) | null = null;

/** Inject a platform SHA-256 (e.g. expo-crypto) when Web Crypto subtle is unavailable. */
export function setSha256Provider(fn: ((bytes: Uint8Array) => Promise<Uint8Array>) | null): void {
  sha256Provider = fn;
}

/** Compute SHA-256 of exact bytes. Uses Web Crypto (browser / Node 18+ / RN w/ quick-crypto). */
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return bytesToHex(await sha256Bytes(bytes));
}

export async function sha256Bytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (sha256Provider) return sha256Provider(bytes);
  const subtle = getSubtle();
  const digest = await subtle.digest("SHA-256", bytes as BufferSource);
  return new Uint8Array(digest);
}

export async function hashFileBytes(fileBytes: Uint8Array): Promise<EvidenceDigest> {
  const bytes = await sha256Bytes(fileBytes);
  return { algorithm: "sha256", bytes, hex: bytesToHex(bytes) };
}

function getSubtle(): SubtleCrypto {
  const c = (globalThis as { crypto?: { subtle?: SubtleCrypto } }).crypto;
  if (c?.subtle) return c.subtle;
  throw new Error(
    "Web Crypto subtle API unavailable. On React Native install react-native-quick-crypto and call install().",
  );
}

/** Known SHA-256 test vectors. */
export const SHA256_TEST_VECTORS = [
  { input: new Uint8Array(0), hex: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" },
  { input: new TextEncoder().encode("abc"), hex: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" },
  {
    input: new TextEncoder().encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"),
    hex: "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
  },
] as const;
