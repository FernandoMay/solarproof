import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView, StatusBar } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { createSolanaDevnet, MobileWalletProvider } from "@wallet-ui/react-native-kit";
import { installCryptoProvider } from "./lib/crypto";
import { CLUSTER, RPC_URL, WALLET_IDENTITY, PROGRAM_ID } from "./config";
import { ExploreScreen } from "./screens/ExploreScreen";
import { ProjectScreen } from "./screens/ProjectScreen";
import { EvidenceScreen } from "./screens/EvidenceScreen";
import { SubmitEvidenceScreen } from "./screens/SubmitEvidenceScreen";
import { WalletScreen } from "./screens/WalletScreen";
import { ActivityScreen } from "./screens/ActivityScreen";
import { AboutScreen } from "./screens/AboutScreen";
import { ReceiptScreen } from "./screens/ReceiptScreen";

installCryptoProvider();

type Tab = "explore" | "evidence" | "activity" | "profile";

const cluster = createSolanaDevnet({ url: RPC_URL });

// demo projects shown when nothing is registered yet / RPC down — clearly labelled DEMO, not on-chain
export const DEMO_PROJECTS = [
  { publicKey: "demo", projectId: 0n, creator: "demo", name: "Solar Lima Miraflores (demo)", descriptionUri: "", locationLabel: "Lima, Peru", capacityKw: 250n, energyKwhDeclared: null, status: "active" as const, createdAt: 0n, updatedAt: 0n, evidenceCount: 0, bump: 255 },
];

export default function App() {
  return (
    <MobileWalletProvider cluster={cluster} identity={WALLET_IDENTITY}>
      <Shell />
    </MobileWalletProvider>
  );
}

type Route =
  | { name: "tabs" }
  | { name: "project"; key: string }
  | { name: "evidence"; project: string; evidenceId: bigint }
  | { name: "submit"; project: string; projectId: bigint }
  | { name: "receipt"; signature: string; title: string }
  | { name: "about" };

function Shell() {
  const [tab, setTab] = useState<Tab>("explore");
  const [route, setRoute] = useState<Route>({ name: "tabs" });
  const [activity, setActivity] = useState<Array<{ signature: string; label: string; at: string }>>([]);

  const pushReceipt = useCallback((signature: string, title: string) => {
    setActivity((a) => [{ signature, label: title, at: new Date().toISOString() }, ...a].slice(0, 50));
    setRoute({ name: "receipt", signature, title });
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <ExpoStatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.brand}>☀️ NikoSun SolarProof</Text>
        <View style={styles.badge}><Text style={styles.badgeText}>SOLANA {CLUSTER.toUpperCase()}</Text></View>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {route.name === "project" ? (
          <ProjectScreen projectKey={route.key} onBack={() => setRoute({ name: "tabs" })}
            onOpenEvidence={(project, evidenceId) => setRoute({ name: "evidence", project, evidenceId })}
            onSubmit={(project, projectId) => setRoute({ name: "submit", project, projectId })} />
        ) : route.name === "evidence" ? (
          <EvidenceScreen project={route.project} evidenceId={route.evidenceId} onBack={() => setRoute({ name: "tabs" })} />
        ) : route.name === "submit" ? (
          <SubmitEvidenceScreen project={route.project} projectId={route.projectId} onBack={() => setRoute({ name: "tabs" })} onDone={pushReceipt} />
        ) : route.name === "receipt" ? (
          <ReceiptScreen signature={route.signature} title={route.title} onBack={() => setRoute({ name: "tabs" })} />
        ) : route.name === "about" ? (
          <AboutScreen onBack={() => setRoute({ name: "tabs" })} />
        ) : tab === "explore" ? (
          <ExploreScreen onOpenProject={(key) => setRoute({ name: "project", key })} onOpenAbout={() => setRoute({ name: "about" })} />
        ) : tab === "evidence" ? (
          <EvidenceTab onOpenProject={(key) => setRoute({ name: "project", key })} />
        ) : tab === "activity" ? (
          <ActivityScreen items={activity} />
        ) : (
          <WalletScreen programId={PROGRAM_ID} cluster={CLUSTER} rpcUrl={RPC_URL} />
        )}
      </ScrollView>

      {route.name === "tabs" && (
        <View style={styles.tabbar}>
          <TabButton label="Explore" icon="🔭" active={tab === "explore"} onPress={() => setTab("explore")} />
          <TabButton label="Evidence" icon="📄" active={tab === "evidence"} onPress={() => setTab("evidence")} />
          <TabButton label="Activity" icon="⚡" active={tab === "activity"} onPress={() => setTab("activity")} />
          <TabButton label="Profile" icon="👤" active={tab === "profile"} onPress={() => setTab("profile")} />
        </View>
      )}
    </SafeAreaView>
  );
}

function TabButton({ label, icon, active, onPress }: { label: string; icon: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[styles.tab, active && styles.tabActive]} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: active }}>
      <Text style={styles.tabIcon}>{icon}</Text>
      <Text style={[styles.tabLabel, active && { color: "#059669" }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function EvidenceTab({ onOpenProject }: { onOpenProject: (key: string) => void }) {
  return (
    <View>
      <Text style={styles.h1}>Evidence</Text>
      <Text style={styles.muted}>Open a project to inspect its evidence records and verify SHA-256 integrity on this device.</Text>
      <Text style={[styles.muted, { marginTop: 12 }]}>Go to Explore → open a project → Evidence.</Text>
      <TouchableOpacity style={styles.btnGhost} onPress={() => onOpenProject("demo")}><Text style={styles.btnGhostText}>See demo (offline)</Text></TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0b1220" },
  header: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#1f2937", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: "#059669", fontWeight: "800", fontSize: 18 },
  badge: { backgroundColor: "rgba(217,119,6,0.15)", borderColor: "rgba(217,119,6,0.4)", borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: "#d97706", fontSize: 11, fontWeight: "700" },
  body: { flex: 1 },
  tabbar: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#1f2937", backgroundColor: "#0f172a", paddingBottom: 6 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 10 },
  tabActive: {},
  tabIcon: { fontSize: 18 },
  tabLabel: { color: "#94a3b8", fontSize: 11, marginTop: 2 },
  h1: { color: "#e5e7eb", fontSize: 22, fontWeight: "800", marginBottom: 8 },
  muted: { color: "#94a3b8", fontSize: 13 },
  btnGhost: { marginTop: 16, borderWidth: 1, borderColor: "#1f2937", padding: 12, borderRadius: 10, alignItems: "center" },
  btnGhostText: { color: "#e5e7eb", fontWeight: "600" },
});
