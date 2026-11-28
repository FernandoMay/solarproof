import React, { useState, useEffect } from "react";
import { PollarProvider, SendModal, WalletButton, usePollar } from "@pollar/react";
import { PollarClient } from "@pollar/core";

const POLLAR_API_KEY = import.meta.env.VITE_POLLAR_API_KEY || "";

// Pollar client instance
let pollarClient: PollarClient | null = null;

export function initPollarClient(): PollarClient | null {
  if (!POLLAR_API_KEY) return null;
  if (pollarClient) return pollarClient;
  try {
    pollarClient = new PollarClient({ apiKey: POLLAR_API_KEY, stellarNetwork: "testnet" });
    return pollarClient;
  } catch (e) {
    console.warn("Pollar init failed:", e);
    return null;
  }
}

export function isPollarEnabled(): boolean {
  return POLLAR_API_KEY.length > 0;
}

// Component that shows Pollar payment option
export function PollarPaymentButton({ projectPda, amount }: { projectPda: string; amount: string }) {
  const [showSend, setShowSend] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const client = initPollarClient();

  if (!client) {
    return (
      <div className="notice">
        <span className="muted small">Pollar no configurado. Setea VITE_POLLAR_API_KEY en Netlify.</span>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button className="btn" onClick={() => setShowSend(true)} style={{ width: "100%" }}>
        💳 Pagar con Pollar (USDC)
      </button>
      {showSend && (
        <SendModal onClose={() => setShowSend(false)} />
      )}
      {status && <div className="notice">{status}</div>}
    </div>
  );
}
