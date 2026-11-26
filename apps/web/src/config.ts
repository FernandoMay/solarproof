import { resolveProgramId, type SolarProofRpc } from "@solarproof/solana";
import { createRpc } from "@solarproof/solana";
import type { SolanaCluster } from "@solarproof/protocol";

export const CLUSTER: SolanaCluster =
  (import.meta.env.VITE_SOLANA_CLUSTER as SolanaCluster) || "devnet";
export const RPC_URL: string = import.meta.env.VITE_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const PROGRAM_ID = resolveProgramId(import.meta.env.VITE_SOLARPROOF_PROGRAM_ID);

let rpc: SolarProofRpc | null = null;
export function getRpc(): SolarProofRpc {
  if (!rpc) rpc = createRpc(RPC_URL);
  return rpc;
}
