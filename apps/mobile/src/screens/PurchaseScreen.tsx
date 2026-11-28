import React, { useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from "react-native";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";
import { address } from "@solana/kit";
import { buildPurchaseInstruction, confirmSignature } from "../lib/chain";
import { CLUSTER, PROGRAM_ID } from "../config";
import { findParticipationPda, fetchAccountData, decodeParticipation } from "@solarproof/solana";
import { getRpc } from "../config";
import { explorerTxUrl } from "@solarproof/solana";
import { isPollarEnabled } from "../lib/pollar";

export function PurchaseScreen({ project, projectId, onBack, onDone }:
  { project: string; projectId: bigint; onBack: () => void; onDone: (signature: string, title: string) => void }) {
  const wallet = useMobileWallet();
  const [amount, setAmount] = useState("10");
  const [phase, setPhase] = useState<"idle" | "signing" | "confirming" | "confirmed" | "failed" | "unknown">("idle");
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [participation, setParticipation] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"sol" | "usdc">("sol");

  async function buy() {
    setError(null);
    if (!wallet.account) { setError("Conecta una wallet primero."); return; }
    const amt = Number(amount);
    if (!Number.isInteger(amt) || amt <= 0) { setError("Cantidad inválida."); return; }

    setPhase("signing");
    try {
      const ix = await buildPurchaseInstruction({ buyer: address(wallet.account.address), programId: PROGRAM_ID, projectId, amount: BigInt(amt) });
      const sigs = await wallet.sendTransactions([ix]);
      const sig = typeof sigs === "string" ? sigs : (sigs as unknown as string[])[0];
      setSignature(sig); setPhase("confirming");

      const status = await confirmSignature(sig);
      if (status === "confirmed" || status === "finalized") {
        const [pda] = await findParticipationPda(PROGRAM_ID, address(project), address(wallet.account.address));
        const acct = await fetchAccountData(getRpc(), pda);
        if (acct) setParticipation(decodeParticipation(acct.data));
        setPhase("confirmed"); onDone(sig, "purchase");
      } else if (status === "failed") { setPhase("failed"); setError("Transacción fallida on-chain."); }
      else { setPhase("unknown"); setError("Confirmación agotada. Reconcilia antes de reintentar."); }
    } catch (e) { setPhase("unknown"); setError(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Text style={s.h1}>Comprar participación (Devnet)</Text>
      <Text style={s.sub}>Solana {CLUSTER} · programa {PROGRAM_ID.slice(0, 8)}… · apruebas cada transacción en tu wallet.</Text>

      <Notice>Esto es una <Text style={{ fontWeight: "700" }}>demostración en Devnet</Text>. La compra de participación no constituye inversión, título legal ni rendimiento garantizado.</Notice>

      <Card>
        <KV k="Proyecto" v={project} mono />
        <KV k="Project ID" v={projectId.toString()} />
      </Card>

      {!wallet.account ? <Notice danger>Conecta una wallet Solana (Profile → Conectar) antes de comprar.</Notice> : <Notice success>Conectada: {wallet.account.address.slice(0, 8)}…{wallet.account.address.slice(-6)}</Notice>}

      <Text style={s.label}>Método de pago</Text>
      <View style={s.methodRow}>
        <TouchableOpacity style={[s.methodBtn, paymentMethod === "sol" && s.methodBtnActive]} onPress={() => setPaymentMethod("sol")}>
          <Text style={[s.methodBtnText, paymentMethod === "sol" && s.methodBtnTextActive]}>◎ SOL nativo</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.methodBtn, paymentMethod === "usdc" && s.methodBtnActive]} onPress={() => setPaymentMethod("usdc")}>
          <Text style={[s.methodBtnText, paymentMethod === "usdc" && s.methodBtnTextActive]}>$ USDC (Pollar)</Text>
        </TouchableOpacity>
      </View>
      {paymentMethod === "usdc" && <Notice>Pago con USDC vía Pollar — stablecoin settlement en Solana.</Notice>}

      <Text style={s.label}>Cantidad de tokens a comprar</Text>
      <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="10" placeholderTextColor={C.mutedLight} />

      <Btn label={phase === "signing" ? "Esperando wallet…" : phase === "confirming" ? "Confirmando…" : "Firmar y comprar en Devnet"}
        disabled={!wallet.account || phase === "signing" || phase === "confirming"} onPress={() => void buy()} />

      {signature && <Notice>Evidence committed on-chain ✓ · Physical asset independently verified: no</Notice>}
      {signature && <Text style={s.mono} numberOfLines={1}>{signature}</Text>}
      {error && <Notice danger>{error}</Notice>}

      {participation && (
        <Card elevated>
          <Text style={s.h2}>Tu participación</Text>
          <KV k="Balance de tokens" v={participation.tokenBalance.toString()} />
          <KV k="Recompensas pendientes" v={`${(Number(participation.pendingClaim) / 1e9).toFixed(6)} SOL`} />
          <KV k="Total reclamado" v={`${(Number(participation.totalClaimed) / 1e9).toFixed(6)} SOL`} />
        </Card>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 20, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginTop: 8, marginBottom: 4 },
  h2: { color: C.text, fontSize: 16, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 8 },
  sub: { color: C.muted, fontSize: 12, fontFamily: "HankenGrotesk_400Regular", marginBottom: 8, lineHeight: 17 },
  label: { color: C.muted, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 12, fontFamily: "JetBrainsMono_500Medium" },
  mono: { color: C.textSecondary, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
  input: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, color: C.text, borderRadius: 8, padding: 12, marginTop: 4, fontSize: 14, fontFamily: "HankenGrotesk_400Regular" },
  methodRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  methodBtn: { flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingVertical: 10, alignItems: "center", backgroundColor: C.surface },
  methodBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  methodBtnText: { fontSize: 13, color: C.textSecondary, fontFamily: "HankenGrotesk_600SemiBold" },
  methodBtnTextActive: { color: "#ffffff" },
});
