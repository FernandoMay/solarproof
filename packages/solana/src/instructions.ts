import { type Address, type Instruction, address } from "@solana/kit";
import {
  INSTRUCTION_DISCRIMINATORS,
  SYSTEM_PROGRAM_ID,
  MAX_NAME_LEN,
  MAX_URI_LEN,
  MAX_LOCATION_LEN,
  MAX_ISSUER_LABEL_LEN,
  type EvidenceType,
  type ProjectStatus,
} from "@solarproof/protocol";
import { BorshWriter } from "./borsh.js";
import { findConfigPda, findProjectPda, findEvidencePda } from "./pda.js";

const SYSTEM = address(SYSTEM_PROGRAM_ID);

function checkLen(s: string, max: number, label: string) {
  if (new TextEncoder().encode(s).length > max) throw new Error(`${label} too long (max ${max} bytes)`);
}

const EVIDENCE_TYPE_INDEX: Record<EvidenceType, number> = {
  installation_report: 0,
  generation_report: 1,
  maintenance_report: 2,
  ownership_document: 3,
  other: 4,
};

const PROJECT_STATUS_INDEX: Record<ProjectStatus, number> = {
  draft: 0,
  active: 1,
  paused: 2,
  archived: 3,
};

function meta(pubkey: Address, isSigner: boolean, isWritable: boolean) {
  return { address: pubkey, role: (isWritable ? (isSigner ? 3 : 1) : isSigner ? 2 : 0) as 0 | 1 | 2 | 3 };
}

function disc(name: keyof typeof INSTRUCTION_DISCRIMINATORS): Uint8Array {
  return new Uint8Array(INSTRUCTION_DISCRIMINATORS[name]);
}

/** initialize(admin) */
export async function encodeInitialize(args: { admin: Address; programId: Address }): Promise<Instruction> {
  const [config] = await findConfigPda(args.programId);
  return {
    programAddress: args.programId,
    accounts: [meta(args.admin, true, true), meta(config, false, true), meta(SYSTEM, false, false)],
    data: disc("initialize"),
  };
}

/** create_project(...) */
export async function encodeCreateProject(args: {
  creator: Address;
  programId: Address;
  projectId: bigint | number;
  name: string;
  descriptionUri?: string;
  locationLabel?: string;
  capacityKw?: bigint | number | null;
}): Promise<Instruction> {
  const { creator, programId, projectId, name, descriptionUri = "", locationLabel = "", capacityKw = null } = args;
  if (name.length === 0) throw new Error("name required");
  checkLen(name, MAX_NAME_LEN, "name");
  checkLen(descriptionUri, MAX_URI_LEN, "descriptionUri");
  checkLen(locationLabel, MAX_LOCATION_LEN, "locationLabel");

  const [config] = await findConfigPda(programId);
  const [project] = await findProjectPda(programId, projectId);
  const data = new BorshWriter()
    .bytes(disc("create_project"))
    .u64(projectId)
    .string(name)
    .string(descriptionUri)
    .string(locationLabel)
    .optionU64(capacityKw)
    .finish();

  return {
    programAddress: programId,
    accounts: [meta(creator, true, true), meta(config, false, true), meta(project, false, true), meta(SYSTEM, false, false)],
    data,
  };
}

/** update_project(...) */
export async function encodeUpdateProject(args: {
  authority: Address;
  programId: Address;
  projectId: bigint | number;
  name: string;
  descriptionUri?: string;
  locationLabel?: string;
  capacityKw?: bigint | number | null;
  energyKwhDeclared?: bigint | number | null;
  status: ProjectStatus;
}): Promise<Instruction> {
  const { authority, programId, projectId, name, descriptionUri = "", locationLabel = "", capacityKw = null, energyKwhDeclared = null, status } = args;
  checkLen(name, MAX_NAME_LEN, "name");
  checkLen(descriptionUri, MAX_URI_LEN, "descriptionUri");
  checkLen(locationLabel, MAX_LOCATION_LEN, "locationLabel");

  const [config] = await findConfigPda(programId);
  const [project] = await findProjectPda(programId, projectId);
  const data = new BorshWriter()
    .bytes(disc("update_project"))
    .string(name)
    .string(descriptionUri)
    .string(locationLabel)
    .optionU64(capacityKw)
    .optionU64(energyKwhDeclared)
    .u8(PROJECT_STATUS_INDEX[status])
    .finish();

  return {
    programAddress: programId,
    accounts: [meta(authority, true, false), meta(config, false, false), meta(project, false, true)],
    data,
  };
}

/** commit_evidence(...) */
export async function encodeCommitEvidence(args: {
  submitter: Address;
  programId: Address;
  project: Address;
  evidenceId: bigint | number;
  sha256: Uint8Array;
  uri?: string;
  evidenceType: EvidenceType;
  issuerLabel?: string;
  issuedAt?: bigint | number | null;
  version?: number;
  supersededEvidence?: Address | null;
}): Promise<Instruction> {
  const {
    submitter, programId, project, evidenceId, sha256, uri = "", evidenceType,
    issuerLabel = "", issuedAt = null, version = 1, supersededEvidence = null,
  } = args;
  if (sha256.length !== 32) throw new Error("sha256 must be exactly 32 bytes");
  checkLen(uri, MAX_URI_LEN, "uri");
  checkLen(issuerLabel, MAX_ISSUER_LABEL_LEN, "issuerLabel");
  if (version < 1) throw new Error("version must be >= 1");

  const [config] = await findConfigPda(programId);
  const [evidence] = await findEvidencePda(programId, project, evidenceId);
  const data = new BorshWriter()
    .bytes(disc("commit_evidence"))
    .u64(evidenceId)
    .bytes(sha256)
    .string(uri)
    .u8(EVIDENCE_TYPE_INDEX[evidenceType])
    .string(issuerLabel)
    .optionI64(issuedAt)
    .u32(version)
    .finish();

  // Anchor optional account convention: pass the program id itself when None.
  const supersededMeta = supersededEvidence
    ? meta(supersededEvidence, false, true)
    : meta(programId, false, false);

  return {
    programAddress: programId,
    accounts: [
      meta(submitter, true, true),
      meta(config, false, false),
      meta(project, false, true),
      meta(evidence, false, true),
      supersededMeta,
      meta(SYSTEM, false, false),
    ],
    data,
  };
}

/** revoke_evidence(reason_code) */
export async function encodeRevokeEvidence(args: {
  authority: Address;
  programId: Address;
  project: Address;
  evidenceId: bigint | number;
  reasonCode?: number;
}): Promise<Instruction> {
  const { authority, programId, project, evidenceId, reasonCode = 0 } = args;
  const [config] = await findConfigPda(programId);
  const [evidence] = await findEvidencePda(programId, project, evidenceId);
  const data = new BorshWriter().bytes(disc("revoke_evidence")).u16(reasonCode).finish();
  return {
    programAddress: programId,
    accounts: [meta(authority, true, false), meta(config, false, false), meta(project, false, false), meta(evidence, false, true)],
    data,
  };
}

/** set_paused(paused) */
export async function encodeSetPaused(args: { admin: Address; programId: Address; paused: boolean }): Promise<Instruction> {
  const { admin, programId, paused } = args;
  const [config] = await findConfigPda(programId);
  const data = new BorshWriter().bytes(disc("set_paused")).bool(paused).finish();
  return { programAddress: programId, accounts: [meta(admin, true, false), meta(config, false, true)], data };
}
