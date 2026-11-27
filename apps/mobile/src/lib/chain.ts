import type { Address } from "@solana/kit";
import { address } from "@solana/kit";
import {
  findConfigPda, findProjectPda, findEvidencePda, fetchAccountData,
  decodeProtocolConfig, decodeProject, decodeEvidence, encodeCommitEvidence, encodeCreateProject,
  type ProjectAccount, type EvidenceAccount, type ProtocolConfigAccount,
} from "@solarproof/solana";
import { PROGRAM_ID, getRpc } from "../config";

export async function loadConfig(): Promise<ProtocolConfigAccount | null> {
  const [pda] = await findConfigPda(PROGRAM_ID);
  const acct = await fetchAccountData(getRpc(), pda);
  return acct ? decodeProtocolConfig(acct.data) : null;
}

export async function loadProjects(): Promise<Array<ProjectAccount & { publicKey: string }>> {
  const accounts = await getRpc().getProgramAccounts(PROGRAM_ID, { encoding: "base64" }).send();
  const out: Array<ProjectAccount & { publicKey: string }> = [];
  for (const a of accounts) {
    const bytes = b64(Array.isArray(a.account.data) ? a.account.data[0] : (a.account.data as string));
    if (bytes.length < 8 || ![205,168,189,202,181,247,142,19].every((v,i)=>bytes[i]===v)) continue;
    try { const proj = decodeProject(bytes); if (proj.priceLamports === 0n) continue; out.push({ ...proj, publicKey: a.pubkey as string }); } catch { /* skip */ }
  }
  return out.sort((x, y) => Number(x.projectId - y.projectId));
}

export async function loadProject(projectKey: string): Promise<(ProjectAccount & { publicKey: string }) | null> {
  const acct = await fetchAccountData(getRpc(), address(projectKey));
  return acct ? { ...decodeProject(acct.data), publicKey: projectKey } : null;
}

export async function loadEvidenceForProject(projectKey: string): Promise<Array<EvidenceAccount & { publicKey: string }>> {
  const accounts = await getRpc().getProgramAccounts(PROGRAM_ID, { encoding: "base64" }).send();
  const out: Array<EvidenceAccount & { publicKey: string }> = [];
  for (const a of accounts) {
    const bytes = b64(Array.isArray(a.account.data) ? a.account.data[0] : (a.account.data as string));
    if (bytes.length < 8 || ![160,73,93,206,99,242,62,92].every((v,i)=>bytes[i]===v)) continue;
    try { const rec = decodeEvidence(bytes); if (rec.project === projectKey) out.push({ ...rec, publicKey: a.pubkey as string }); } catch { /* skip */ }
  }
  return out.sort((x, y) => Number(x.evidenceId - y.evidenceId));
}

/** Build the commit_evidence instruction for a connected wallet to sign. */
export async function buildPurchaseInstruction(args: { buyer: any; programId: any; projectId: bigint | number; amount: bigint | number }) {
  const { encodePurchase } = await import("@solarproof/solana");
  return encodePurchase({ buyer: args.buyer, programId: args.programId, projectId: args.projectId, amount: args.amount });
}

export async function buildCommitEvidenceInstruction(args: {
  submitter: Address; project: string; evidenceId: bigint; sha256: Uint8Array;
  uri?: string; evidenceType: "installation_report"|"generation_report"|"maintenance_report"|"ownership_document"|"other";
  issuerLabel?: string; issuedAt?: bigint | null; version?: number; supersededEvidence?: Address | null;
}) {
  return encodeCommitEvidence({ ...args, project: address(args.project), programId: PROGRAM_ID });
}

export async function buildCreateProjectInstruction(args: {
  creator: Address; projectId: bigint | number; name: string; descriptionUri?: string; locationLabel?: string; capacityKw?: bigint | number | null;
  totalSupply?: bigint | number; priceLamports?: bigint | number; minPurchase?: bigint | number;
}) {
  return encodeCreateProject({ ...args, programId: PROGRAM_ID });
}

export async function buildDepositRevenueInstruction(args: { depositor: any; programId: any; projectId: bigint | number; amount: bigint | number; energyDelta?: bigint | number }) {
  const { encodeDepositRevenue } = await import("@solarproof/solana");
  return encodeDepositRevenue({ depositor: args.depositor, programId: args.programId, projectId: args.projectId, amount: args.amount, energyDelta: args.energyDelta ?? 0n });
}
export async function buildWithdrawSalesInstruction(args: { caller: any; programId: any; projectId: bigint | number; amount: bigint | number }) {
  const { encodeWithdrawSales } = await import("@solarproof/solana");
  return encodeWithdrawSales({ caller: args.caller, programId: args.programId, projectId: args.projectId, amount: args.amount });
}
export async function buildUpdateEnergyInstruction(args: { caller: any; programId: any; projectId: bigint | number; energyDelta: bigint | number }) {
  const { encodeUpdateEnergy } = await import("@solarproof/solana");
  return encodeUpdateEnergy({ caller: args.caller, programId: args.programId, projectId: args.projectId, energyDelta: args.energyDelta });
}
export async function confirmSignature(signature: string, attempts = 30): Promise<"confirmed" | "finalized" | "failed" | "unknown"> {
  const rpc = getRpc();
  for (let i = 0; i < attempts; i++) {
    try {
      const { value } = await rpc.getSignatureStatuses([signature as any]).send();
      const st = value[0];
      if (st) {
        if (st.err) return "failed";
        if (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized") return st.confirmationStatus;
      }
    } catch { /* keep polling */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  // never blindly resubmit; caller must reconcile
  return "unknown";
}

export function b64(s: string): Uint8Array {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const clean = s.replace(/[^A-Za-z0-9+/=]/g, ""); const out: number[] = []; let buffer = 0, bits = 0;
  for (const ch of clean) { if (ch==="=") break; const idx=chars.indexOf(ch); if(idx<0) continue; buffer=(buffer<<6)|idx; bits+=6; if(bits>=8){bits-=8;out.push((buffer>>bits)&0xff);} }
  return new Uint8Array(out);
}
