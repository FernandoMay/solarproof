// Seed a live Solana Devnet program with a demo project + real evidence commitment.
// Uses @solarproof/solana (no @coral-xyz/anchor). Writes a reproducible evidence pack.
//
// Usage:
//   PROGRAM_ID=... RPC_URL=https://api.devnet.solana.com WALLET_PATH=~/.config/solana/id.json \
//     node scripts/devnet-seed.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  createSolanaRpc, address, createKeyPairFromBytes, createSignerFromKeyPair,
  createTransactionMessage, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstruction, signTransactionMessageWithSigners, getBase64EncodedWireTransaction,
  pipe, getSignatureFromTransaction,
} from "@solana/kit";
import {
  encodeInitialize, encodeCreateProject, encodeCommitEvidence,
  findConfigPda, findProjectPda, findEvidencePda, decodeProtocolConfig, decodeProject, decodeEvidence, fetchAccountData,
  explorerTxUrl, explorerAddressUrl,
} from "@solarproof/solana";

const RPC_URL = process.env.RPC_URL || "https://api.devnet.solana.com";
const PROGRAM_ID = address(process.env.PROGRAM_ID || "BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");
const WALLET_PATH = (process.env.WALLET_PATH || `${process.env.HOME}/.config/solana/id.json`).replace(/^~/, process.env.HOME);
const CLUSTER = "devnet";
const OUT_DIR = process.env.OUT_DIR || "evidence/devnet";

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
    await new Promise((r) => setTimeout(r, 750));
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
  console.log("✓", label, sig, "slot", slot);
  return { signature: sig, slot };
}

const records = { cluster: CLUSTER, rpcUrl: RPC_URL, programId: PROGRAM_ID, admin: signer.address, transactions: [] };

// artifact digest (exact bytes)
const artifactPath = process.env.ARTIFACT_PATH || "evidence/devnet/samples/solarproof-generation-report.md";
const artifactBytes = readFileSync(artifactPath);
const digest = new Uint8Array(createHash("sha256").update(artifactBytes).digest());
const digestHex = Buffer.from(digest).toString("hex");

// 1. initialize (tolerate already-initialized)
const [configPda] = await findConfigPda(PROGRAM_ID);
let initRec = null;
try {
  initRec = await send([await encodeInitialize({ admin: signer.address, programId: PROGRAM_ID })], "initialize");
} catch (e) { console.log("… initialize skipped (already initialized?)", String(e).slice(0, 60)); }
if (initRec) records.transactions.push({ name: "initialize", ...initRec, account: configPda });

let cfg = decodeProtocolConfig((await fetchAccountData(rpc, configPda)).data);

// 2. create_project
const projectId = cfg.projectCount;
const [projectPda] = await findProjectPda(PROGRAM_ID, projectId);
const createRec = await send(
  [await encodeCreateProject({ creator: signer.address, programId: PROGRAM_ID, projectId, name: "SolarProof Devnet Demo", locationLabel: "Lima, Peru", capacityKw: 250n, descriptionUri: "", totalSupply: 1000n, priceLamports: 100000000n, minPurchase: 1n })],
  "create_project",
);
records.transactions.push({ name: "create_project", ...createRec, account: projectPda });

// 3. commit_evidence
const evidenceId = 0n;
const [evidencePda] = await findEvidencePda(PROGRAM_ID, projectPda, evidenceId);
const evUri = process.env.EVIDENCE_URI || `https://github.com/FernandoMay/solarproof/raw/solarproof-foundation/${artifactPath}`;
const commitRec = await send(
  [await encodeCommitEvidence({
    submitter: signer.address, programId: PROGRAM_ID, project: projectPda, evidenceId, sha256: digest,
    uri: evUri, evidenceType: "generation_report", issuerLabel: "SolarProof demo", issuedAt: null, version: 1,
  })],
  "commit_evidence",
);
records.transactions.push({ name: "commit_evidence", ...commitRec, account: evidencePda, digestHex });

// snapshots
const configSnap = decodeProtocolConfig((await fetchAccountData(rpc, configPda)).data);
const projectSnap = decodeProject((await fetchAccountData(rpc, projectPda)).data);
const evidenceSnap = decodeEvidence((await fetchAccountData(rpc, evidencePda)).data);

records.programId = PROGRAM_ID;
records.explorer = {
  program: explorerAddressUrl(PROGRAM_ID, CLUSTER),
  config: explorerAddressUrl(configPda, CLUSTER),
  project: explorerAddressUrl(projectPda, CLUSTER),
  evidence: explorerAddressUrl(evidencePda, CLUSTER),
  transactions: records.transactions.map((t) => explorerTxUrl(t.signature, CLUSTER)),
};

const serializable = (v) => JSON.parse(JSON.stringify(v, (_k, val) => typeof val === "bigint" ? val.toString() : val));

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(`${OUT_DIR}/deployment.json`, JSON.stringify(serializable({
  cluster: CLUSTER, rpcUrl: RPC_URL, programId: PROGRAM_ID, protocolVersion: configSnap.version,
  upgradeAuthority: signer.address, configPda, admin: configSnap.admin, paused: configSnap.paused, projectCount: configSnap.projectCount.toString(),
  artifactPath, evidenceUri: evUri, evidenceSha256Hex: digestHex, generatedAt: new Date().toISOString(),
}), null, 2) + "\n");
writeFileSync(`${OUT_DIR}/transactions.json`, JSON.stringify(serializable(records), null, 2) + "\n");
writeFileSync(`${OUT_DIR}/account-snapshots.json`, JSON.stringify(serializable({
  protocolConfig: { publicKey: configPda, ...configSnap },
  project: { publicKey: projectPda, ...projectSnap },
  evidence: { publicKey: evidencePda, ...evidenceSnap },
  capturedAt: new Date().toISOString(),
}), null, 2) + "\n");

// human-readable markdown
let md = `# Solana Devnet — SolarProof evidence pack

Generated ${new Date().toISOString()} · cluster **${CLUSTER}** · NOT mainnet.

## Program
- Program ID: \`${PROGRAM_ID}\`
- Upgrade authority: \`${signer.address}\`
- Explorer: ${explorerAddressUrl(PROGRAM_ID, CLUSTER)}

## Transactions
`;
for (const t of records.transactions) {
  md += `- **${t.name}** \`${t.signature}\` · slot ${t.slot.toString()} · [explorer](${explorerTxUrl(t.signature, CLUSTER)})${t.digestHex ? ` · sha256 \`${t.digestHex}\`` : ""}\n`;
}
md += `
## Accounts
- ProtocolConfig \`${configPda}\` (${explorerAddressUrl(configPda, CLUSTER)})
- Project \`${projectPda}\` (${explorerAddressUrl(projectPda, CLUSTER)})
- Evidence \`${evidencePda}\` (${explorerAddressUrl(evidencePda, CLUSTER)})

## Evidence integrity
- Artifact: \`${artifactPath}\`
- Committed sha256 (exact bytes): \`${digestHex}\`
- Recompute: \`sha256sum ${artifactPath}\`

## Honest boundary
Devnet demonstration. A committed hash proves file integrity against an on-chain commitment,
not physical installation, document authenticity, accurate energy figures, legal title, or returns.
`;
writeFileSync(`${OUT_DIR}/transactions.md`, md);

console.log("\nEvidence pack written to", OUT_DIR);
console.log("digest", digestHex);
