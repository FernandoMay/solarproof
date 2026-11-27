import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput, Linking, TouchableOpacity } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";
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
  const [issuerLabel, setIssuerLabel] = useState("Operador del proyecto");
  const [evidenceType, setEvidenceType] = useState<EvidenceType>("generation_report");
  const [evidenceId, setEvidenceId] = useState("0");
  const [signature, setSignature] = useState<string | null>(null);

  async function pick() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    const policy = checkEvidenceFile({ sizeBytes: asset.size ?? 0, mimeType: asset.mimeType });
    if (!policy.ok) { setError(policy.reason ?? "archivo inválido"); return; }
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
    if (!wallet.account) { setError("Conecta una wallet primero."); return; }
    if (!sha) { setError("Selecciona y hashea un archivo primero."); return; }
    if (uri && !isValidEvidenceUri(uri)) { setError("URI inválida (https/ipfs, sin credenciales, ≤200 bytes)."); return; }
    const idNum = Number(evidenceId);
    if (!Number.isInteger(idNum) || idNum < 0) { setError("Evidence ID debe ser un entero no negativo."); return; }

    setPhase("signing");
    try {
      const ix = await buildCommitEvidenceInstruction({
        submitter: address(wallet.account.address), project, evidenceId: BigInt(idNum),
        sha256: sha, uri, evidenceType, issuerLabel, issuedAt: null, version: 1, supersededEvidence: null,
      });
      const sigs = await wallet.sendTransactions([ix]);
      const sig = typeof sigs === "string" ? sigs : (sigs as unknown as string[])[0];
      setSignature(sig); setPhase("confirming");

      const status = await confirmSignature(sig);
      if (status === "confirmed" || status === "finalized") {
        const [pda] = await findEvidencePda(PROGRAM_ID, address(project), BigInt(idNum));
        const acct = await fetchAccountData(getRpc(), pda);
        const onchain = acct ? decodeEvidence(acct.data) : null;
        if (onchain && onchain.sha256Hex === digestHex) { setPhase("confirmed"); onDone(sig, "commit_evidence"); }
        else { setPhase("confirmed"); onDone(sig, "commit_evidence"); }
      } else if (status === "failed") { setPhase("failed"); setError("La transacción falló on-chain."); }
      else { setPhase("unknown"); setError("Confirmación agotada. Reconcilia antes de reintentar — NO reenvíes a ciegas."); }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setPhase("unknown"); setError(msg);
    }
  }

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Text style={s.h1}>Comprometer evidencia (Devnet)</Text>
      <Text style={s.sub}>Solana {CLUSTER} · programa {PROGRAM_ID.slice(0, 8)}… · apruebas cada transacción en tu wallet. No se solicitan seed phrases.</Text>

      <Notice>Esto es una <Text style={{ fontWeight: "700" }}>demostración en Devnet</Text>. Un hash comprometido no es prueba de autenticidad del documento, instalación física, producción de energía, título legal ni rendimientos.</Notice>

      <Card>
        <KV k="Proyecto" v={project} mono />
        <KV k="Project ID" v={projectId.toString()} />
      </Card>

      {!wallet.account ? <Notice danger>Conecta una wallet Solana (Profile → Conectar) antes de comprometer.</Notice> : <Notice success>Conectada: {wallet.account.address.slice(0, 8)}…{wallet.account.address.slice(-6)}</Notice>}

      <Btn label={fileName ? `Seleccionado: ${fileName}` : "Seleccionar archivo de evidencia"} ghost onPress={() => void pick()} />

      {phase === "hashing" && <Text style={s.muted}>Calculando SHA-256 en el dispositivo…</Text>}
      {digestHex && (
        <Card>
          <Text style={s.label}>SHA-256 local (bytes exactos)</Text>
          <Text style={s.mono}>{digestHex}</Text>
        </Card>
      )}

      <SectionHeader title="Tipo de evidencia" />
      <View style={s.typeRow}>
        {TYPES.map((t) => (
          <TouchableOpacity key={t} style={[s.typeBtn, evidenceType === t && s.typeBtnActive]} onPress={() => setEvidenceType(t)}>
            <Text style={[s.typeBtnText, evidenceType === t && s.typeBtnTextActive]}>{t.replace(/_/g, " ")}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={s.label}>Evidence ID (único por proyecto, entero)</Text>
      <TextInput style={s.input} value={evidenceId} onChangeText={setEvidenceId} keyboardType="number-pad" placeholder="0" placeholderTextColor={C.mutedLight} />

      <Text style={s.label}>URI del artifact (opcional; https/ipfs, sin credenciales)</Text>
      <TextInput style={s.input} value={uri} onChangeText={setUri} placeholder="https://…" autoCapitalize="none" placeholderTextColor={C.mutedLight} />

      <Text style={s.label}>Etiqueta del emisor (auto-declarada)</Text>
      <TextInput style={s.input} value={issuerLabel} onChangeText={setIssuerLabel} placeholder="Operador del proyecto" placeholderTextColor={C.mutedLight} />

      <Btn label={phase === "signing" ? "Esperando wallet…" : phase === "confirming" ? "Confirmando…" : "Firmar y comprometer en Devnet"}
        disabled={!wallet.account || !sha || phase === "signing" || phase === "confirming"} onPress={() => void submit()} />

      {signature && <Notice>Evidence committed on-chain ✓ · Physical asset independently verified: no</Notice>}
      {signature && <Text style={s.mono} numberOfLines={1}>{signature}</Text>}
      {error && <Notice danger>{error}</Notice>}
      {phase === "unknown" && signature && <Btn label="Abrir tx en Explorer (reconciliar)" ghost onPress={() => { try { Linking.openURL(explorerTxUrl(signature, CLUSTER)); } catch {} }} />}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 20, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginTop: 8, marginBottom: 4 },
  sub: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginBottom: 8, lineHeight: 17 },
  muted: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginTop: 4 },
  label: { color: C.muted, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 12, fontFamily: "JetBrainsMono_500Medium" },
  mono: { color: C.textSecondary, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
  input: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, color: C.text, borderRadius: 8, padding: 12, marginTop: 4, fontSize: 14, fontFamily: "HankenGrotesk_400Regular" },
  typeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  typeBtn: { borderWidth: 1, borderColor: C.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: C.surface },
  typeBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  typeBtnText: { fontSize: 11, color: C.textSecondary, fontFamily: "HankenGrotesk_500Medium" },
  typeBtnTextActive: { color: "#ffffff" },
});
