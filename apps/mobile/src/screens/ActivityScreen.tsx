import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Card, C, SectionHeader } from "../components/ui";
import { explorerTxUrl } from "@solarproof/solana";
import { CLUSTER } from "../config";

export function ActivityScreen({ items }: { items: Array<{ signature: string; label: string; at: string }> }) {
  return (
    <View style={{ backgroundColor: C.bg }}>
      <Text style={s.h1}>Actividad</Text>
      <Text style={s.sub}>Transacciones que firmaste en esta sesión. El estado on-chain sigue siendo la fuente de verdad — verifica en Explorer.</Text>
      {items.length === 0 && (
        <View style={s.emptyCard}>
          <Text style={s.muted}>Sin actividad todavía.</Text>
          <Text style={s.mutedSmall}>Compromete evidencia o conecta tu wallet para ver transacciones aquí.</Text>
        </View>
      )}
      {items.map((it) => (
        <Card key={it.signature}>
          <View style={s.row}>
            <Text style={s.label}>{it.label}</Text>
            <View style={s.badge}><Text style={s.badgeText}>DEVNET</Text></View>
          </View>
          <Text style={s.mono} numberOfLines={1}>{it.signature}</Text>
          <Text style={s.muted}>{new Date(it.at).toLocaleString()}</Text>
          <Text style={s.link}>{explorerTxUrl(it.signature, CLUSTER)}</Text>
        </Card>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  sub: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 12, lineHeight: 19 },
  emptyCard: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 24, alignItems: "center", borderStyle: "dashed" },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  label: { color: C.text, fontWeight: "700", fontSize: 14, fontFamily: "HankenGrotesk_600SemiBold" },
  badge: { backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amberBorder, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 9, color: C.amberText, fontFamily: "JetBrainsMono_500Medium" },
  mono: { color: C.textSecondary, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
  muted: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginTop: 4 },
  mutedSmall: { color: C.mutedLight, fontSize: 11, fontFamily: "HankenGrotesk_400Regular", marginTop: 2 },
  link: { color: C.primary, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
});
