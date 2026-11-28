import React, { useCallback, useEffect, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ScrollView } from "react-native";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import {
  HankenGrotesk_400Regular,
  HankenGrotesk_500Medium,
  HankenGrotesk_600SemiBold,
} from "@expo-google-fonts/hanken-grotesk";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_600SemiBold,
} from "@expo-google-fonts/jetbrains-mono";
import { createSolanaDevnet, MobileWalletProvider } from "@wallet-ui/react-native-kit";
import { PollarProvider } from "@pollar/react-native";
import type { PollarClientConfig } from "@pollar/core";
import { createSecureStoreAdapter } from "@pollar/core/adapters/expo";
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
import { PurchaseScreen } from "./screens/PurchaseScreen";
import { CreatorDashboardScreen } from "./screens/CreatorDashboardScreen";
import { PortfolioScreen } from "./screens/PortfolioScreen";
import { C } from "./components/ui";

installCryptoProvider();

const POLLAR_API_KEY = process.env.EXPO_PUBLIC_POLLAR_API_KEY || "";
type PollarRuntimeState = "unconfigured" | "loading" | "ready" | "error";

type Tab = "explore" | "evidence" | "activity" | "profile";

export default function App() {
  const [pollarConfig, setPollarConfig] = useState<PollarClientConfig | null>(null);
  const [pollarError, setPollarError] = useState<string | null>(null);

  useEffect(() => {
    if (!POLLAR_API_KEY) return;
    let mounted = true;
    void createSecureStoreAdapter()
      .then((storage) => {
        if (mounted) setPollarConfig({ apiKey: POLLAR_API_KEY, storage });
      })
      .catch((cause) => {
        if (mounted) setPollarError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => { mounted = false; };
  }, []);

  const [fontsLoaded] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_600SemiBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: C.primary, fontSize: 24, fontWeight: "700" }}>☀️ NikoSun SolarProof</Text>
      </View>
    );
  }

  const cluster = createSolanaDevnet({ url: RPC_URL });
  const pollarState: PollarRuntimeState = !POLLAR_API_KEY
    ? "unconfigured"
    : pollarConfig
      ? "ready"
      : pollarError
        ? "error"
        : "loading";
  const app = (
    <MobileWalletProvider cluster={cluster} identity={WALLET_IDENTITY}>
      <Shell pollarState={pollarState} pollarError={pollarError} />
    </MobileWalletProvider>
  );

  return pollarConfig ? <PollarProvider config={pollarConfig}>{app}</PollarProvider> : app;
}

type Route =
  | { name: "tabs" }
  | { name: "project"; key: string }
  | { name: "evidence"; project: string; evidenceId: bigint }
  | { name: "submit"; project: string; projectId: bigint }
  | { name: "receipt"; signature: string; title: string }
  | { name: "about" }
  | { name: "purchase"; project: string; projectId: bigint }
  | { name: "creator"; project: string; projectId: bigint }
  | { name: "portfolio" };

