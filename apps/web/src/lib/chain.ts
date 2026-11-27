import type { Address } from "@solana/kit";
import { address } from "@solana/kit";
import {
  findConfigPda, findProjectPda, findEvidencePda, fetchAccountData,
  decodeProtocolConfig, decodeProject, decodeEvidence,
  explorerAddressUrl, explorerTxUrl,
  type ProjectAccount, type EvidenceAccount, type ProtocolConfigAccount,
} from "@solarproof/solana";
import type { SolanaCluster } from "@solarproof/protocol";
import { PROGRAM_ID, CLUSTER, getRpc } from "../config.js";

export type LoadState<T> =
  | { kind: "loading" }
  | { kind: "ok"; data: T; slot?: bigint }
  | { kind: "not_found" }
  | { kind: "unavailable"; error: string };

export function addressExplorer(addr: string, cluster: SolanaCluster = CLUSTER): string {
  return explorerAddressUrl(addr, cluster);
}
export function txExplorer(sig: string, cluster: SolanaCluster = CLUSTER): string {
  return explorerTxUrl(sig, cluster);
}

export async function loadProtocolConfig(): Promise<LoadState<ProtocolConfigAccount>> {
  try {
    const rpc = getRpc();
    const [pda] = await findConfigPda(PROGRAM_ID);
    const acct = await fetchAccountData(rpc, pda);
    if (!acct) return { kind: "not_found" };
    return { kind: "ok", data: decodeProtocolConfig(acct.data), slot: acct.slot };
  } catch (e) {
    return { kind: "unavailable", error: errMsg(e) };
  }
}

export async function loadProject(projectId: bigint): Promise<LoadState<ProjectAccount & { publicKey: string }>> {
  try {
    const rpc = getRpc();
    const [pda] = await findProjectPda(PROGRAM_ID, projectId);
    const acct = await fetchAccountData(rpc, pda);
    if (!acct) return { kind: "not_found" };
    return { kind: "ok", data: { ...decodeProject(acct.data), publicKey: pda }, slot: acct.slot };
  } catch (e) {
    return { kind: "unavailable", error: errMsg(e) };
  }
}

export async function loadEvidence(project: string, evidenceId: bigint): Promise<LoadState<EvidenceAccount & { publicKey: string }>> {
  try {
    const rpc = getRpc();
    const [pda] = await findEvidencePda(PROGRAM_ID, address(project), evidenceId);
    const acct = await fetchAccountData(rpc, pda);
    if (!acct) return { kind: "not_found" };
    return { kind: "ok", data: { ...decodeEvidence(acct.data), publicKey: pda }, slot: acct.slot };
  } catch (e) {
    return { kind: "unavailable", error: errMsg(e) };
  }
}

/** Discover projects by scanning program accounts owned by PROGRAM_ID (filter by discriminator). */
export async function loadProjects(): Promise<LoadState<Array<ProjectAccount & { publicKey: string }>>> {
  try {
    const rpc = getRpc();
    const accounts = await rpc.getProgramAccounts(PROGRAM_ID, { encoding: "base64" }).send();
    const out: Array<ProjectAccount & { publicKey: string }> = [];
    const PROJECT_DISC = [205, 168, 189, 202, 181, 247, 142, 19];
    for (const a of accounts) {
      const dataField = a.account.data as [string, string] | string;
      const b64 = Array.isArray(dataField) ? dataField[0] : dataField;
      const bytes = base64ToBytes(b64);
      if (bytes.length < 8 || !PROJECT_DISC.every((v, i) => bytes[i] === v)) continue;
      try {
        const proj = decodeProject(bytes);
        if (proj.priceLamports === 0n) continue; /* skip old-layout projects */
        out.push({ ...proj, publicKey: a.pubkey as Address });
      } catch { /* skip non-conforming */ }
    }
    out.sort((x, y) => Number(x.projectId - y.projectId));
    return { kind: "ok", data: out };
  } catch (e) {
    return { kind: "unavailable", error: errMsg(e) };
  }
}

/** List evidence for a project by scanning program accounts. */
export async function loadEvidenceForProject(project: string): Promise<LoadState<Array<EvidenceAccount & { publicKey: string }>>> {
  try {
    const rpc = getRpc();
    const accounts = await rpc.getProgramAccounts(PROGRAM_ID, { encoding: "base64" }).send();
    const EVIDENCE_DISC = [160, 73, 93, 206, 99, 242, 62, 92];
    const out: Array<EvidenceAccount & { publicKey: string }> = [];
    for (const a of accounts) {
      const dataField = a.account.data as [string, string] | string;
      const b64 = Array.isArray(dataField) ? dataField[0] : dataField;
      const bytes = base64ToBytes(b64);
      if (bytes.length < 8 || !EVIDENCE_DISC.every((v, i) => bytes[i] === v)) continue;
      try {
        const rec = decodeEvidence(bytes);
        if (rec.project === project) out.push({ ...rec, publicKey: a.pubkey as Address });
      } catch { /* skip */ }
    }
    out.sort((x, y) => Number(x.evidenceId - y.evidenceId));
    return { kind: "ok", data: out };
  } catch (e) {
    return { kind: "unavailable", error: errMsg(e) };
  }
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export const _internal = { findConfigPda, findProjectPda, findEvidencePda };
