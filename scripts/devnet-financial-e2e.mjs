import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {
  createSolanaRpc, address, createKeyPairFromBytes, createSignerFromKeyPair,
  createTransactionMessage, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstruction, signTransactionMessageWithSigners, getBase64EncodedWireTransaction,
  pipe, getSignatureFromTransaction,
} from "@solana/kit";
import {
  encodeCreateProject, encodePurchase, encodeDepositRevenue, encodeClaimRevenue, encodeWithdrawSales,
  findConfigPda, findProjectPda, findParticipationPda, findVaultPda,
  decodeProject, decodeParticipation, fetchAccountData,
  explorerTxUrl, explorerAddressUrl,
} from "@solarproof/solana";

const RPC_URL = process.env.RPC_URL || "https://api.devnet.solana.com";
const PROGRAM_ID = address(process.env.PROGRAM_ID || "BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");
const WALLET_PATH = (process.env.WALLET_PATH || `${process.env.HOME}/.config/solana/id.json`).replace(/^~/, process.env.HOME);
const CLUSTER = "devnet";
const OUT_DIR = "evidence/devnet";

const secret = Uint8Array.from(JSON.parse(readFileSync(WALLET_PATH, "utf8")));
const signer = await createSignerFromKeyPair(await createKeyPairFromBytes(secret));
const rpc = createSolanaRpc(RPC_URL);

async function confirm(sig, attempts = 40) {
  for (let i = 0; i < attempts; i++) {
    const { value } = await rpc.getSignatureStatuses([sig]).send();
    const st = value[0];
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) {
      if (st.err) throw new Error("tx failed: " + JSON.stringify(st.err));
      return st.slot;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error("confirmation timeout for " + sig);
}

async function send(ixs, label) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(signer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => ixs.reduce((acc, ix) => appendTransactionMessageInstruction(ix, acc), m),
  );
  const signed = await signTransactionMessageWithSigners(msg);
  const sig = getSignatureFromTransaction(signed);
  const wire = getBase64EncodedWireTransaction(signed);
  await rpc.sendTransaction(wire, { encoding: "base64", skipPreflight: false }).send();
  const slot = await confirm(sig);
  console.log("✓", label, sig, "slot", slot.toString());
  return { signature: sig, slot: slot.toString() };
}

const records = { cluster: CLUSTER, programId: PROGRAM_ID, transactions: [], balances: {} };

// Get current project count
const [configPda] = await findConfigPda(PROGRAM_ID);
const cfgAcct = await fetchAccountData(rpc, configPda);
const { decodeProtocolConfig } = await import("@solarproof/solana");
const cfg = decodeProtocolConfig(cfgAcct.data);
const projectId = cfg.projectCount;
console.log(`\nCreating project ${projectId} for financial E2E test`);

// Create project
const [proj] = await findProjectPda(PROGRAM_ID, projectId);
await send([await encodeCreateProject({ creator: signer.address, programId: PROGRAM_ID, projectId, name: "Financial E2E Demo", locationLabel: "Lima", capacityKw: 100n, totalSupply: 1000n, priceLamports: 10000000n, minPurchase: 1n })], "create_project");

// Vault PDA (per-project)
const [vault] = await findVaultPda(PROGRAM_ID, proj);
console.log("Vault PDA:", vault);

// Purchase (5 tokens at 0.01 SOL each = 0.05 SOL)
const [participation] = await findParticipationPda(PROGRAM_ID, proj, signer.address);
await send([await encodePurchase({ buyer: signer.address, programId: PROGRAM_ID, projectId, amount: 5n })], "purchase (5 tokens)");

// Deposit revenue (0.1 SOL)
await send([await encodeDepositRevenue({ depositor: signer.address, programId: PROGRAM_ID, projectId, amount: 100000000n, energyDelta: 500n })], "deposit_revenue (0.1 SOL)");

// Claim revenue
const claimRec = await send([await encodeClaimRevenue({ holder: signer.address, programId: PROGRAM_ID, projectId })], "claim_revenue");

// Withdraw sales (0.025 SOL)
await send([await encodeWithdrawSales({ caller: signer.address, programId: PROGRAM_ID, projectId, amount: 25000000n })], "withdraw_sales (0.025 SOL)");

// Verify state
const projAcct = await fetchAccountData(rpc, proj);
const p = decodeProject(projAcct.data);
const partAcct = await fetchAccountData(rpc, participation);
const part = decodeParticipation(partAcct.data);
const vaultAcct = await fetchAccountData(rpc, vault);

console.log("\n=== FINANCIAL STATE ===");
console.log("Project:", p.name);
console.log("  minted:", p.minted.toString(), "/", p.totalSupply.toString());
console.log("  sales_balance:", p.salesBalance.toString(), "lamports");
console.log("  total_revenue:", p.totalRevenue.toString(), "lamports");
console.log("  reward_per_token:", p.rewardPerToken.toString());
console.log("  energy:", p.energyKwhDeclared?.toString());
console.log("Participation:", part.holder);
console.log("  token_balance:", part.tokenBalance.toString());
console.log("  pending_claim:", part.pendingClaim.toString());
console.log("  total_claimed:", part.totalClaimed.toString());
console.log("Vault balance:", vaultAcct ? vaultAcct.lamports.toString() : "0");

records.balances = {
  minted: p.minted.toString(),
  salesBalance: p.salesBalance.toString(),
  totalRevenue: p.totalRevenue.toString(),
  tokenBalance: part.tokenBalance.toString(),
  pendingClaim: part.pendingClaim.toString(),
  totalClaimed: part.totalClaimed.toString(),
  vaultBalance: vaultAcct ? vaultAcct.lamports.toString() : "0",
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/financial-e2e.json`, JSON.stringify(records, null, 2) + "\n");
console.log("\nFinancial E2E complete. Records saved to", `${OUT_DIR}/financial-e2e.json`);
