import { sha256Hex } from "./hash.js";

/** Verification result states — mirror docs/EVIDENCE_SPEC.md §7. */
export type VerifyStatus =
  | "MATCH"
  | "MISMATCH"
  | "UNAVAILABLE"
  | "INVALID_METADATA"
  | "NOT_COMMITTED";

export interface VerifyResult {
  status: VerifyStatus;
  expectedDigest?: string;
  actualDigest?: string;
  /** A MATCH proves integrity against a commitment, not factual accuracy. */
  integrityOnly: true;
  /** Human-readable caveat, always present on MATCH. */
  caveat?: string;
}

export const MATCH_CAVEAT =
  "Integrity match only; does not certify factual accuracy, document authenticity, physical installation, or energy production.";

export interface CommittedEvidence {
  sha256Hex: string;
  status?: "committed" | "superseded" | "revoked";
}

/**
 * Verify fetched exact bytes against an on-chain committed digest.
 * `fetchArtifact` returns the exact source bytes or null if unavailable.
 */
export async function verifyEvidence(args: {
  committed: CommittedEvidence | null | undefined;
  fetchArtifact: () => Promise<Uint8Array | null>;
}): Promise<VerifyResult> {
  const { committed, fetchArtifact } = args;

  if (!committed) {
    return { status: "NOT_COMMITTED", integrityOnly: true };
  }
  if (!isValidHexDigest(committed.sha256Hex)) {
    return { status: "INVALID_METADATA", expectedDigest: committed.sha256Hex, integrityOnly: true };
  }

  let bytes: Uint8Array | null;
  try {
    bytes = await fetchArtifact();
  } catch {
    return { status: "UNAVAILABLE", expectedDigest: committed.sha256Hex.toLowerCase(), integrityOnly: true };
  }
  if (bytes === null || bytes === undefined) {
    return { status: "UNAVAILABLE", expectedDigest: committed.sha256Hex.toLowerCase(), integrityOnly: true };
  }

  const actual = await sha256Hex(bytes);
  const expected = committed.sha256Hex.trim().toLowerCase();
  if (actual === expected) {
    return {
      status: "MATCH",
      expectedDigest: expected,
      actualDigest: actual,
      integrityOnly: true,
      caveat: MATCH_CAVEAT,
    };
  }
  return { status: "MISMATCH", expectedDigest: expected, actualDigest: actual, integrityOnly: true };
}

export function isValidHexDigest(hex: string): boolean {
  return typeof hex === "string" && /^[0-9a-fA-F]{64}$/.test(hex.trim());
}

/** Compare two digests (constant-time-ish; case-insensitive hex). */
export function digestEquals(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
