import * as Crypto from "expo-crypto";
import { setSha256Provider } from "@solarproof/evidence";

/** Wire @solarproof/evidence SHA-256 to expo-crypto on React Native. */
export function installCryptoProvider() {
  setSha256Provider(async (bytes: Uint8Array) => {
    // expo-crypto digests raw bytes
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const out = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(buf));
    return new Uint8Array(out);
  });
}

/** base64 -> bytes (React Native safe) */
export function base64ToBytes(b64: string): Uint8Array {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, "");
  const out: number[] = [];
  let buffer = 0, bits = 0;
  for (const ch of clean) {
    if (ch === "=") break;
    const idx = chars.indexOf(ch);
    if (idx < 0) continue;
    buffer = (buffer << 6) | idx; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buffer >> bits) & 0xff); }
  }
  return new Uint8Array(out);
}
