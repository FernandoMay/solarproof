import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Btn, Card, KV, Notice, C } from "../components/ui";
import { explorerTxUrl } from "@solarproof/solana";
import { CLUSTER, PROGRAM_ID } from "../config";

export function ReceiptScreen({ signature, title, onBack }: { signature: string; title: string; onBack: () => void }) {
  let url = "";
  try { url = explorerTxUrl(signature, CLUSTER); } catch { /* */ }
  return (
    <View>
      <Btn label="← Back" ghost onPress={onBack} />
      <Notice>✓ {title} — Devnet. Verify on Solana Explorer. Not proof of factual accuracy.</Notice>
      <Card>
        <KV k="Transaction" v={signature} />
        <KV k="Cluster" v={CLUSTER} />
        <KV k="Program" v={PROGRAM_ID} />
        <KV k="Explorer" v={url} />
      </Card>
      <Btn label="Open on Solana Explorer" ghost onPress={() => { try { require("react-native").Linking.openURL(url); } catch {} }} />
    </View>
  );
}

const s = StyleSheet.create({});
