// Pollar integration for stablecoin payments on Solana
// Pollar provides wallet + payment rails + stablecoin settlement on Solana
// SDK: @pollar/core + @pollar/react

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

export async function checkPollarHealth(): Promise<boolean> {
  if (!POLLAR_API_KEY) return false;
  try {
    const { PollarClient } = await import("@pollar/core");
    const client = new PollarClient({ apiKey: POLLAR_API_KEY, stellarNetwork: "testnet" });
    await client.ready();
    const config = await client.getAppConfig();
    return !!config;
  } catch (e) {
    console.warn("Pollar health check failed:", e);
    return false;
  }
}

export const isPollarEnabled = (): boolean => POLLAR_API_KEY.length > 0;

// Pollar payment requires user authentication + wallet creation.
// For the hackathon, we initialize the client and check health.
// Full payment flow requires Pollar account setup (login, wallet creation).
export async function pollarPaymentStatus(): Promise<{ available: boolean; message: string }> {
  if (!POLLAR_API_KEY) {
    return { available: false, message: "Pollar API key not configured" };
  }
  try {
    const health = await checkPollarHealth();
    if (health) {
      return { available: true, message: "Pollar client initialized. Full payment flow requires user authentication." };
    }
    return { available: false, message: "Pollar health check failed" };
  } catch (e) {
    return { available: false, message: e instanceof Error ? e.message : String(e) };
  }
}
