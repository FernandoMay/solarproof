import React from "react";
import { View, Text, StyleSheet, Linking } from "react-native";
import { Btn, Card, KV, Notice, C } from "../components/ui";
import { explorerTxUrl } from "@solarproof/solana";
import { CLUSTER, PROGRAM_ID } from "../config";

export function ReceiptScreen({ signature, title, onBack }: { signature: string; title: string; onBack: () => void }) {
  let url = "";
  try { url = explorerTxUrl(signature, CLUSTER); } catch { /* */ }
  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Notice success>✓ {title} — Devnet. Verifica en Solana Explorer. No es prueba de veracidad factual.</Notice>
      <Card elevated>
        <KV k="Transacción" v={signature} mono />
        <KV k="Cluster" v={CLUSTER} />
        <KV k="Programa" v={PROGRAM_ID} mono />
        <KV k="Explorer" v={url} mono />
      </Card>
      <Btn label="Abrir en Solana Explorer" ghost onPress={() => { try { Linking.openURL(url); } catch {} }} />
    </View>
  );
}
