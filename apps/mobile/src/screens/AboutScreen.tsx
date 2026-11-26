import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Btn, Notice, C } from "../components/ui";

export function AboutScreen({ onBack }: { onBack: () => void }) {
  return (
    <View>
      <Btn label="← Back" ghost onPress={onBack} />
      <Text style={s.h1}>About / Methodology</Text>
      <Text style={s.p}><Text style={s.b}>NikoSun SolarProof</Text> is a Solana Mobile + Solana Devnet experience for discovering solar projects and verifying the integrity of their evidence. It is a new Solana implementation informed by the existing NikoSun Stellar prototype; it does not migrate Stellar balances or claims.</Text>
      <Notice>Discover. Verify. Participate. Prove. On Devnet. No real-money investment, no guaranteed yield, no legal-ownership claims.</Notice>

      <Text style={s.h2}>What a commitment proves</Text>
      <Text style={s.p}>A specific wallet committed a 32-byte SHA-256 digest + compact metadata to a Solana program at a specific transaction. With the exact source bytes you can independently recompute the digest and compare.</Text>

      <Text style={s.h2}>What it does NOT prove</Text>
      <Text style={s.p}>Physical installation; document authenticity; accurate generation/capacity; legal title; fractional ownership; investment rights; returns; carbon credits; IoT-verified telemetry.</Text>

      <Text style={s.h2}>Verification states</Text>
      <Text style={s.mono}>MATCH · MISMATCH · UNAVAILABLE · INVALID_METADATA · NOT_COMMITTED</Text>
      <Text style={s.p}>MATCH = integrity match only; does not certify factual accuracy.</Text>

      <Text style={s.h2}>Provenance labels</Text>
      <Text style={s.p}>Creator-declared · Document-supported · Independently attested · Unknown. Unknown values are shown as “Not provided”, never as 0.</Text>

      <Text style={s.h2}>Evidence committed vs physical verified</Text>
      <Text style={s.mono}>Evidence committed ✓{"\n"}Physical asset independently verified ✕</Text>

      <Text style={s.h2}>Wallet safety</Text>
      <Text style={s.p}>Connect a supported MWA wallet. Approve every transaction. Never share seed phrases. Validate cluster + program ID before signing. Failed/unknown transactions are never blindly resubmitted.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "800", marginTop: 8 },
  h2: { color: C.text, fontSize: 15, fontWeight: "700", marginTop: 14 },
  p: { color: C.muted, fontSize: 13, marginTop: 4, lineHeight: 19 },
  b: { color: C.text, fontWeight: "700" },
  mono: { color: C.muted, fontSize: 12, fontFamily: "monospace", marginTop: 4 },
});
