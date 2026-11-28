import React, { useState } from "react";
import { PollarProvider, WalletButton, usePollar } from "@pollar/react";
import { txExplorer } from "./lib/chain.js";

const POLLAR_API_KEY = import.meta.env.VITE_POLLAR_API_KEY || "";
const SOLANA_USDC_MINT =
  import.meta.env.VITE_POLLAR_SOLANA_USDC_MINT ||
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"; // Circle USDC on Solana Devnet

type Props = {
  projectPda: string;
  projectName: string;
  recipient: string;
};

type PaymentPhase = "idle" | "creating_wallet" | "sending" | "confirmed" | "pending" | "failed";

export function PollarPaymentSection({ projectPda, projectName, recipient }: Props) {
  if (!POLLAR_API_KEY) {
    return (
      <div className="notice">
        <span className="muted small">
          Pollar no está configurado. Añade la publishable app key VITE_POLLAR_API_KEY en Netlify.
        </span>
      </div>
    );
  }

  return (
    <PollarProvider client={{ apiKey: POLLAR_API_KEY }}>
      <PollarPaymentForm projectPda={projectPda} projectName={projectName} recipient={recipient} />
    </PollarProvider>
  );
}

function PollarPaymentForm({ projectPda, projectName, recipient }: Props) {
  const {
    isAuthenticated,
    wallets,
    createWallet,
    openLoginModal,
    sendPayment,
    configStatus,
    retryConfig,
  } = usePollar();

  const solanaWallet = wallets.find((wallet) => wallet.chain === "SOLANA");
  const [amount, setAmount] = useState("1.00");
  const [phase, setPhase] = useState<PaymentPhase>("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function provisionWallet() {
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    if (solanaWallet) return;

    setPhase("creating_wallet");
    setError("");
    setMessage("");
    try {
      const wallet = await createWallet();
      setMessage(`Wallet Pollar creada: ${wallet.address}`);
      setPhase("idle");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setPhase("failed");
    }
  }

  async function pay() {
    if (!isAuthenticated) {
      openLoginModal();
      return;
    }
    if (!solanaWallet) {
      await provisionWallet();
      return;
    }

    const baseUnits = parseUsdcAmount(amount);
    if (!baseUnits) {
      setError("Importe inválido. Usa USDC con hasta 6 decimales y un valor mayor que cero.");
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
        mint: SOLANA_USDC_MINT,
      });

      if (outcome.status === "success") {
        setHash(outcome.hash);
        setMessage("Pago USDC confirmado por Pollar en Solana Devnet.");
        setPhase("confirmed");
      } else if (outcome.status === "pending") {
        setHash(outcome.hash);
        setMessage("Pollar envió el pago; la confirmación sigue pendiente. No vuelvas a enviarlo todavía.");
        setPhase("pending");
      } else if (outcome.status === "cosign_pending") {
        setMessage("La firma está pendiente de aprobación en Pollar.");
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

  const busy = phase === "creating_wallet" || phase === "sending";

  return (
    <section style={{ marginTop: 12 }}>
      <div className="row spread" style={{ alignItems: "center", gap: 12 }}>
        <strong>Pollar · USDC on Solana</strong>
        <WalletButton />
      </div>

      {configStatus === "loading" && (
        <div className="notice"><span className="muted small">Cargando configuración de Pollar…</span></div>
      )}
      {configStatus === "error" && (
        <div className="notice danger">
          <span className="small">Pollar no pudo cargar la configuración de esta aplicación. Revisa que la app tenga Solana habilitado y que el dominio esté en Allowed Origins.</span>
          <button className="btn ghost" onClick={retryConfig}>Reintentar</button>
        </div>
      )}

      <div className="notice">
        <div className="small">Proyecto: <strong>{projectName}</strong></div>
        <div className="small mono truncate">Creator wallet: {recipient}</div>
        <div className="small mono truncate">Project PDA: {projectPda}</div>
        <div className="small muted">Red: Solana Devnet · Activo: USDC · Mint: {SOLANA_USDC_MINT}</div>
      </div>

      {!isAuthenticated && (
        <div className="notice">
          <span className="small">Inicia sesión con Pollar para crear o conectar tu wallet Solana.</span>
          <button className="btn" onClick={openLoginModal}>Conectar con Pollar</button>
        </div>
      )}

      {isAuthenticated && !solanaWallet && (
        <div className="notice">
          <span className="small">Sesión Pollar activa, pero aún no hay wallet Solana.</span>
          <button className="btn" disabled={busy || configStatus !== "ready"} onClick={() => void provisionWallet()}>
            {phase === "creating_wallet" ? "Creando wallet…" : "Crear wallet Solana"}
          </button>
        </div>
      )}

      {solanaWallet && (
        <>
          <div className="notice">
            <span className="small">Wallet Solana: <span className="mono">{solanaWallet.address}</span></span>
          </div>
          <label className="small" htmlFor="pollar-usdc-amount">Importe USDC</label>
          <input
            id="pollar-usdc-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="1.00"
            disabled={busy}
          />
          <button className="btn" style={{ width: "100%", marginTop: 8 }} disabled={busy || configStatus !== "ready"} onClick={() => void pay()}>
            {phase === "sending" ? "Firmando y enviando…" : phase === "creating_wallet" ? "Creando wallet…" : "Enviar USDC con Pollar"}
          </button>
        </>
      )}

      {message && <div className="notice">{message}</div>}
      {error && <div className="notice danger">{error}</div>}
      {hash && (
        <div className="notice">
          <div className="small">Transaction signature</div>
          <a className="plain mono small" href={txExplorer(hash)} target="_blank" rel="noreferrer">{hash}</a>
        </div>
      )}

      <p className="small muted">
        Este flujo transfiere USDC directamente al wallet del creador. Es un pago real verificable en Devnet,
        pero no ejecuta la instrucción purchase de SolarProof ni crea una participación. Para comprar participación,
        usa el flujo nativo SOL del protocolo.
      </p>
    </section>
  );
}

function parseUsdcAmount(value: string): string | null {
  const trimmed = value.trim();
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(trimmed);
  if (!match) return null;
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] || "").padEnd(6, "0") || "0");
  const units = whole * 1_000_000n + fraction;
  return units > 0n ? units.toString() : null;
}
