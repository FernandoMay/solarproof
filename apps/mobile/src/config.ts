import { address } from "@solana/kit";
import { resolveProgramId, createRpc, type SolarProofRpc } from "@solarproof/solana";
import type { SolanaCluster } from "@solarproof/protocol";

export const CLUSTER: SolanaCluster = (process.env.EXPO_PUBLIC_SOLANA_CLUSTER as SolanaCluster) || "devnet";
export const RPC_URL = process.env.EXPO_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const PROGRAM_ID = resolveProgramId(process.env.EXPO_PUBLIC_SOLARPROOF_PROGRAM_ID);

let rpc: SolarProofRpc | null = null;
export function getRpc(): SolarProofRpc {
  if (!rpc) rpc = createRpc(RPC_URL);
  return rpc;
}

export const WALLET_IDENTITY = {
  name: "NikoSun SolarProof",
  uri: "https://github.com/FernandoMay/solarproof",
  icon: "",
};

export { address };
