import { createSolanaRpc, address, type Address, type Rpc, type SolanaRpcApi } from "@solana/kit";
import { DEFAULT_DEVNET_RPC, DEFAULT_PROGRAM_ID, type SolanaCluster } from "@solarproof/protocol";

export type SolarProofRpc = Rpc<SolanaRpcApi>;

export function createRpc(url: string = DEFAULT_DEVNET_RPC): SolarProofRpc {
  return createSolanaRpc(url);
}

export function resolveProgramId(envValue?: string | null): Address {
  return address(envValue && envValue.trim().length > 0 ? envValue.trim() : DEFAULT_PROGRAM_ID);
}

/** Read an on-chain account's raw data (base64) + owner; null if not found. */
export async function fetchAccountData(
  rpc: SolarProofRpc,
  pubkey: Address,
): Promise<{ data: Uint8Array; owner: Address; lamports: bigint; slot: bigint } | null> {
  const res = await rpc.getAccountInfo(pubkey, { encoding: "base64" }).send();
  const value = res.value;
  if (!value) return null;
  const dataField = value.data as [string, string] | string;
  const b64 = Array.isArray(dataField) ? dataField[0] : dataField;
  return {
    data: base64ToBytes(b64),
    owner: value.owner,
    lamports: value.lamports,
    slot: res.context.slot,
  };
}

export function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(b64, "base64"));
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// ---------------------------------------------------------------------------
// Explorer links
// ---------------------------------------------------------------------------

export function explorerClusterParam(cluster: SolanaCluster): string {
  if (cluster === "mainnet") return "";
  if (cluster === "localnet") return "?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899";
  return `?cluster=${cluster}`;
}

export function explorerTxUrl(signature: string, cluster: SolanaCluster = "devnet"): string {
  return `https://explorer.solana.com/tx/${signature}${explorerClusterParam(cluster)}`;
}

export function explorerAddressUrl(pubkey: string, cluster: SolanaCluster = "devnet"): string {
  return `https://explorer.solana.com/address/${pubkey}${explorerClusterParam(cluster)}`;
}
