// Pollar integration for stablecoin payments on Solana
// Pollar provides wallet + payment rails + stablecoin settlement on Solana
// SDK: @pollar/core (works in React Native with expo adapters)

const POLLAR_API_KEY = process.env.EXPO_PUBLIC_POLLAR_API_KEY || "";

export interface PollarPaymentResult {
  signature: string | null;
  error?: string;
  status: "success" | "pending" | "failed";
}

export async function initPollarClient(): Promise<{ id: string; basePath: string } | null> {
  if (!POLLAR_API_KEY) return null;
  try {
    const { PollarClient } = await import("@pollar/core");
    const client = new PollarClient({ apiKey: POLLAR_API_KEY, stellarNetwork: "testnet" });
    await client.ready();
    return { id: client.id, basePath: client.basePath };
  } catch (e) {
    console.warn("Pollar init failed:", e);
    return null;
  }
}

export async function checkPollarHealth(): Promise<{ available: boolean; message: string }> {
  if (!POLLAR_API_KEY) {
    return { available: false, message: "Pollar API key not configured" };
  }
  try {
    const { PollarClient } = await import("@pollar/core");
    const client = new PollarClient({ apiKey: POLLAR_API_KEY, stellarNetwork: "testnet" });
    await client.ready();
    // Try to get app config as health check
    try {
      const config = await client.getAppConfig();
      if (config) {
        return { available: true, message: `Pollar client ready (id: ${client.id}). App config loaded.` };
      }
    } catch (e) {
      // getAppConfig might fail due to origin restrictions on native
      // But client.ready() succeeded, so client is functional
      return { available: true, message: `Pollar client ready (id: ${client.id}). Note: full payment flow requires Pollar account setup.` };
    }
    return { available: true, message: `Pollar client ready (id: ${client.id})` };
  } catch (e) {
    return { available: false, message: e instanceof Error ? e.message : String(e) };
  }
}

export const isPollarEnabled = (): boolean => POLLAR_API_KEY.length > 0;
