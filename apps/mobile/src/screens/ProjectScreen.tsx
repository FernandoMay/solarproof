import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Badge, Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";
import { fetchSolarIrradiance, isFirecrawlEnabled } from "../lib/firecrawl";
import { PollarMobilePayment } from "../components/PollarPayment";
import { generateProjectNarration, isElevenLabsEnabled } from "../lib/elevenlabs";
import { loadProject, loadEvidenceForProject } from "../lib/chain";
import type { ProjectAccount, EvidenceAccount } from "@solarproof/solana";

type State = { kind: "loading" } | { kind: "ok"; p: ProjectAccount & { publicKey: string }; evidence: Array<EvidenceAccount & { publicKey: string }> } | { kind: "error"; error: string } | { kind: "not_found" };

export function ProjectScreen({ projectKey, onBack, onOpenEvidence, onSubmit, onBuy, onCreator, pollarState, pollarError, onPollarDone }:
  { projectKey: string; onBack: () => void; onOpenEvidence: (project: string, evidenceId: bigint) => void; onSubmit: (project: string, projectId: bigint) => void; onBuy: (project: string, projectId: bigint) => void; onCreator: (project: string, projectId: bigint) => void; pollarState: "unconfigured" | "loading" | "ready" | "error"; pollarError: string | null; onPollarDone: (signature: string, title: string) => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [solarData, setSolarData] = useState<any>(null);
  const [narrationBase64, setNarrationBase64] = useState<string | null>(null);
  const [loadingSolar, setLoadingSolar] = useState(false);
  const [loadingNarration, setLoadingNarration] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const p = await loadProject(projectKey);
        if (cancelled) return;
        if (!p) { setState({ kind: "not_found" }); return; }
        const evidence = await loadEvidenceForProject(projectKey);
        if (!cancelled) setState({ kind: "ok", p, evidence });
      } catch (e) { if (!cancelled) setState({ kind: "error", error: e instanceof Error ? e.message : String(e) }); }
    })();
    return () => { cancelled = true; };
  }, [projectKey]);

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      {state.kind === "loading" && <Text style={s.muted}>Cargando proyecto…</Text>}
      {state.kind === "not_found" && <Notice>Proyecto no encontrado.</Notice>}
      {state.kind === "error" && <Notice danger>{state.error}</Notice>}
      {state.kind === "ok" && (
        <>
          <Card elevated>
            <View style={s.headerRow}>
              <Text style={s.title} numberOfLines={2}>{state.p.name}</Text>
              <Badge label={state.p.status} kind={state.p.status === "active" ? "ok" : "warn"} />
            </View>
            <Text style={s.location}>{state.p.locationLabel || "Ubicación no proporcionada"}</Text>
            <View style={s.divider} />
            <KV k="Project PDA" v={state.p.publicKey} mono />
            <KV k="Creator" v={state.p.creator} mono />
            <KV k="Capacidad (declarada)" v={state.p.capacityKw !== null ? `${state.p.capacityKw.toString()} kW` : "No proporcionada"} />
            <KV k="Energía (declarada)" v={state.p.energyKwhDeclared !== null ? `${state.p.energyKwhDeclared.toString()} kWh` : "No proporcionada"} />
            <KV k="Evidencia" v={String(state.p.evidenceCount)} />
            <View style={s.divider} />
            <Text style={s.finHeader}>Participación</Text>
            <KV k="Precio" v={`${(Number(state.p.priceLamports) / 1e9).toFixed(4)} SOL`} />
            <KV k="Supply total" v={state.p.totalSupply.toString()} />
            <KV k="Minted" v={state.p.minted.toString()} />
            <KV k="Mín. compra" v={state.p.minPurchase.toString()} />
            <KV k="Ventas acum." v={`${(Number(state.p.salesBalance) / 1e9).toFixed(4)} SOL`} />
            <View style={{ marginTop: 8 }}>
              <Badge label="Creator-declared" kind="warn" />
            </View>
          </Card>

          <Notice>Capacidad y energía son declaradas por el creador. SolarProof no verifica independientemente la instalación física ni la producción.</Notice>

          <Btn label="＋ Comprometer evidencia (wallet)" primary onPress={() => onSubmit(state.p.publicKey, state.p.projectId)} />
          <Btn label="🛒 Comprar participación" ghost onPress={() => onBuy(state.p.publicKey, state.p.projectId)} />
          <Btn label="⚙️ Creator Dashboard" ghost onPress={() => onCreator(state.p.publicKey, state.p.projectId)} />

          <SectionHeader title="Evidencia" subtitle={`${state.evidence.length} registro(s) on-chain`} />

          {state.evidence.length === 0 && (
            <View style={s.emptyCard}>
              <Text style={s.muted}>Sin evidencia comprometida.</Text>
            </View>
          )}
          {state.evidence.map((e) => (
            <TouchableOpacity key={e.publicKey} onPress={() => onOpenEvidence(state.p.publicKey, e.evidenceId)} activeOpacity={0.7}>
              <Card>
                <View style={s.evHeader}>
                  <Text style={s.evTitle}>#{e.evidenceId.toString()} · v{e.version}</Text>
                  <Badge label={e.status} kind={e.status === "committed" ? "ok" : e.status === "revoked" ? "bad" : "warn"} />
                </View>
                <Text style={s.evSub}>{e.issuerLabel || "Emisor desconocido"} · {e.evidenceType.replace(/_/g, " ")}</Text>
                <Text style={s.mono} numberOfLines={1}>sha256: {e.sha256Hex}</Text>
                <Text style={s.viewLink}>Verificar →</Text>
              </Card>
            </TouchableOpacity>
          ))}

          <SectionHeader title="Integraciones de partners" />

          {isFirecrawlEnabled() && (
            <Btn label={loadingSolar ? "Consultando Firecrawl…" : "🔍 Verificar con datos externos (Firecrawl)"} ghost
              disabled={loadingSolar} onPress={async () => {
                if (!state.p.locationLabel) return;
                setLoadingSolar(true);
                try {
                  const data = await fetchSolarIrradiance(state.p.locationLabel);
                  setSolarData(data);
                } finally { setLoadingSolar(false); }
              }} />
          )}
          {solarData && (
            <Card>
              <Text style={s.finHeader}>Datos externos (Firecrawl)</Text>
              <KV k="Ubicación" v={solarData.location} />
              <KV k="Irradiancia anual" v={solarData.annualIrradiance ? `${solarData.annualIrradiance} kWh/m²` : "No disponible"} />
              <KV k="Fuente" v={solarData.source} />
              {solarData.error && <Text style={s.muted}>{solarData.error}</Text>}
              <Text style={s.mutedSmall}>Datos externos — no son verificación independiente.</Text>
            </Card>
          )}

          {isElevenLabsEnabled() && (
            <Btn label={loadingNarration ? "Generando voz…" : "🔊 Escuchar explicación (ElevenLabs)"} ghost
              disabled={loadingNarration} onPress={async () => {
                if (!state.p) return;
                setLoadingNarration(true);
                try {
                  const res = await generateProjectNarration({
                    name: state.p.name,
                    locationLabel: state.p.locationLabel || undefined,
                    capacityKw: state.p.capacityKw ? Number(state.p.capacityKw) : null,
                    energyKwhDeclared: state.p.energyKwhDeclared ? Number(state.p.energyKwhDeclared) : null,
                    evidenceCount: state.p.evidenceCount,
                    status: state.p.status,
                  });
                  if (res.audioBase64) {
                    setNarrationBase64(res.audioBase64);
                  } else setError(res.error || "Error generando narración");
                } finally { setLoadingNarration(false); }
              }} />
          )}
          {narrationBase64 && (
            <Notice success>Narración generada por ElevenLabs. {narrationBase64.length} bytes de audio MP3. 🔊</Notice>
          )}

          <SectionHeader title="Pollar · USDC payments" subtitle="Solana Devnet" />
          {pollarState === "ready" ? (
            <PollarMobilePayment projectName={state.p.name} projectPda={state.p.publicKey} recipient={state.p.creator} onDone={onPollarDone} />
          ) : pollarState === "loading" ? (
            <Notice>Pollar se está inicializando con almacenamiento seguro…</Notice>
          ) : pollarState === "error" ? (
            <Notice danger>No se pudo preparar Pollar: {pollarError || "error de almacenamiento seguro"}</Notice>
          ) : (
            <Notice>Configura EXPO_PUBLIC_POLLAR_API_KEY con una publishable app key para habilitar pagos Pollar en la app nativa.</Notice>
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4, gap: 8 },
  title: { color: C.text, fontSize: 20, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", flex: 1 },
  location: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 8 },
  divider: { height: 1, backgroundColor: C.border, marginVertical: 12 },
  emptyCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 24, alignItems: "center", borderStyle: "dashed" },
  evHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  evTitle: { color: C.text, fontSize: 15, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold" },
  evSub: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginBottom: 6 },
  mono: { color: C.muted, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
  viewLink: { color: C.primary, fontSize: 12, fontWeight: "600", fontFamily: "HankenGrotesk_600SemiBold", marginTop: 6, textAlign: "right" },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginTop: 8 },
  mutedSmall: { color: C.mutedLight, fontSize: 10, fontFamily: "HankenGrotesk_400Regular", marginTop: 2 },
  finHeader: { color: C.text, fontSize: 14, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginTop: 8, marginBottom: 4 },
});
