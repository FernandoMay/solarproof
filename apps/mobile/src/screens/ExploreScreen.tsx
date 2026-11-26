import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, RefreshControl } from "react-native";
import { Badge, Btn, Card, Notice, C } from "../components/ui";
import { loadProjects, loadConfig } from "../lib/chain";
import type { ProjectAccount } from "@solarproof/solana";
import { CLUSTER } from "../config";

type State = { kind: "loading" } | { kind: "ok"; items: Array<ProjectAccount & { publicKey: string }> } | { kind: "error"; error: string };

export function ExploreScreen({ onOpenProject, onOpenAbout }: { onOpenProject: (key: string) => void; onOpenAbout: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [refreshing, setRefreshing] = useState(false);
  const [paused, setPaused] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [items, cfg] = await Promise.all([loadProjects(), loadConfig().catch(() => null)]);
      setPaused(cfg?.paused ?? false);
      setState({ kind: "ok", items });
    } catch (e) {
      setState({ kind: "error", error: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  return (
    <View>
      <Text style={s.h1}>Discover solar projects</Text>
      <Text style={s.muted}>Solana {CLUSTER} · creator-declared facts + verifiable evidence. Not investment advice.</Text>
      {paused && <Notice danger>Protocol is PAUSED — mutations disabled.</Notice>}

      <View style={{ marginTop: 10 }}>
        <Btn label="About / methodology" ghost onPress={onOpenAbout} />
      </View>

      <Notice>A hash match proves file integrity against an on-chain commitment — not physical installation, document authenticity, energy production, legal title, or returns.</Notice>

      {state.kind === "loading" && <Text style={s.muted}>Loading projects…</Text>}
      {state.kind === "error" && <Notice danger>Could not load projects: {state.error}</Notice>}
      {state.kind === "ok" && state.items.length === 0 && (
        <View style={s.empty}>
          <Text style={s.muted}>No projects registered on {CLUSTER} yet.</Text>
        </View>
      )}
      {state.kind === "ok" && state.items.map((p) => (
        <TouchableOpacity key={p.publicKey} onPress={() => onOpenProject(p.publicKey)}>
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={s.name}>{p.name}</Text>
              <Badge label={p.status} kind={p.status === "active" ? "ok" : "warn"} />
            </View>
            <Text style={s.muted}>{p.locationLabel || "Location not provided"}</Text>
            <View style={s.row}>
              <Text style={s.kv}>Capacity: {p.capacityKw !== null ? `${p.capacityKw.toString()} kW` : "Not provided"}</Text>
              <Text style={s.kv}>Evidence: {p.evidenceCount}</Text>
            </View>
            <Text style={s.mono} numberOfLines={1}>{p.publicKey}</Text>
          </Card>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "800" },
  muted: { color: C.muted, fontSize: 13, marginTop: 4 },
  name: { color: C.text, fontSize: 16, fontWeight: "700", flex: 1 },
  row: { flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  kv: { color: C.muted, fontSize: 12 },
  mono: { color: C.muted, fontSize: 11, fontFamily: "monospace", marginTop: 6 },
  empty: { borderWidth: 1, borderColor: C.line, borderStyle: "dashed", borderRadius: 14, padding: 24, alignItems: "center", marginTop: 12 },
});
