import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from "react-native";
import { useMobileWallet } from "@wallet-ui/react-native-kit";
import { Btn, Card, KV, Notice, C, SectionHeader } from "../components/ui";
import { address } from "@solana/kit";
import { confirmSignature } from "../lib/chain";
import { CLUSTER, PROGRAM_ID, getRpc } from "../config";
import { findProjectPda, fetchAccountData, decodeProject, encodeDepositRevenue, encodeWithdrawSales, encodeUpdateEnergy } from "@solarproof/solana";
import { explorerTxUrl } from "@solarproof/solana";

type Mode = "deposit" | "withdraw" | "energy";

export function CreatorDashboardScreen({ project, projectId, onBack, onDone }:
  { project: string; projectId: bigint; onBack: () => void; onDone: (signature: string, title: string) => void }) {
  const wallet = useMobileWallet();
  const [mode, setMode] = useState<Mode>("deposit");
  const [projectData, setProjectData] = useState<any>(null);
  const [amount, setAmount] = useState("");
  const [energyDelta, setEnergyDelta] = useState("");
  const [phase, setPhase] = useState<"idle" | "signing" | "confirming" | "confirmed" | "failed" | "unknown">("idle");
  const [error, setError] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [pda] = await findProjectPda(PROGRAM_ID, projectId);
        const acct = await fetchAccountData(getRpc(), pda);
        if (acct) setProjectData(decodeProject(acct.data));
      } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    })();
  }, [project]);

  const isCreator = wallet.account && projectData && wallet.account.address === projectData.creator;

  async function submit() {
    setError(null);
    if (!wallet.account) { setError("Conecta una wallet primero."); return; }
    if (!isCreator) { setError("Solo el creador del proyecto puede realizar esta operación."); return; }

    setPhase("signing");
    try {
      let ix;
      if (mode === "deposit") {
        const amt = Number(amount);
        if (!Number.isInteger(amt) || amt <= 0) { setError("Cantidad inválida."); setPhase("idle"); return; }
        const { encodeDepositRevenue } = await import("@solarproof/solana");
        ix = await encodeDepositRevenue({ depositor: address(wallet.account.address), programId: PROGRAM_ID, projectId, amount: BigInt(amt), energyDelta: 0n });
      } else if (mode === "withdraw") {
        const amt = Number(amount);
        if (!Number.isInteger(amt) || amt <= 0) { setError("Cantidad inválida."); setPhase("idle"); return; }
        const { encodeWithdrawSales } = await import("@solarproof/solana");
        ix = await encodeWithdrawSales({ caller: address(wallet.account.address), programId: PROGRAM_ID, projectId, amount: BigInt(amt) });
      } else {
        const delta = Number(energyDelta);
        if (!Number.isInteger(delta) || delta <= 0) { setError("Delta de energía inválido."); setPhase("idle"); return; }
        const { encodeUpdateEnergy } = await import("@solarproof/solana");
        ix = await encodeUpdateEnergy({ caller: address(wallet.account.address), programId: PROGRAM_ID, projectId, energyDelta: BigInt(delta) });
      }

      const sigs = await wallet.sendTransactions([ix]);
      const sig = typeof sigs === "string" ? sigs : (sigs as unknown as string[])[0];
      setSignature(sig); setPhase("confirming");

      const status = await confirmSignature(sig);
      if (status === "confirmed" || status === "finalized") {
        setPhase("confirmed"); onDone(sig, mode === "deposit" ? "deposit_revenue" : mode === "withdraw" ? "withdraw_sales" : "update_energy");
      } else if (status === "failed") { setPhase("failed"); setError("Transacción fallida on-chain."); }
      else { setPhase("unknown"); setError("Confirmación agotada. Reconcilia antes de reintentar."); }
    } catch (e) { setPhase("unknown"); setError(e instanceof Error ? e.message : String(e)); }
  }

  return (
    <View style={{ backgroundColor: C.bg }}>
      <Btn label="← Volver" ghost onPress={onBack} />
      <Text style={s.h1}>Creator Dashboard</Text>
      <Text style={s.sub}>Solana {CLUSTER} · Solo el creador del proyecto puede ejecutar estas operaciones.</Text>

      <Notice>Operaciones de creador: depositar ingresos, retirar ventas, actualizar energía. Cada transacción requiere firma de wallet.</Notice>

      {projectData && (
        <Card elevated>
          <Text style={s.projectName}>{projectData.name}</Text>
          <KV k="Creator" v={projectData.creator} mono />
          <KV k="Minted" v={projectData.minted.toString()} />
          <KV k="Ventas acum." v={`${(Number(projectData.salesBalance) / 1e9).toFixed(4)} SOL`} />
          <KV k="Ingresos totales" v={`${(Number(projectData.totalRevenue) / 1e9).toFixed(4)} SOL`} />
          <KV k="Energía (declarada)" v={projectData.energyKwhDeclared !== null ? `${projectData.energyKwhDeclared.toString()} kWh` : "No proporcionada"} />
        </Card>
      )}

      {!wallet.account ? <Notice danger>Conecta una wallet (Profile → Conectar).</Notice> : null}
      {wallet.account && !isCreator && <Notice danger>Solo el creador del proyecto ({projectData?.creator?.slice(0, 8)}…) puede ejecutar estas operaciones.</Notice>}

      {/* Mode selector */}
      <View style={s.modeRow}>
        {(["deposit", "withdraw", "energy"] as Mode[]).map((m) => (
          <TouchableOpacity key={m} style={[s.modeBtn, mode === m && s.modeBtnActive]} onPress={() => setMode(m)}>
            <Text style={[s.modeBtnText, mode === m && s.modeBtnTextActive]}>
              {m === "deposit" ? "Depositar" : m === "withdraw" ? "Retirar" : "Energía"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {mode === "deposit" && (
        <>
          <Text style={s.label}>Cantidad a depositar (lamports)</Text>
          <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="500000000" placeholderTextColor={C.mutedLight} />
          <Notice>Deposita ingresos para distribución proporcional a los holders. Actualiza reward_per_token on-chain.</Notice>
        </>
      )}
      {mode === "withdraw" && (
        <>
          <Text style={s.label}>Cantidad a retirar (lamports)</Text>
          <TextInput style={s.input} value={amount} onChangeText={setAmount} keyboardType="number-pad" placeholder="500000000" placeholderTextColor={C.mutedLight} />
          <Notice>Retira el saldo de ventas acumulado. Solo el creador puede ejecutar esta operación.</Notice>
        </>
      )}
      {mode === "energy" && (
        <>
          <Text style={s.label}>Delta de energía (kWh)</Text>
          <TextInput style={s.input} value={energyDelta} onChangeText={setEnergyDelta} keyboardType="number-pad" placeholder="1000" placeholderTextColor={C.mutedLight} />
          <Notice>Actualiza la producción energética declarada (acumulativa). No es una medición independiente.</Notice>
        </>
      )}

      <Btn label={phase === "signing" ? "Esperando wallet…" : phase === "confirming" ? "Confirmando…" : "Firmar y ejecutar"}
        disabled={!wallet.account || !isCreator || phase === "signing" || phase === "confirming"} onPress={() => void submit()} />

      {signature && <Notice success>Evidence committed on-chain ✓ · Physical asset independently verified: no</Notice>}
      {signature && <Text style={s.mono} numberOfLines={1}>{signature}</Text>}
      {error && <Notice danger>{error}</Notice>}
    </View>
  );
}

const s = StyleSheet.create({
  h1: { color: C.text, fontSize: 22, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 4 },
  sub: { color: C.muted, fontSize: 13, fontFamily: "HankenGrotesk_400Regular", marginBottom: 12, lineHeight: 19 },
  projectName: { color: C.text, fontSize: 18, fontWeight: "700", fontFamily: "SpaceGrotesk_700Bold", marginBottom: 8 },
  label: { color: C.muted, fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 12, fontFamily: "JetBrainsMono_500Medium" },
  mono: { color: C.textSecondary, fontSize: 11, fontFamily: "JetBrainsMono_400Regular", marginTop: 4 },
  input: { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, color: C.text, borderRadius: 8, padding: 12, marginTop: 4, fontSize: 14, fontFamily: "HankenGrotesk_400Regular" },
  modeRow: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 4 },
  modeBtn: { flex: 1, borderWidth: 1, borderColor: C.border, borderRadius: 8, paddingVertical: 10, alignItems: "center", backgroundColor: C.surface },
  modeBtnActive: { backgroundColor: C.primary, borderColor: C.primary },
  modeBtnText: { fontSize: 13, color: C.textSecondary, fontFamily: "HankenGrotesk_600SemiBold" },
  modeBtnTextActive: { color: "#ffffff" },
});
