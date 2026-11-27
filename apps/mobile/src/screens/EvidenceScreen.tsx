import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Linking } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { Badge, Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";
import { verifyEvidence, sha256Hex, type VerifyResult } from "@solarproof/evidence";
import { fetchAccountData, findEvidencePda, decodeEvidence } from "@solarproof/solana";
import { address } from "@solana/kit";
import { PROGRAM_ID, getRpc, CLUSTER } from "../config";
import { base64ToBytes } from "../lib/crypto";
import { explorerAddressUrl } from "@solarproof/solana";

type State = { kind: "loading" } | { kind: "ok"; e: ReturnType<typeof decodeEvidence> & { publicKey: string } } | { kind: "error"; error: string } | { kind: "not_found" };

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

  async function runVerify(e: ReturnType<typeof decodeEvidence>) {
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
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      {state.kind === "loading" && <Text style={s.muted}>Cargando evidencia…</Text>}
      {state.kind === "not_found" && <Notice>Evidencia no encontrada.</Notice>}
      {state.kind === "error" && <Notice danger>{state.error}</Notice>}
      {state.kind === "ok" && (
        <>
          <Card elevated>
            <View style={s.headerRow}>
              <Text style={s.title}>Evidencia #{state.e.evidenceId.toString()} · v{state.e.version}</Text>
              <Badge label={state.e.status} kind={state.e.status === "committed" ? "ok" : state.e.status === "revoked" ? "bad" : "warn"} />
            </View>
            <KV k="Tipo" v={state.e.evidenceType.replace(/_/g, " ")} />
            <KV k="Emisor (auto-declarado)" v={state.e.issuerLabel || "Desconocido"} />
            <KV k="Submitter" v={state.e.submitter} mono />
            <KV k="Comprometida" v={formatTs(state.e.committedAt)} />
            <KV k="Confianza" v="Creator-submitted · no atestiguada independientemente" />
            <View style={{ marginTop: 8 }}><Badge label="Creator-declared" kind="warn" /></View>
          </Card>

          <Card>
            <Text style={s.label}>SHA-256 comprometido on-chain</Text>
            <Text style={s.mono}>{state.e.sha256Hex}</Text>
            {state.e.uri ? <><Text style={s.label}>URI del artifact</Text><Text style={s.mono} numberOfLines={2}>{state.e.uri}</Text></> : null}
            <Btn label="Abrir en Solana Explorer" ghost onPress={() => Linking.openURL(explorerAddressUrl(state.e.publicKey, CLUSTER)).catch(() => {})} />
          </Card>

          <SectionHeader title="Verificar integridad en este dispositivo" subtitle="MATCH = integridad solamente, no certifica veracidad factual." />

          <Btn label={pickedName ? `Archivo: ${pickedName}` : "Seleccionar archivo de evidencia"} ghost onPress={() => void pickFile()} />
          <Btn label={busy ? "Verificando…" : "Verificar"} disabled={busy} onPress={() => void runVerify(state.e)} />

          {result && (
            <Notice danger={result.status !== "MATCH"} success={result.status === "MATCH"}>
              <Text style={s.resultStatus}>{result.status}</Text>
              {result.status === "MATCH" && <Text style={s.resultCaveat}>{result.caveat}</Text>}
              {result.expectedDigest && <Text style={s.mono} numberOfLines={1}>esperado: {result.expectedDigest}</Text>}
              {result.actualDigest && <Text style={s.mono} numberOfLines={1}>actual:   {result.actualDigest}</Text>}
              <Text style={s.resultFoot}>Evidencia comprometida on-chain ✓ · Activo físico verificado independientemente: no</Text>
            </Notice>
          )}
          <Text style={s.footnote}>Estados: MATCH · MISMATCH · UNAVAILABLE · INVALID_METADATA · NOT_COMMITTED</Text>
        </>
      )}
    </View>
  );
}

function formatTs(unixSeconds: bigint): string {
  const n = Number(unixSeconds); if (!Number.isFinite(n) || n <= 0) return "No proporcionada";
  return new Date(n * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC");
}

const s = StyleSheet.create({
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4, gap: 8 },
  title: { color: C.text, fontSize: 18, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", flex: 1 },
  label: { color: C.muted, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 10, fontFamily: "JetBrainsMono_500Medium" },
  mono: { color: C.textSecondary, fontSize: 12, fontFamily: "JetBrainsMono_400Regular", marginTop: 2, lineHeight: 17 },
  resultStatus: { color: C.text, fontWeight: "700", fontSize: 16, fontFamily: "SpaceGrotesk_700Bold" },
  resultCaveat: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginTop: 4, lineHeight: 17 },
  resultFoot: { color: C.muted, fontSize: 11, fontFamily: "HankenGrotesk_400Regular", marginTop: 8 },
  footnote: { color: C.mutedLight, fontSize: 10, fontFamily: "JetBrainsMono_400Regular", marginTop: 8 },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginTop: 8 },
});
