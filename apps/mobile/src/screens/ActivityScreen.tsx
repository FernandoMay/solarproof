import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Card, C } from "../components/ui";
import { explorerTxUrl } from "@solarproof/solana";
import { CLUSTER } from "../config";

export function ActivityScreen({ items }: { items: Array<{ signature: string; label: string; at: string }> }) {
  return (
    <View>
      <Text style={s.h1}>Activity</Text>
      <Text style={s.muted}>Transactions you signed in this session. On-chain state remains the source of truth — verify on Explorer.</Text>
      {items.length === 0 && <Text style={s.muted}>No activity yet.</Text>}
      {items.map((it) => (
        <Card key={it.signature}>
          <Text style={s.label}>{it.label}</Text>
          <Text style={s.mono} numberOfLines={1}>{it.signature}</Text>
          <Text style={s.muted}>{it.at}</Text>
          <Text style={s.link}>{explorerTxUrl(it.signature, CLUSTER)}</Text>
        </Card>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "800" },
  muted: { color: C.muted, fontSize: 12, marginTop: 4 },
  label: { color: C.text, fontWeight: "700" },
  mono: { color: C.muted, fontSize: 11, fontFamily: "monospace", marginTop: 4 },
  link: { color: "#059669", fontSize: 11, marginTop: 4 },
});
