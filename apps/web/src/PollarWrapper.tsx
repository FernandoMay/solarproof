import React, { useState, useEffect } from "react";
import { PollarProvider } from "@pollar/react";
import { PollarClient } from "@pollar/core";
import { PollarPaymentButton } from "./PollarPayment";

const POLLAR_API_KEY = import.meta.env.VITE_POLLAR_API_KEY || "";

export function PollarSection({ projectPda, amount }: { projectPda: string; amount: string }) {
  const [client, setClient] = useState<PollarClient | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!POLLAR_API_KEY) return;
    try {
      const c = new PollarClient({ apiKey: POLLAR_API_KEY, stellarNetwork: "testnet" });
      c.ready().then(() => {
        setClient(c);
        setReady(true);
      }).catch((e) => {
        console.warn("Pollar ready failed:", e);
      });
    } catch (e) {
      console.warn("Pollar init failed:", e);
    }
  }, []);

  if (!POLLAR_API_KEY) {
    return (
      <div className="notice">
        <span className="muted small">Pollar no configurado. Setea VITE_POLLAR_API_KEY en Netlify para habilitar pagos USDC.</span>
      </div>
    );
  }

  if (!ready || !client) {
    return (
      <div className="notice">
        <span className="muted small">Inicializando Pollar...</span>
      </div>
    );
  }

  return (
    <PollarProvider client={client}>
      <PollarPaymentButton projectPda={projectPda} amount={amount} />
    </PollarProvider>
  );
}
