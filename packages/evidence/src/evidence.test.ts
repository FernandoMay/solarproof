import { describe, it, expect } from "vitest";
import {
  sha256Hex,
  hashFileBytes,
  hexToBytes,
  bytesToHex,
  SHA256_TEST_VECTORS,
  verifyEvidence,
  isValidHexDigest,
  MATCH_CAVEAT,
  isValidEvidenceUri,
  checkEvidenceFile,
  MAX_EVIDENCE_BYTES,
} from "./index.js";

describe("sha256", () => {
  it("matches known test vectors", async () => {
    for (const v of SHA256_TEST_VECTORS) {
      expect(await sha256Hex(v.input)).toBe(v.hex);
    }
  });

  it("hashes exact bytes — newline change alters digest", async () => {
    const a = await sha256Hex(new TextEncoder().encode("line1\nline2"));
    const b = await sha256Hex(new TextEncoder().encode("line1\r\nline2"));
    const c = await sha256Hex(new TextEncoder().encode("line1\nline2\n"));
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });

  it("encoding change alters digest", async () => {
    const a = await sha256Hex(new Uint8Array([0x41])); // 'A'
    const b = await sha256Hex(new Uint8Array([0xc3, 0x81])); // 'Á'
    expect(a).not.toBe(b);
  });

  it("hashFileBytes returns 32 bytes + lowercase hex", async () => {
    const d = await hashFileBytes(new TextEncoder().encode("abc"));
    expect(d.algorithm).toBe("sha256");
    expect(d.bytes).toHaveLength(32);
    expect(d.hex).toBe(SHA256_TEST_VECTORS[1].hex);
  });

  it("hex roundtrip + rejects invalid hex", () => {
    expect(bytesToHex(hexToBytes("00ff10"))).toBe("00ff10");
    expect(() => hexToBytes("0")).toThrow();
    expect(() => hexToBytes("zz")).toThrow();
  });

  it("isValidHexDigest", () => {
    expect(isValidHexDigest("a".repeat(64))).toBe(true);
    expect(isValidHexDigest("a".repeat(63))).toBe(false);
    expect(isValidHexDigest("g".repeat(64))).toBe(false);
  });
});

describe("verifyEvidence", () => {
  const bytes = new TextEncoder().encode("report bytes");
  const goodHex = async () => sha256Hex(bytes);

  it("MATCH with caveat", async () => {
    const r = await verifyEvidence({ committed: { sha256Hex: await goodHex() }, fetchArtifact: async () => bytes });
    expect(r.status).toBe("MATCH");
    expect(r.integrityOnly).toBe(true);
    expect(r.caveat).toBe(MATCH_CAVEAT);
  });

  it("MISMATCH on one byte change", async () => {
    const tampered = new Uint8Array(bytes);
    tampered[0] ^= 0xff;
    const r = await verifyEvidence({ committed: { sha256Hex: await goodHex() }, fetchArtifact: async () => tampered });
    expect(r.status).toBe("MISMATCH");
    expect(r.actualDigest).not.toBe(r.expectedDigest);
  });

  it("UNAVAILABLE when artifact missing or fetch throws", async () => {
    const expected = await goodHex();
    expect((await verifyEvidence({ committed: { sha256Hex: expected }, fetchArtifact: async () => null })).status).toBe("UNAVAILABLE");
    expect((await verifyEvidence({ committed: { sha256Hex: expected }, fetchArtifact: async () => { throw new Error("net"); } })).status).toBe("UNAVAILABLE");
  });

  it("INVALID_METADATA on bad digest", async () => {
    expect((await verifyEvidence({ committed: { sha256Hex: "xyz" }, fetchArtifact: async () => bytes })).status).toBe("INVALID_METADATA");
  });

  it("NOT_COMMITTED when no commitment", async () => {
    expect((await verifyEvidence({ committed: null, fetchArtifact: async () => bytes })).status).toBe("NOT_COMMITTED");
  });
});

describe("uri policy", () => {
  it("accepts https + ipfs, rejects credentials + other schemes + whitespace", () => {
    expect(isValidEvidenceUri("https://example.org/a.pdf")).toBe(true);
    expect(isValidEvidenceUri("ipfs://bafy.../a.pdf")).toBe(true);
    expect(isValidEvidenceUri("https://user:pass@example.org/a.pdf")).toBe(false);
    expect(isValidEvidenceUri("http://example.org/a.pdf")).toBe(false);
    expect(isValidEvidenceUri("javascript:alert(1)")).toBe(false);
    expect(isValidEvidenceUri("file:///etc/passwd")).toBe(false);
    expect(isValidEvidenceUri("https://example.org/a b.pdf")).toBe(false);
    expect(isValidEvidenceUri("")).toBe(true);
    expect(isValidEvidenceUri("x".repeat(201))).toBe(false);
  });
});

describe("file policy", () => {
  it("rejects empty + oversized + unsupported", () => {
    expect(checkEvidenceFile({ sizeBytes: 0 }).ok).toBe(false);
    expect(checkEvidenceFile({ sizeBytes: MAX_EVIDENCE_BYTES + 1 }).ok).toBe(false);
    expect(checkEvidenceFile({ sizeBytes: 100, mimeType: "application/x-msdownload" }).ok).toBe(false);
    expect(checkEvidenceFile({ sizeBytes: 100, mimeType: "application/pdf" }).ok).toBe(true);
  });
});
