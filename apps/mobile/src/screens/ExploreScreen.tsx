import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, RefreshControl, FlatList } from "react-native";
import { Badge, Btn, Card, Notice, C, SectionHeader } from "../components/ui";
import { loadProjects, loadConfig } from "../lib/chain";
import { cacheGet, cacheSet } from "../lib/cache";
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
      const cached = await cacheGet<Array<ProjectAccount & { publicKey: string }>>("projects");
      if (cached) setState({ kind: "ok", items: cached });
      try {
        const { fetchProjectsFromSupabase, isSupabaseEnabled } = await import("../lib/supabase");
        if (isSupabaseEnabled()) {
          const sbProjects = await fetchProjectsFromSupabase();
          if (sbProjects.length > 0) {
            // Convert Supabase format to ProjectAccount format
            const items = sbProjects.map((sp) => ({
              publicKey: sp.project_pda,
              projectId: BigInt(0),
              creator: sp.creator,
              name: sp.name,
              descriptionUri: "",
              locationLabel: sp.location_label || "",
              capacityKw: sp.capacity_kw ? BigInt(sp.capacity_kw) : null,
              energyKwhDeclared: sp.energy_kwh_declared ? BigInt(sp.energy_kwh_declared) : null,
              status: (sp.status || "active") as any,
              createdAt: BigInt(0),
              updatedAt: BigInt(0),
              evidenceCount: sp.evidence_count,
              network: "devnet" as any,
              totalSupply: BigInt(sp.total_supply || "0"),
              minted: BigInt(sp.minted || "0"),
              minPurchase: BigInt(0),
              priceLamports: BigInt(sp.price_lamports || "0"),
              salesBalance: BigInt(0),
              totalRevenue: BigInt(0),
            }));
            setState({ kind: "ok", items: items as any });
            cacheSet("projects", items as any, 30_000);
            return;
          }
        }
      } catch { /* fall through to on-chain */ }
      const [items, cfg] = await Promise.all([loadProjects(), loadConfig().catch(() => null)]);
      setPaused(cfg?.paused ?? false);
      setState({ kind: "ok", items });
      cacheSet("projects", items, 30_000);
      // Sync to Supabase for fast discovery
      try {
        const { syncProjectToSupabase, isSupabaseEnabled } = await import("../lib/supabase");
        if (isSupabaseEnabled()) {
          for (const p of items) {
            await syncProjectToSupabase({
              publicKey: p.publicKey,
              name: p.name,
              locationLabel: p.locationLabel,
              capacityKw: p.capacityKw,
              energyKwhDeclared: p.energyKwhDeclared,
              status: p.status,
              evidenceCount: p.evidenceCount,
              priceLamports: p.priceLamports,
              totalSupply: p.totalSupply,
              minted: p.minted,
              creator: p.creator,
              network: "devnet",
            });
          }
        }
      } catch { /* Supabase sync is optional */ }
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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void reload(); }} tintColor={C.primary} colors={[C.primary]} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero - Rappi style gradient */}
      <View style={s.hero}>
        <View style={s.heroGradient} />
        <View style={s.heroContent}>
          <View style={s.heroBadge}>
            <View style={s.heroBadgeDot} />
            <Text style={s.heroBadgeText}>SOLANA {CLUSTER.toUpperCase()} • DEVNET</Text>
          </View>
          <Text style={s.heroTitle}>Descubre proyectos{"\n"}solares verificables</Text>
          <Text style={s.heroSub}>Compra participaciones con evidencia on-chain. Cada hash se comprueba en tu dispositivo.</Text>
          <View style={s.heroActions}>
            <TouchableOpacity style={s.heroBtnPrimary} onPress={() => {}} activeOpacity={0.8}>
              <Text style={s.heroBtnPrimaryText}>Explorar</Text>
              <Text style={s.heroBtnIcon}>→</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.heroBtnSecondary} onPress={onOpenAbout} activeOpacity={0.8}>
              <Text style={s.heroBtnSecondaryText}>Metodología</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {paused && <Notice danger>Protocol is PAUSED — mutations disabled.</Notice>}

      <Notice>Un hash coincidente prueba integridad del archivo contra un compromiso on-chain — no instalación física, autenticidad del documento, producción de energía, título legal ni rendimientos.</Notice>

      {/* Quick stats - Rappi style horizontal */}
      {state.kind === "ok" && state.items.length > 0 && (
        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statValue}>{state.items.length}</Text>
            <Text style={s.statLabel}>Proyectos</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statValue}>{state.items.reduce((a, p) => a + p.evidenceCount, 0)}</Text>
            <Text style={s.statLabel}>Evidencias</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statValue}>{state.items.filter(p => p.status === "active").length}</Text>
            <Text style={s.statLabel}>Activos</Text>
          </View>
        </View>
      )}

      <SectionHeader title="Proyectos Solares" subtitle="Project IDs derivados de next_project_id - 1." />

      {state.kind === "loading" && (
        <View style={s.skeletonContainer}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={s.skeletonCard}>
              <View style={s.skeletonLine} />
              <View style={[s.skeletonLine, { width: "60%" }]} />
              <View style={[s.skeletonLine, { width: "40%", height: 20 }]} />
            </View>
          ))}
        </View>
      )}
      {state.kind === "error" && <Notice danger>No se pudieron cargar los proyectos: {state.error}</Notice>}
      {state.kind === "ok" && state.items.length === 0 && (
        <View style={s.emptyCard}>
          <Text style={s.emptyIcon}>☀️</Text>
          <Text style={s.emptyTitle}>Sin proyectos todavía</Text>
          <Text style={s.muted}>No hay proyectos registrados en {CLUSTER}.</Text>
        </View>
      )}
      {state.kind === "ok" && state.items.map((p) => (
        <TouchableOpacity key={p.publicKey} onPress={() => onOpenProject(p.publicKey)} activeOpacity={0.7}>
          <Card elevated>
            <View style={s.cardHeader}>
              <View style={s.cardIcon}>
                <Text style={s.cardIconText}>☀</Text>
              </View>
              <View style={s.cardInfo}>
                <Text style={s.projectName} numberOfLines={1}>{p.name}</Text>
                <Text style={s.projectLocation} numberOfLines={1}>{p.locationLabel || "Ubicación no proporcionada"}</Text>
              </View>
              <Badge label={p.status} kind={p.status === "active" ? "ok" : "warn"} />
            </View>
            <View style={s.cardStatsRow}>
              <View style={s.cardStat}>
                <Text style={s.cardStatLabel}>CAPACIDAD</Text>
                <Text style={s.cardStatValue}>{p.capacityKw !== null ? `${p.capacityKw.toString()} kW` : "N/D"}</Text>
              </View>
              <View style={s.cardStat}>
                <Text style={s.cardStatLabel}>EVIDENCIA</Text>
                <Text style={s.cardStatValue}>{p.evidenceCount}</Text>
              </View>
              <View style={s.cardStat}>
                <Text style={s.cardStatLabel}>PRECIO</Text>
                <Text style={s.cardStatValue}>{(Number(p.priceLamports) / 1e9).toFixed(2)} SOL</Text>
              </View>
            </View>
            <View style={s.cardFooter}>
              <Text style={s.monoSmall} numberOfLines={1}>{p.publicKey.slice(0, 16)}…{p.publicKey.slice(-8)}</Text>
              <Text style={s.viewLink}>Ver proyecto →</Text>
            </View>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { position: "relative", marginBottom: 8 },
  heroGradient: { position: "absolute", top: 0, left: 0, right: 0, height: 280, backgroundColor: C.primaryBg, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  heroContent: { padding: 20, paddingTop: 16 },
  heroBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.surface, borderWidth: 1, borderColor: C.primaryBorder, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, alignSelf: "flex-start", marginBottom: 12, shadowColor: C.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3, elevation: 2 },
  heroBadgeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.primary },
  heroBadgeText: { fontSize: 10, fontWeight: "700", color: C.primaryText, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5 },
  heroTitle: { fontSize: 28, fontWeight: "700", color: C.text, fontFamily: "SpaceGrotesk_700Bold", lineHeight: 34, marginBottom: 8 },
  heroSub: { fontSize: 14, color: C.muted, fontFamily: "HankenGrotesk_400Regular", lineHeight: 20, marginBottom: 16 },
  heroActions: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  heroBtnPrimary: { backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 8, shadowColor: C.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  heroBtnPrimaryText: { color: "#ffffff", fontWeight: "700", fontSize: 15, fontFamily: "HankenGrotesk_600SemiBold" },
  heroBtnIcon: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  heroBtnSecondary: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12 },
  heroBtnSecondaryText: { color: C.textSecondary, fontWeight: "600", fontSize: 14, fontFamily: "HankenGrotesk_600SemiBold" },
  statsRow: { flexDirection: "row", gap: 8, paddingHorizontal: 16, marginBottom: 8 },
  statCard: { flex: 1, backgroundColor: C.surface, borderRadius: 12, padding: 12, alignItems: "center", borderWidth: 1, borderColor: C.border, shadowColor: C.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3, elevation: 1 },
  statValue: { fontSize: 22, fontWeight: "700", color: C.primary, fontFamily: "JetBrainsMono_600SemiBold" },
  statLabel: { fontSize: 9, color: C.muted, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5, marginTop: 2 },
  skeletonContainer: { paddingHorizontal: 16, gap: 8 },
  skeletonCard: { backgroundColor: C.surface, borderRadius: 12, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  skeletonLine: { height: 12, backgroundColor: C.surface2, borderRadius: 6, marginBottom: 8, width: "80%" },
  emptyCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 16, padding: 32, alignItems: "center", marginHorizontal: 16, marginBottom: 12, borderStyle: "dashed" },
  emptyIcon: { fontSize: 48, marginBottom: 8 },
  emptyTitle: { color: C.text, fontSize: 16, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
  cardIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.primaryBg, justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: C.primaryBorder },
  cardIconText: { fontSize: 22, color: C.primary },
  cardInfo: { flex: 1 },
  projectName: { color: C.text, fontSize: 16, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", flex: 1 },
  projectLocation: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular" },
  cardStatsRow: { flexDirection: "row", gap: 8, marginBottom: 12, marginTop: 8 },
  cardStat: { flex: 1, backgroundColor: C.surface2, borderRadius: 8, padding: 8 },
  cardStatLabel: { fontSize: 9, color: C.muted, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5, marginBottom: 2 },
  cardStatValue: { fontSize: 15, fontWeight: "700", color: C.text, fontFamily: "JetBrainsMono_600SemiBold" },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, borderTopColor: C.borderLight, paddingTop: 8 },
  monoSmall: { fontSize: 10, color: C.mutedLight, fontFamily: "JetBrainsMono_400Regular", flex: 1 },
  viewLink: { fontSize: 12, color: C.primary, fontWeight: "600", fontFamily: "HankenGrotesk_600SemiBold" },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular" },
});
