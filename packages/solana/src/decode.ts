import type { Address } from "@solana/kit";
import { ACCOUNT_DISCRIMINATORS, type EvidenceStatus, type EvidenceType, type ProjectStatus } from "@solarproof/protocol";
import { bytesToHex } from "@solarproof/evidence";

// @solarproof/solana depends on @solarproof/evidence for hex utilities.
export { bytesToHex };

export interface ProtocolConfigAccount {
  admin: Address;
  paused: boolean;
  version: number;
  projectCount: bigint;
  bump: number;
}

export interface ProjectAccount {
  projectId: bigint;
  creator: Address;
  name: string;
  descriptionUri: string;
  locationLabel: string;
  capacityKw: bigint | null;
  energyKwhDeclared: bigint | null;
  status: ProjectStatus;
  createdAt: bigint;
  updatedAt: bigint;
  evidenceCount: number;
  bump: number;
  totalSupply: bigint;
  minted: bigint;
  minPurchase: bigint;
  priceLamports: bigint;
  salesBalance: bigint;
  totalRevenue: bigint;
  rewardPerToken: bigint;
}

export interface EvidenceAccount {
  project: Address;
  evidenceId: bigint;
  submitter: Address;
  sha256Hex: string;
  uri: string;
  evidenceType: EvidenceType;
  issuerLabel: string;
  issuedAt: bigint | null;
  committedAt: bigint;
  version: number;
  supersedes: Address | null;
  status: EvidenceStatus;
  bump: number;
}

const PROJECT_STATUS: ProjectStatus[] = ["draft", "active", "paused", "archived"];
const EVIDENCE_TYPE: EvidenceType[] = ["installation_report", "generation_report", "maintenance_report", "ownership_document", "other"];
const EVIDENCE_STATUS: EvidenceStatus[] = ["committed", "superseded", "revoked"];

class Reader {
  off = 0;
  constructor(private buf: Uint8Array) {}
  u8() { return this.buf[this.off++]; }
  bool() { return this.u8() === 1; }
  u32() { const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.off, 4).getUint32(0, true); this.off += 4; return v; }
  u64() { const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.off, 8).getBigUint64(0, true); this.off += 8; return v; }
  u128() { const lo = new DataView(this.buf.buffer, this.buf.byteOffset + this.off, 8).getBigUint64(0, true); const hi = new DataView(this.buf.buffer, this.buf.byteOffset + this.off + 8, 8).getBigUint64(0, true); this.off += 16; return (hi << 64n) | lo; }
  i64() { const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.off, 8).getBigInt64(0, true); this.off += 8; return v; }
  pubkey(): Address { const b = this.buf.slice(this.off, this.off + 32); this.off += 32; return base58Encode(b) as Address; }
  bytes(n: number) { const b = this.buf.slice(this.off, this.off + n); this.off += n; return b; }
  string() { const len = this.u32(); const s = new TextDecoder().decode(this.buf.slice(this.off, this.off + len)); this.off += len; return s; }
  optionU64() { return this.u8() === 0 ? null : this.u64(); }
  optionI64() { return this.u8() === 0 ? null : this.i64(); }
  optionPubkey() { return this.u8() === 0 ? null : this.pubkey(); }
}

function checkDiscriminator(buf: Uint8Array, expected: readonly number[], name: string) {
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== expected[i]) throw new Error(`not a ${name} account`);
  }
}

export function decodeProtocolConfig(data: Uint8Array): ProtocolConfigAccount {
  checkDiscriminator(data, ACCOUNT_DISCRIMINATORS.ProtocolConfig, "ProtocolConfig");
  const r = new Reader(data.subarray(8));
  return { admin: r.pubkey(), paused: r.bool(), version: r.u8(), projectCount: r.u64(), bump: r.u8() };
}

export function decodeProject(data: Uint8Array): ProjectAccount {
  checkDiscriminator(data, ACCOUNT_DISCRIMINATORS.Project, "Project");
  const r = new Reader(data.subarray(8));
  return {
    projectId: r.u64(),
    creator: r.pubkey(),
    name: r.string(),
    descriptionUri: r.string(),
    locationLabel: r.string(),
    capacityKw: r.optionU64(),
    energyKwhDeclared: r.optionU64(),
    status: PROJECT_STATUS[r.u8()] ?? ("unknown" as ProjectStatus),
    createdAt: r.i64(),
    updatedAt: r.i64(),
    evidenceCount: r.u32(),
    bump: r.u8(),
    totalSupply: r.u64(),
    minted: r.u64(),
    minPurchase: r.u64(),
    priceLamports: r.u64(),
    salesBalance: r.u64(),
    totalRevenue: r.u64(),
    rewardPerToken: r.u128(),
  };
}

export function decodeEvidence(data: Uint8Array): EvidenceAccount {
  checkDiscriminator(data, ACCOUNT_DISCRIMINATORS.Evidence, "Evidence");
  const r = new Reader(data.subarray(8));
  return {
    project: r.pubkey(),
    evidenceId: r.u64(),
    submitter: r.pubkey(),
    sha256Hex: bytesToHex(r.bytes(32)),
    uri: r.string(),
    evidenceType: EVIDENCE_TYPE[r.u8()] ?? "other",
    issuerLabel: r.string(),
    issuedAt: r.optionI64(),
    committedAt: r.i64(),
    version: r.u32(),
    supersedes: r.optionPubkey(),
    status: EVIDENCE_STATUS[r.u8()] ?? "committed",
    bump: r.u8(),
  };
}

// ---------------------------------------------------------------------------
// base58 (for pubkey rendering; @solana/kit `address()` accepts base58 strings)
// ---------------------------------------------------------------------------

const B58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58Encode(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  const digits: number[] = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) { digits.push(carry % 58); carry = (carry / 58) | 0; }
  }
  let out = "";
  for (const byte of bytes) { if (byte === 0) out += "1"; else break; }
  for (let i = digits.length - 1; i >= 0; i--) out += B58_ALPHABET[digits[i]];
  return out;
}

export interface ParticipationAccount {
  project: Address;
  holder: Address;
  tokenBalance: bigint;
  rewardCheckpoint: bigint;
  pendingClaim: bigint;
  totalClaimed: bigint;
  bump: number;
}

export function decodeParticipation(data: Uint8Array): ParticipationAccount {
  checkDiscriminator(data, ACCOUNT_DISCRIMINATORS.Participation, "Participation");
  const r = new Reader(data.subarray(8));
  return {
    project: r.pubkey(),
    holder: r.pubkey(),
    tokenBalance: r.u64(),
    rewardCheckpoint: r.u128(),
    pendingClaim: r.u64(),
    totalClaimed: r.u64(),
    bump: r.u8(),
  };
}
