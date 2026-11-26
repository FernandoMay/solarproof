import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Badge, Btn, Card, KV, Notice, C } from "../components/ui";
import { loadProject, loadEvidenceForProject } from "../lib/chain";
import type { ProjectAccount, EvidenceAccount } from "@solarproof/solana";

type State = { kind: "loading" } | { kind: "ok"; p: ProjectAccount & { publicKey: string }; evidence: Array<EvidenceAccount & { publicKey: string }> } | { kind: "error"; error: string } | { kind: "not_found" };

export function ProjectScreen({ projectKey, onBack, onOpenEvidence, onSubmit }:
  { projectKey: string; onBack: () => void; onOpenEvidence: (project: string, evidenceId: bigint) => void; onSubmit: (project: string, projectId: bigint) => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });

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
    <View>
      <Btn label="← Back" ghost onPress={onBack} />
      {state.kind === "loading" && <Text style={s.muted}>Loading…</Text>}
      {state.kind === "not_found" && <Notice>Project not found.</Notice>}
      {state.kind === "error" && <Notice danger>{state.error}</Notice>}
      {state.kind === "ok" && (
        <>
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={s.h1}>{state.p.name}</Text><Badge label={state.p.status} kind="ok" />
            </View>
            <Text style={s.muted}>{state.p.locationLabel || "Location not provided"}</Text>
            <View style={{ height: 8 }} />
            <KV k="Project PDA" v={state.p.publicKey} />
            <KV k="Creator" v={state.p.creator} />
            <KV k="Capacity (declared)" v={state.p.capacityKw !== null ? `${state.p.capacityKw.toString()} kW` : "Not provided"} />
            <KV k="Energy (declared)" v={state.p.energyKwhDeclared !== null ? `${state.p.energyKwhDeclared.toString()} kWh` : "Not provided"} />
            <KV k="Evidence" v={String(state.p.evidenceCount)} />
            <Badge label="Creator-declared" kind="warn" />
          </Card>
          <Notice>Capacity and energy are creator-declared. SolarProof does not independently verify the physical installation or production.</Notice>

          <Btn label="＋ Commit evidence (wallet)" onPress={() => onSubmit(state.p.publicKey, state.p.projectId)} />

          <Text style={s.h2}>Evidence</Text>
          {state.evidence.length === 0 && <Text style={s.muted}>No evidence committed.</Text>}
          {state.evidence.map((e) => (
            <TouchableOpacity key={e.publicKey} onPress={() => onOpenEvidence(state.p.publicKey, e.evidenceId)}>
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={s.name}>#{e.evidenceId.toString()} · v{e.version}</Text>
                  <Badge label={e.status} kind={e.status === "committed" ? "ok" : e.status === "revoked" ? "bad" : "warn"} />
                </View>
                <Text style={s.muted}>{e.issuerLabel || "Unknown issuer"} · {e.evidenceType.replace(/_/g, " ")}</Text>
                <Text style={s.mono} numberOfLines={1}>sha256: {e.sha256Hex}</Text>
              </Card>
            </TouchableOpacity>
          ))}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 20, fontWeight: "800", flex: 1 },
  h2: { color: C.text, fontSize: 17, fontWeight: "700", marginTop: 16, marginBottom: 8 },
  muted: { color: C.muted, fontSize: 13, marginTop: 4 },
  name: { color: C.text, fontWeight: "700" },
  mono: { color: C.muted, fontSize: 11, fontFamily: "monospace", marginTop: 6 },
});
