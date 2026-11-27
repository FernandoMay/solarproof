import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, RefreshControl, ScrollView } from "react-native";
import { Badge, Btn, Card, Notice, C, F, SectionHeader } from "../components/ui";
import { loadProjects, loadConfig } from "../lib/chain";
import type { ProjectAccount } from "@solarproof/solana";
import { CLUSTER } from "../config";

type State = { kind: "loading" } | { kind: "ok"; items: Array<ProjectAccount & { publicKey: string }> } | { kind: "error"; error: string };

export function ExploreScreen({ onOpenProject, onOpenAbout }: { onOpenProject: (key: string) => void; onOpenAbout: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [paused, setPaused] = useState(false);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const [items, cfg] = await Promise.all([loadProjects(), loadConfig().catch(() => null)]);
      setPaused(cfg?.paused ?? false);
      setState({ kind: "ok", items });
    } catch (e) {
      setState({ kind: "error", error: e instanceof Error ? e.message : String(e) });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  return (
    <ScrollView
      style={{ backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={C.primary} />}
    >
      {/* Hero */}
      <View style={s.hero}>
        <View style={s.heroBadge}>
          <View style={s.heroBadgeDot} />
          <Text style={s.heroBadgeText}>SOLANA {CLUSTER.toUpperCase()} • DEVNET</Text>
        </View>
        <Text style={s.heroTitle}>Descubre proyectos solares.{"\n"}Verifica su evidencia.</Text>
        <Text style={s.heroSub}>Compra participaciones con evidencia verificable on-chain. Cada hash se comprueba en tu dispositivo.</Text>
        <View style={s.heroActions}>
          <TouchableOpacity style={s.heroBtnPrimary} onPress={() => {}} activeOpacity={0.8}>
            <Text style={s.heroBtnPrimaryText}>Explorar Proyectos</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.heroBtnSecondary} onPress={onOpenAbout} activeOpacity={0.8}>
            <Text style={s.heroBtnSecondaryText}>Metodología</Text>
          </TouchableOpacity>
        </View>
      </View>

      {paused && <Notice danger>Protocol is PAUSED — mutations disabled.</Notice>}

      <Notice>Un hash coincidente prueba integridad del archivo contra un compromiso on-chain — no instalación física, autenticidad del documento, producción de energía, título legal ni rendimientos.</Notice>

      <SectionHeader title="Proyectos Solares" subtitle="Project IDs derivados de next_project_id - 1. Sin fallback de datos para proyectos no disponibles." />

      {state.kind === "loading" && (
        <View style={s.loadingCard}>
          <Text style={s.muted}>Cargando estado de Testnet…</Text>
        </View>
      )}
      {state.kind === "error" && <Notice danger>No se pudieron cargar los proyectos: {state.error}</Notice>}
      {state.kind === "ok" && state.items.length === 0 && (
        <View style={s.emptyCard}>
          <Text style={s.muted}>No hay proyectos registrados en {CLUSTER} todavía.</Text>
        </View>
      )}
      {state.kind === "ok" && state.items.map((p) => (
        <TouchableOpacity key={p.publicKey} onPress={() => onOpenProject(p.publicKey)} activeOpacity={0.7}>
          <Card elevated>
            <View style={s.cardHeader}>
              <Text style={s.projectName} numberOfLines={1}>{p.name}</Text>
              <Badge label={p.status} kind={p.status === "active" ? "ok" : "warn"} />
            </View>
            <Text style={s.projectLocation}>{p.locationLabel || "Ubicación no proporcionada"}</Text>
            <View style={s.statsRow}>
              <View style={s.stat}>
                <Text style={s.statLabel}>CAPACIDAD</Text>
                <Text style={s.statValue}>{p.capacityKw !== null ? `${p.capacityKw.toString()} kW` : "N/D"}</Text>
              </View>
              <View style={s.stat}>
                <Text style={s.statLabel}>EVIDENCIA</Text>
                <Text style={s.statValue}>{p.evidenceCount}</Text>
              </View>
              <View style={s.stat}>
                <Text style={s.statLabel}>ESTADO</Text>
                <Text style={[s.statValue, { color: p.status === "active" ? C.primary : C.amber }]}>{p.status.toUpperCase()}</Text>
              </View>
            </View>
            <View style={s.cardFooter}>
              <Text style={s.monoSmall} numberOfLines={1}>{p.publicKey}</Text>
              <Text style={s.viewLink}>Ver proyecto →</Text>
            </View>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { padding: 20, paddingBottom: 16 },
  heroBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.primaryBg, borderWidth: 1, borderColor: C.primaryBorder, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, alignSelf: "flex-start", marginBottom: 12 },
  heroBadgeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary },
  heroBadgeText: { fontSize: 10, fontWeight: "700", color: C.primaryText, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5 },
  heroTitle: { fontSize: 26, fontWeight: "700", color: C.text, fontFamily: "SpaceGrotesk_700Bold", lineHeight: 32, marginBottom: 8 },
  heroSub: { fontSize: 14, color: C.muted, fontFamily: "HankenGrotesk_400Regular", lineHeight: 20, marginBottom: 16 },
  heroActions: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  heroBtnPrimary: { backgroundColor: C.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, shadowColor: C.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 3 },
  heroBtnPrimaryText: { color: "#ffffff", fontWeight: "600", fontSize: 14, fontFamily: "HankenGrotesk_600SemiBold" },
  heroBtnSecondary: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8 },
  heroBtnSecondaryText: { color: C.textSecondary, fontWeight: "600", fontSize: 14, fontFamily: "HankenGrotesk_600SemiBold" },
  loadingCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 24, alignItems: "center", marginHorizontal: 16, marginBottom: 12 },
  emptyCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 24, alignItems: "center", marginHorizontal: 16, marginBottom: 12, borderStyle: "dashed" },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  projectName: { color: C.text, fontSize: 16, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", flex: 1, marginRight: 8 },
  projectLocation: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 12 },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  stat: { flex: 1, backgroundColor: C.surface2, borderRadius: 8, padding: 8 },
  statLabel: { fontSize: 9, color: C.muted, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5, marginBottom: 2 },
  statValue: { fontSize: 15, fontWeight: "700", color: C.text, fontFamily: "JetBrainsMono_600SemiBold" },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: C.borderLight, paddingTop: 8 },
  monoSmall: { fontSize: 10, color: C.mutedLight, fontFamily: "JetBrainsMono_400Regular", flex: 1 },
  viewLink: { fontSize: 12, color: C.primary, fontWeight: "600", fontFamily: "HankenGrotesk_600SemiBold" },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular" },
});
