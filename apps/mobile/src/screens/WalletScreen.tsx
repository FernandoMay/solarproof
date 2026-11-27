import React, { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";

export function WalletScreen({ programId, cluster, rpcUrl }: { programId: string; cluster: string; rpcUrl: string }) {
  const wallet = useMobileWallet();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function connect() {
    setError(null); setBusy(true);
    try { await wallet.connect(); } catch (e) { setError(e instanceof Error ? e.message : "Conexión rechazada o sin wallet compatible."); }
    finally { setBusy(false); }
  }
  async function disconnect() { setError(null); try { await wallet.disconnect(); } catch {} }

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Text style={s.h1}>Wallet</Text>
      <Text style={s.sub}>Solana {cluster} · Mobile Wallet Adapter. Apruebas cada firma. Nunca se solicitan ni almacenan seed phrases.</Text>

      <Card elevated>
        {wallet.account ? (
          <>
            <KV k="Estado" v="Conectada" />
            <KV k="Dirección" v={wallet.account.address} mono />
            <KV k="Chain" v={wallet.chain ?? `solana:${cluster}`} mono />
          </>
        ) : (
          <KV k="Estado" v="No conectada" />
        )}
      </Card>

      {wallet.account
        ? <Btn label="Desconectar" ghost onPress={() => void disconnect()} />
        : <Btn label={busy ? "Conectando…" : "Conectar wallet"} disabled={busy} onPress={() => void connect()} />}

      {error && <Notice danger>{error}</Notice>}
      <Notice>Sin wallet compatible (Seeker o MWA) la conexión no puede proceder. Nada se firma sin tu aprobación explícita.</Notice>

      <SectionHeader title="Red y programa" />
      <Card>
        <KV k="Cluster" v={cluster} />
        <KV k="RPC" v={rpcUrl} mono />
        <KV k="Program ID" v={programId} mono />
        <KV k="Validar antes de firmar" v="Cluster + Program ID mostrados arriba" />
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  sub: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 12, lineHeight: 19 },
});
