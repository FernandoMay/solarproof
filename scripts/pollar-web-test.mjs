// Test Pollar from a web-like context
import { PollarClient } from "@pollar/core";

const client = new PollarClient({ apiKey: "pub_testnet_d53c1f83aed8aec8d02780f01e9ae9af", stellarNetwork: "testnet" });
await client.ready();
console.log("Client ready, id:", client.id);

try {
  const config = await client.getAppConfig();
  console.log("App config:", JSON.stringify(config).slice(0, 300));
} catch (e) {
  console.log("getAppConfig error:", e.message);
}

// Check if login is needed
const authState = client.getAuthState();
console.log("Auth state:", JSON.stringify(authState));
