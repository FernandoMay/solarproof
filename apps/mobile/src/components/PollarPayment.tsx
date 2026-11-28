import React, { useState } from "react";
import { Linking, Text, TextInput, StyleSheet } from "react-native";
import { WalletButton, usePollar } from "@pollar/react-native";
import { explorerTxUrl } from "@solarproof/solana";
import { CLUSTER } from "../config";
import { Btn, Card, Notice, C } from "./ui";

const POLLAR_USDC_MINT =
  process.env.EXPO_PUBLIC_POLLAR_SOLANA_USDC_MINT ||
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

type Props = {
  projectName: string;
  projectPda: string;
  recipient: string;
  onDone: (signature: string, title: string) => void;
};

type Phase = "idle" | "sending" | "pending" | "failed";

export function PollarMobilePayment({ projectName, projectPda, recipient, onDone }: Props) {
  const { isAuthenticated, wallets, sendPayment, configStatus, configError, retryConfig } = usePollar();
  const solanaWallet = wallets.find((wallet) => wallet.chain === "SOLANA");
  const [amount, setAmount] = useState("1.00");
  const [phase, setPhase] = useState<Phase>("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function pay() {
    if (!solanaWallet) {
      setError("Primero inicia sesión y crea una wallet Solana en Pollar.");
      return;
    }
    const baseUnits = parseUsdcAmount(amount);
    if (!baseUnits) {
      setError("Importe inválido. Usa USDC con hasta 6 decimales.");
      setPhase("failed");
      return;
    }
    setPhase("sending");
    setError("");
    setMessage("");
    setHash(null);
    try {
      const outcome = await sendPayment({
        chain: "SOLANA",
        destination: recipient,
        amount: baseUnits,
        mint: POLLAR_USDC_MINT,
      });
      if (outcome.status === "success") {
        setHash(outcome.hash);
        setMessage("Pago USDC confirmado por Pollar en Solana Devnet.");
        setPhase("idle");
        onDone(outcome.hash, "Pollar USDC contribution");
      } else if (outcome.status === "pending") {
        setHash(outcome.hash);
        setMessage("Pago enviado, pero aún pendiente de confirmación. No lo reenvíes todavía.");
        setPhase("pending");
      } else if (outcome.status === "cosign_pending") {
        setMessage("La aprobación de firma sigue pendiente en Pollar.");
        setPhase("pending");
      } else {
        setError(outcome.details || outcome.message || outcome.code || "Pollar no pudo completar el pago.");
        setPhase("failed");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setPhase("failed");
    }
  }

  const busy = phase === "sending";

  return (
    <Card>
      <Text style={styles.title}>Pollar · USDC on Solana</Text>
      <WalletButton />
      <Text style={styles.meta}>Proyecto: {projectName}</Text>
      <Text style={styles.meta}>Creator: {recipient}</Text>
      <Text style={styles.meta}>Project PDA: {projectPda}</Text>
      <Text style={styles.meta}>Devnet · USDC mint: {POLLAR_USDC_MINT}</Text>

      {configStatus === "loading" && <Notice>Pollar está cargando la configuración de la aplicación…</Notice>}
      {configStatus === "error" && (
        <Notice danger>
          Pollar no pudo cargar la configuración: {configError || "error desconocido"}
          <Btn label="Reintentar configuración" ghost onPress={retryConfig} />
        </Notice>
      )}
      {!isAuthenticated && <Notice>Inicia sesión en Pollar con el botón anterior.</Notice>}
      {isAuthenticated && !solanaWallet && <Notice>Sesión activa. Usa el menú de WalletButton para crear la wallet Solana; Pollar respeta la política de custodia configurada por la aplicación.</Notice>}
      {solanaWallet && (
        <>
          <Text style={styles.meta}>Wallet: {solanaWallet.address}</Text>
          <Text style={styles.label}>Importe USDC</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="1.00"
            placeholderTextColor={C.mutedLight}
            editable={!busy}
            style={styles.input}
          />
          <Btn label={phase === "sending" ? "Firmando y enviando…" : "Enviar USDC con Pollar"} disabled={busy || phase === "pending" || configStatus !== "ready"} onPress={() => void pay()} />
        </>
      )}

      {message ? <Notice>{message}</Notice> : null}
      {error ? <Notice danger>{error}</Notice> : null}
      {hash ? (
        <Btn label="Abrir transacción en Solana Explorer" ghost onPress={() => void Linking.openURL(explorerTxUrl(hash, CLUSTER))} />
      ) : null}
      <Text style={styles.disclaimer}>
        Este es un pago USDC al wallet del creador. No ejecuta la compra nativa SOL ni crea una cuenta Participation.
      </Text>
    </Card>
  );
}

function parseUsdcAmount(value: string): string | null {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(value.trim());
  if (!match) return null;
  const units = BigInt(match[1]) * 1_000_000n + BigInt((match[2] || "").padEnd(6, "0") || "0");
  return units > 0n ? units.toString() : null;
}

const styles = StyleSheet.create({
  title: { color: C.text, fontSize: 16, fontWeight: "700", marginBottom: 8 },
  meta: { color: C.muted, fontSize: 11, marginTop: 4, fontFamily: "JetBrainsMono_400Regular" },
  label: { color: C.muted, fontSize: 11, marginTop: 12, textTransform: "uppercase" },
  input: { backgroundColor: C.surface2, borderColor: C.border, borderWidth: 1, borderRadius: 8, color: C.text, padding: 12, marginTop: 4 },
  disclaimer: { color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 12 },
});
