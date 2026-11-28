import React, { useState, useEffect } from "react";
import { PollarProvider, SendModal, WalletButton, usePollar } from "@pollar/react";
import { PollarClient } from "@pollar/core";

const POLLAR_API_KEY = import.meta.env.VITE_POLLAR_API_KEY || "";

// Initialize Pollar client
let pollarClient: PollarClient | null = null;

function getPollarClient(): PollarClient | null {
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

// Component that shows Pollar payment
export function PollarPaymentSection({ projectPda }: { projectPda: string }) {
  const client = getPollarClient();
  const [showSend, setShowSend] = useState(false);
  const [status, setStatus] = useState<string>("checking");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!client) {
      setStatus("not_configured");
      return;
    }
    client.ready().then(() => {
      setReady(true);
      setStatus("ready");
    }).catch((e) => {
      setStatus("error: " + e.message);
    });
  }, [client]);

  if (!POLLAR_API_KEY) {
    return (
      <div className="notice">
        <span className="muted small">Pollar no configurado. Setea VITE_POLLAR_API_KEY en Netlify.</span>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="notice">
        <span className="muted small">Inicializando Pollar...</span>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 12 }}>
      <PollarProvider client={client!}>
        <div style={{ marginBottom: 8 }}>
          <WalletButton />
        </div>
        <button className="btn" onClick={() => setShowSend(true)} style={{ width: "100%" }}>
            💳 Pagar con Pollar (USDC/stablecoin)
        </button>
        {showSend && <SendModal onClose={() => setShowSend(false)} />}
      </PollarProvider>
      <div className="notice">
        <span className="muted small">
          Pollar proporciona wallet + payment rails + stablecoin settlement en Solana.
          Estado: {status}
        </span>
      </div>
    </div>
  );
}