function Shell({ pollarState, pollarError }: { pollarState: PollarRuntimeState; pollarError: string | null }) {
  const [tab, setTab] = useState<Tab>("explore");
  const [route, setRoute] = useState<Route>({ name: "tabs" });
  const [activity, setActivity] = useState<Array<{ signature: string; label: string; at: string }>>([]);

  const pushReceipt = useCallback((signature: string, title: string) => {
    setActivity((a) => [{ signature, label: title, at: new Date().toISOString() }, ...a].slice(0, 50));
    setRoute({ name: "receipt", signature, title });
  }, []);

  return (
    <SafeAreaView style={styles.root}>
      <ExpoStatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.brand}>NIKO<Text style={styles.brandAccent}>SUN</Text></Text>
          <Text style={styles.subBrand}>SolarProof</Text>
        </View>
        <View style={styles.badge}>
          <View style={styles.badgeDot} />
          <Text style={styles.badgeText}>SOLANA {CLUSTER.toUpperCase()}</Text>
        </View>
        <TouchableOpacity style={styles.portfolioBtn} onPress={() => setRoute({ name: "portfolio" })}>
          <Text style={styles.portfolioBtnText}>📊</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
        {route.name === "project" ? (
          <ProjectScreen projectKey={route.key} onBack={() => setRoute({ name: "tabs" })}
            onOpenEvidence={(project, evidenceId) => setRoute({ name: "evidence", project, evidenceId })}
            onSubmit={(project, projectId) => setRoute({ name: "submit", project, projectId })}
            onBuy={(project, projectId) => setRoute({ name: "purchase", project, projectId })}
            onCreator={(project, projectId) => setRoute({ name: "creator", project, projectId })}
            pollarState={pollarState} pollarError={pollarError} onPollarDone={pushReceipt} />
        ) : route.name === "evidence" ? (
          <EvidenceScreen project={route.project} evidenceId={route.evidenceId} onBack={() => setRoute({ name: "tabs" })} />
        ) : route.name === "submit" ? (
          <SubmitEvidenceScreen project={route.project} projectId={route.projectId} onBack={() => setRoute({ name: "tabs" })} onDone={pushReceipt} />
        ) : route.name === "receipt" ? (
          <ReceiptScreen signature={route.signature} title={route.title} onBack={() => setRoute({ name: "tabs" })} />
        ) : route.name === "purchase" ? (
          <PurchaseScreen project={route.project} projectId={route.projectId} onBack={() => setRoute({ name: "tabs" })} onDone={pushReceipt} />
        ) : route.name === "creator" ? (
          <CreatorDashboardScreen project={route.project} projectId={route.projectId} onBack={() => setRoute({ name: "tabs" })} onDone={pushReceipt} />
        ) : route.name === "portfolio" ? (
          <PortfolioScreen onBack={() => setRoute({ name: "tabs" })} />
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
          <TabButton label="Explore" icon="solar_power" active={tab === "explore"} onPress={() => setTab("explore")} />
          <TabButton label="Evidence" icon="description" active={tab === "evidence"} onPress={() => setTab("evidence")} />
          <TabButton label="Activity" icon="bolt" active={tab === "activity"} onPress={() => setTab("activity")} />
          <TabButton label="Profile" icon="person" active={tab === "profile"} onPress={() => setTab("profile")} />
        </View>
      )}
    </SafeAreaView>
  );
}

function TabButton({ label, icon, active, onPress }: { label: string; icon: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.tab} onPress={onPress} activeOpacity={0.7}>
      <Text style={[styles.tabIcon, { color: active ? C.primary : C.muted }]}>{icon === "solar_power" ? "☀" : icon === "description" ? "📄" : icon === "bolt" ? "⚡" : "👤"}</Text>
      <Text style={[styles.tabLabel, active && { color: C.primary }]}>{label}</Text>
      {active && <View style={styles.tabIndicator} />}
    </TouchableOpacity>
  );
}

function EvidenceTab({ onOpenProject }: { onOpenProject: (key: string) => void }) {
  return (
    <View>
      <Text style={styles.h1}>Evidence</Text>
      <Text style={styles.muted}>Open a project in Explore to inspect its evidence records and verify SHA-256 integrity on this device.</Text>
      <TouchableOpacity style={styles.btnGhost} onPress={() => onOpenProject("demo")}>
        <Text style={styles.btnGhostText}>View demo (offline)</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: C.surface,
    borderBottomWidth: 1, borderBottomColor: C.border,
    shadowColor: C.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3, elevation: 2,
  },
  headerLeft: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  brand: { fontSize: 20, fontWeight: "700", color: C.text, fontFamily: "SpaceGrotesk_700Bold", letterSpacing: -0.5 },
  brandAccent: { color: C.amber },
  subBrand: { fontSize: 12, color: C.muted, fontFamily: "JetBrainsMono_400Regular", marginLeft: 4 },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.amberBg, borderWidth: 1, borderColor: C.amberBorder, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.primary },
  badgeText: { fontSize: 10, fontWeight: "700", color: C.amberText, fontFamily: "JetBrainsMono_500Medium", letterSpacing: 0.5 },
  portfolioBtn: { width: 36, height: 36, borderRadius: 8, backgroundColor: C.primaryBg, borderWidth: 1, borderColor: C.primaryBorder, justifyContent: "center", alignItems: "center" },
  portfolioBtnText: { fontSize: 16 },
  body: { flex: 1, backgroundColor: C.bg },
  tabbar: { flexDirection: "row", backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 4, paddingTop: 4 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 6, position: "relative" },
  tabIcon: { fontSize: 20 },
  tabLabel: { fontSize: 10, marginTop: 2, color: C.muted, fontFamily: "HankenGrotesk_500Medium" },
  tabIndicator: { position: "absolute", top: 0, width: 24, height: 2, backgroundColor: C.primary, borderRadius: 1 },
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  muted: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginTop: 4, lineHeight: 19 },
  btnGhost: { borderWidth: 1, borderColor: C.border, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8, alignItems: "center", marginTop: 12, backgroundColor: C.surface },
  btnGhostText: { color: C.textSecondary, fontWeight: "600", fontSize: 14, fontFamily: "HankenGrotesk_600SemiBold" },
});
