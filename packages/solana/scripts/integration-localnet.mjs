// Integration check: drive the on-chain program using @solarproof/solana encoders
// (no @coral-xyz/anchor) against a local validator with `solarproof` deployed.
// Usage: node scripts/integration-localnet.mjs
// Requires: ANCHOR_PROVIDER_URL or RPC_URL, PROGRAM_ID, WALLET keypair file (funded).
import { readFileSync } from "node:fs";
import {
  createSolanaRpc, address, createKeyPairFromBytes, createSignerFromKeyPair,
  createTransactionMessage, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstruction, signTransactionMessageWithSigners, getBase64EncodedWireTransaction,
  pipe, getSignatureFromTransaction,
} from "@solana/kit";
import {
  encodeInitialize, encodeCreateProject, encodeCommitEvidence, encodeRevokeEvidence, encodeSetPaused,
  findConfigPda, findProjectPda, findEvidencePda, decodeProtocolConfig, decodeProject, decodeEvidence, fetchAccountData,
} from "../dist/index.js";
import { createHash } from "node:crypto";

const RPC_URL = process.env.RPC_URL || process.env.ANCHOR_PROVIDER_URL || "http://127.0.0.1:8899";
const PROGRAM_ID = address(process.env.PROGRAM_ID || "BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");
const WALLET_PATH = process.env.WALLET_PATH || `${process.env.HOME}/.config/solana/id.json`;

const secret = Uint8Array.from(JSON.parse(readFileSync(WALLET_PATH, "utf8")));
const keyPair = await createKeyPairFromBytes(secret);
const signer = await createSignerFromKeyPair(keyPair);
const rpc = createSolanaRpc(RPC_URL);

async function confirm(sig, attempts = 30) {
  for (let i = 0; i < attempts; i++) {
    const { value } = await rpc.getSignatureStatuses([sig]).send();
    const st = value[0];
    if (st && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) {
      if (st.err) throw new Error("tx failed: " + JSON.stringify(st.err));
      return;
    }
    await new Promise((r) => setTimeout(r, 500));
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
  await confirm(sig);
  console.log("✓", label, sig);
  return sig;
}

const sha256 = (s) => new Uint8Array(createHash("sha256").update(s).digest());

// 1. initialize (tolerate already-initialized)
const [configPda] = await findConfigPda(PROGRAM_ID);
try {
  await send([await encodeInitialize({ admin: signer.address, programId: PROGRAM_ID })], "initialize");
} catch (e) {
  console.log("… initialize skipped/failed:", String(e).slice(0, 80));
}
let cfg = decodeProtocolConfig((await fetchAccountData(rpc, configPda)).data);
console.log("config:", { admin: cfg.admin, paused: cfg.paused, version: cfg.version, projectCount: String(cfg.projectCount) });

// 2. create_project
const projectId = cfg.projectCount;
const [projectPda] = await findProjectPda(PROGRAM_ID, projectId);
await send(
  [await encodeCreateProject({ creator: signer.address, programId: PROGRAM_ID, projectId, name: "SolarProof Localnet Demo", locationLabel: "Localnet", capacityKw: 250n })],
  "create_project",
);
cfg = decodeProtocolConfig((await fetchAccountData(rpc, configPda)).data);
let project = decodeProject((await fetchAccountData(rpc, projectPda)).data);
console.log("project:", { id: String(project.projectId), name: project.name, status: project.status, capacityKw: String(project.capacityKw), count: cfg.projectCount });
if (project.name !== "SolarProof Localnet Demo") throw new Error("project name mismatch");
if (cfg.projectCount !== projectId + 1n) throw new Error("project_count not incremented");

// 3. commit_evidence
const digest = sha256("SolarProof localnet evidence artifact");
const evidenceId = 0n;
const [evidencePda] = await findEvidencePda(PROGRAM_ID, projectPda, evidenceId);
await send(
  [await encodeCommitEvidence({ submitter: signer.address, programId: PROGRAM_ID, project: projectPda, evidenceId, sha256: digest, uri: "https://example.org/localnet.pdf", evidenceType: "generation_report", issuerLabel: "SolarProof test", version: 1 })],
  "commit_evidence",
);
const ev = decodeEvidence((await fetchAccountData(rpc, evidencePda)).data);
console.log("evidence:", { id: String(ev.evidenceId), sha256Hex: ev.sha256Hex, status: ev.status, version: ev.version, type: ev.evidenceType });
const hex = Buffer.from(digest).toString("hex");
if (ev.sha256Hex !== hex) throw new Error(`digest mismatch ${ev.sha256Hex} != ${hex}`);
project = decodeProject((await fetchAccountData(rpc, projectPda)).data);
if (project.evidenceCount !== 1) throw new Error("evidence_count not incremented");

// 4. revoke_evidence
await send([await encodeRevokeEvidence({ authority: signer.address, programId: PROGRAM_ID, project: projectPda, evidenceId, reasonCode: 1 })], "revoke_evidence");
const ev2 = decodeEvidence((await fetchAccountData(rpc, evidencePda)).data);
if (ev2.status !== "revoked") throw new Error("evidence not revoked");
if (ev2.sha256Hex !== hex) throw new Error("digest not preserved after revoke");

// 5. set_paused + blocked create + unpause
await send([await encodeSetPaused({ admin: signer.address, programId: PROGRAM_ID, paused: true })], "set_paused(true)");
let blocked = false;
try {
  const [p1] = await findProjectPda(PROGRAM_ID, cfg.projectCount);
  await send([await encodeCreateProject({ creator: signer.address, programId: PROGRAM_ID, projectId: cfg.projectCount, name: "X" })], "create while paused");
} catch { blocked = true; }
if (!blocked) throw new Error("create_project should be blocked while paused");
await send([await encodeSetPaused({ admin: signer.address, programId: PROGRAM_ID, paused: false })], "set_paused(false)");

console.log("\nALL INTEGRATION CHECKS PASSED");
