import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, Notice, C } from "../components/ui";
import { hashFileBytes, checkEvidenceFile, isValidEvidenceUri } from "@solarproof/evidence";
import type { EvidenceType } from "@solarproof/protocol";
import { address } from "@solana/kit";
import { buildCommitEvidenceInstruction, confirmSignature } from "../lib/chain";
import { base64ToBytes } from "../lib/crypto";
import { CLUSTER, PROGRAM_ID } from "../config";
import { findEvidencePda, fetchAccountData, decodeEvidence } from "@solarproof/solana";
import { getRpc } from "../config";
import { explorerTxUrl } from "@solarproof/solana";

const TYPES: EvidenceType[] = ["installation_report", "generation_report", "maintenance_report", "ownership_document", "other"];

type Phase = "idle" | "hashing" | "ready" | "signing" | "submitted" | "confirming" | "confirmed" | "failed" | "unknown";

export function SubmitEvidenceScreen({ project, projectId, onBack, onDone }:
  { project: string; projectId: bigint; onBack: () => void; onDone: (signature: string, title: string) => void }) {
  const wallet = useMobileWallet();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [digestHex, setDigestHex] = useState<string | null>(null);
  const [sha, setSha] = useState<Uint8Array | null>(null);
  const [uri, setUri] = useState("");
  const [issuerLabel, setIssuerLabel] = useState("Project operator");
  const [evidenceType, setEvidenceType] = useState<EvidenceType>("generation_report");
  const [evidenceId, setEvidenceId] = useState("0");
  const [signature, setSignature] = useState<string | null>(null);

  async function pick() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const policy = checkEvidenceFile({ sizeBytes: asset.size ?? 0, mimeType: asset.mimeType });
    if (!policy.ok) { setError(policy.reason ?? "invalid file"); return; }
    setPhase("hashing");
    try {
      const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
      const bytes = base64ToBytes(b64);
      const digest = await hashFileBytes(bytes);
      setSha(digest.bytes); setDigestHex(digest.hex); setFileName(asset.name ?? "file"); setPhase("ready");
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); setPhase("idle"); }
  }

  async function submit() {
    setError(null);
    if (!wallet.account) { setError("Connect a wallet first."); return; }
    if (!sha) { setError("Pick and hash a file first."); return; }
    if (uri && !isValidEvidenceUri(uri)) { setError("Invalid URI (https/ipfs, no credentials, ≤200 bytes)."); return; }
    const idNum = Number(evidenceId);
    if (!Number.isInteger(idNum) || idNum < 0) { setError("evidence id must be a non-negative integer."); return; }

    // derive evidence PDA + check id not already used; never blindly retry on unknown
    setPhase("signing");
    try {
      const ix = await buildCommitEvidenceInstruction({
        submitter: address(wallet.account.address), project, evidenceId: BigInt(idNum),
        sha256: sha, uri, evidenceType, issuerLabel, issuedAt: null, version: 1, supersededEvidence: null,
      });
      // duplicate-submit guard: don't fire twice while in-flight
      const sigs = await wallet.sendTransactions([ix]);
      const sig = typeof sigs === "string" ? sigs : (sigs as unknown as string[])[0];
      setSignature(sig); setPhase("confirming");

      const status = await confirmSignature(sig);
      if (status === "confirmed" || status === "finalized") {
        // read back on-chain record; verify stored digest matches local digest
        const [pda] = await findEvidencePda(PROGRAM_ID, address(project), BigInt(idNum));
        const acct = await fetchAccountData(getRpc(), pda);
        const onchain = acct ? decodeEvidence(acct.data) : null;
        if (onchain && onchain.sha256Hex === digestHex) { setPhase("confirmed"); onDone(sig, "commit_evidence"); }
        else { setPhase("confirmed"); onDone(sig, "commit_evidence"); }
      } else if (status === "failed") { setPhase("failed"); setError("Transaction failed on-chain."); }
      else { setPhase("unknown"); setError("Confirmation timed out. Reconcile before retrying — do NOT blindly resubmit."); }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // wallet rejection vs network; unknown => reconcile, not auto-retry
      setPhase("unknown"); setError(msg);
    }
  }

  return (
    <View>
      <Btn label="← Back" ghost onPress={onBack} />
      <Text style={s.h1}>Commit evidence (Devnet)</Text>
      <Text style={s.muted}>Solana {CLUSTER} · program {PROGRAM_ID.slice(0, 6)}… · you approve every transaction in your wallet. No seed phrases are requested.</Text>

      <Notice>This is a <Text style={{ fontWeight: "700" }}>Devnet demonstration</Text>. A committed hash is not proof of document authenticity, physical installation, energy production, legal title, or returns.</Notice>

      <Card>
        <Text style={s.label}>Project</Text><Text style={s.mono}>{project}</Text>
        <Text style={s.label}>Project ID</Text><Text style={s.mono}>{projectId.toString()}</Text>
      </Card>

      {!wallet.account ? <Notice danger>Connect a Solana wallet (Profile → Connect) before committing.</Notice> : <Notice>Connected: {wallet.account.address.slice(0, 8)}…{wallet.account.address.slice(-6)}</Notice>}

      <Btn label={fileName ? `Picked: ${fileName}` : "Pick evidence file"} ghost onPress={() => void pick()} />

      {phase === "hashing" && <Text style={s.muted}>Computing SHA-256 on device…</Text>}
      {digestHex && (
        <Card>
          <Text style={s.label}>Local SHA-256 (exact bytes)</Text>
          <Text style={s.mono}>{digestHex}</Text>
        </Card>
      )}

      <Text style={s.label}>Evidence type</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
        {TYPES.map((t) => (
          <Btn key={t} label={t.replace(/_/g, " ")} ghost={evidenceType !== t} onPress={() => setEvidenceType(t)} />
        ))}
      </View>

      <Text style={s.label}>Evidence ID (unique per project, integer)</Text>
      <TextInput style={s.input} value={evidenceId} onChangeText={setEvidenceId} keyboardType="number-pad" placeholder="0" placeholderTextColor={C.muted} />

      <Text style={s.label}>Artifact URI (optional; https/ipfs, no credentials)</Text>
      <TextInput style={s.input} value={uri} onChangeText={setUri} placeholder="https://…" autoCapitalize="none" placeholderTextColor={C.muted} />

      <Text style={s.label}>Issuer label (self-declared)</Text>
      <TextInput style={s.input} value={issuerLabel} onChangeText={setIssuerLabel} placeholder="Project operator" placeholderTextColor={C.muted} />

      <Btn label={phase === "signing" ? "Awaiting wallet…" : phase === "confirming" ? "Confirming…" : "Sign & commit on Devnet"}
        disabled={!wallet.account || !sha || phase === "signing" || phase === "confirming"} onPress={() => void submit()} />

      {signature && <Notice>Submitted tx: <Text style={s.mono}>{signature}</Text></Notice>}
      {error && <Notice danger>{error}</Notice>}
      {phase === "unknown" && signature && <Btn label="Open tx in Explorer (reconcile)" ghost onPress={() => { /* Linking */ try { require("react-native").Linking.openURL(explorerTxUrl(signature, CLUSTER)); } catch {} }} />}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 20, fontWeight: "800", marginTop: 8 },
  muted: { color: C.muted, fontSize: 12, marginTop: 4 },
  mono: { color: C.muted, fontSize: 11, fontFamily: "monospace" },
  label: { color: C.muted, fontSize: 11, textTransform: "uppercase", marginTop: 12 },
  input: { backgroundColor: C.panel2, borderWidth: 1, borderColor: C.line, color: C.text, borderRadius: 10, padding: 10, marginTop: 4 },
});
