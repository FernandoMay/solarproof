import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { Badge, Btn, Card, KV, Notice, C } from "../components/ui";
import { verifyEvidence, sha256Hex, type VerifyResult } from "@solarproof/evidence";
import { fetchAccountData, findEvidencePda, decodeEvidence, type EvidenceAccount } from "@solarproof/solana";
import { address } from "@solana/kit";
import { PROGRAM_ID, getRpc, CLUSTER } from "../config";
import { base64ToBytes } from "../lib/crypto";
import { explorerAddressUrl, explorerTxUrl } from "@solarproof/solana";

type State = { kind: "loading" } | { kind: "ok"; e: EvidenceAccount & { publicKey: string } } | { kind: "error"; error: string } | { kind: "not_found" };

export function EvidenceScreen({ project, evidenceId, onBack }: { project: string; evidenceId: bigint; onBack: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);
  const [pickedBytes, setPickedBytes] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [pda] = await findEvidencePda(PROGRAM_ID, address(project), evidenceId);
        const acct = await fetchAccountData(getRpc(), pda);
        if (cancelled) return;
        if (!acct) { setState({ kind: "not_found" }); return; }
        setState({ kind: "ok", e: { ...decodeEvidence(acct.data), publicKey: pda as string } });
      } catch (e) { if (!cancelled) setState({ kind: "error", error: e instanceof Error ? e.message : String(e) }); }
    })();
    return () => { cancelled = true; };
  }, [project, evidenceId]);

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
    setPickedBytes(base64ToBytes(b64)); setPickedName(asset.name ?? "file"); setResult(null);
  }

  async function runVerify(e: EvidenceAccount) {
    setBusy(true);
    try {
      const r = await verifyEvidence({
        committed: { sha256Hex: e.sha256Hex, status: e.status },
        fetchArtifact: async () => {
          if (pickedBytes) return pickedBytes;
          if (e.uri.startsWith("https://")) { const res = await fetch(e.uri); if (!res.ok) return null; return new Uint8Array(await res.arrayBuffer()); }
          return null;
        },
      });
      setResult(r);
    } finally { setBusy(false); }
  }

  return (
    <View>
      <Btn label="← Back" ghost onPress={onBack} />
      {state.kind === "loading" && <Text style={s.muted}>Loading…</Text>}
      {state.kind === "not_found" && <Notice>Evidence not found.</Notice>}
      {state.kind === "error" && <Notice danger>{state.error}</Notice>}
      {state.kind === "ok" && (
        <>
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={s.h1}>Evidence #{state.e.evidenceId.toString()} · v{state.e.version}</Text>
              <Badge label={state.e.status} kind={state.e.status === "committed" ? "ok" : state.e.status === "revoked" ? "bad" : "warn"} />
            </View>
            <KV k="Type" v={state.e.evidenceType.replace(/_/g, " ")} />
            <KV k="Issuer (self-declared)" v={state.e.issuerLabel || "Unknown"} />
            <KV k="Submitter" v={state.e.submitter} />
            <KV k="Committed at" v={formatTs(state.e.committedAt)} />
            <KV k="Confidence" v="Creator-submitted · not independently attested" />
            <Text style={s.label}>SHA-256 committed on-chain</Text>
            <Text style={s.mono}>{state.e.sha256Hex}</Text>
            {state.e.uri ? <Text style={s.mono} numberOfLines={1}>uri: {state.e.uri}</Text> : null}
            <Btn label="Open on Solana Explorer" ghost onPress={() => void openUrl(explorerAddressUrl(state.e.publicKey, CLUSTER))} />
          </Card>

          <Text style={s.h2}>Verify integrity on this device</Text>
          <Btn label={pickedName ? `Picked: ${pickedName}` : "Pick exact evidence file"} ghost onPress={() => void pickFile()} />
          <Btn label={busy ? "Verifying…" : "Verify"} disabled={busy} onPress={() => void runVerify(state.e)} />

          {result && (
            <Notice danger={result.status !== "MATCH"}>
              <Text style={s.result}>{result.status}</Text>
              {result.status === "MATCH" && <Text style={s.muted}>{result.caveat}</Text>}
              {result.expectedDigest && <Text style={s.mono} numberOfLines={1}>expected: {result.expectedDigest}</Text>}
              {result.actualDigest && <Text style={s.mono} numberOfLines={1}>actual: {result.actualDigest}</Text>}
              <Text style={s.muted}>Evidence committed on-chain ✓ · Physical asset independently verified: no</Text>
            </Notice>
          )}
          <Text style={s.muted}>Verification states: MATCH · MISMATCH · UNAVAILABLE · INVALID_METADATA · NOT_COMMITTED. MATCH = integrity only.</Text>
        </>
      )}
    </View>
  );
}

async function openUrl(url: string) {
  // expo-linking would be used in a full build; keep no-op-safe
  try { const Linking = require("react-native").Linking; await Linking.openURL(url); } catch { /* ignore */ }
}

function formatTs(unixSeconds: bigint): string {
  const n = Number(unixSeconds); if (!Number.isFinite(n) || n <= 0) return "Not provided";
  return new Date(n * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC");
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 18, fontWeight: "800", flex: 1 },
  h2: { color: C.text, fontSize: 16, fontWeight: "700", marginTop: 16, marginBottom: 4 },
  muted: { color: C.muted, fontSize: 12, marginTop: 4 },
  mono: { color: C.muted, fontSize: 11, fontFamily: "monospace", marginTop: 4 },
  label: { color: C.muted, fontSize: 11, textTransform: "uppercase", marginTop: 10 },
  result: { color: C.text, fontWeight: "800", fontSize: 15 },
});
