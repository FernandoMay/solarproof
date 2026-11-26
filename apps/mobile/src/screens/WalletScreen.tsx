import React, { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C } from "../components/ui";

export function WalletScreen({ programId, cluster, rpcUrl }: { programId: string; cluster: string; rpcUrl: string }) {
  const wallet = useMobileWallet();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect() {
    setError(null); setBusy(true);
    try { await wallet.connect(); } catch (e) { setError(e instanceof Error ? e.message : "Connection rejected or no compatible wallet found."); }
    finally { setBusy(false); }
  }
  async function disconnect() { setError(null); try { await wallet.disconnect(); } catch {} }

  return (
    <View>
      <Text style={s.h1}>Wallet</Text>
      <Text style={s.muted}>Solana {cluster} · Mobile Wallet Adapter. You approve every signature. Seed phrases are never requested or stored.</Text>

      <Card>
        {wallet.account ? (
          <>
            <KV k="Status" v="Connected" />
            <KV k="Address" v={wallet.account.address} />
            <KV k="Chain" v={wallet.chain ?? `solana:${cluster}`} />
          </>
        ) : (
          <KV k="Status" v="Not connected" />
        )}
      </Card>

      {wallet.account
        ? <Btn label="Disconnect" ghost onPress={() => void disconnect()} />
        : <Btn label={busy ? "Connecting…" : "Connect wallet"} disabled={busy} onPress={() => void connect()} />}

      {error && <Notice danger>{error}</Notice>}
      <Notice>If no compatible wallet is installed (e.g. a Solana Mobile Seeker wallet, or a MWA-compatible wallet), connection cannot proceed. Nothing is signed without your approval.</Notice>

      <Card>
        <Text style={s.h2}>Network & program</Text>
        <KV k="Cluster" v={cluster} />
        <KV k="RPC" v={rpcUrl} />
        <KV k="Program ID" v={programId} />
        <KV k="Validate before signing" v="Cluster + program ID shown above" />
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "800" },
  h2: { color: C.text, fontSize: 15, fontWeight: "700", marginBottom: 6 },
  muted: { color: C.muted, fontSize: 12, marginTop: 4 },
});
