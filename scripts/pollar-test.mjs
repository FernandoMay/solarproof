import { PollarClient } from "@pollar/core";
const client = new PollarClient({ apiKey: "pub_testnet_d53c1f83aed8aec8d02780f01e9ae9af", stellarNetwork: "testnet" });
await client.ready();
console.log("Network:", client.getNetwork());
try {
  const config = await client.getAppConfig();
  console.log("App config keys:", Object.keys(config || {}));
} catch (e) {
  console.log("getAppConfig error:", e.message);
}
console.log("Has sendPayment:", typeof client.sendPayment);
