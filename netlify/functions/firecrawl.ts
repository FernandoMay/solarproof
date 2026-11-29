import type { Handler } from "@netlify/functions";

const FIRECRAWL_API_KEY = process.env.FIRECRAWL_API_KEY || "";

export const handler: Handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  if (!FIRECRAWL_API_KEY) {
    return { statusCode: 503, body: JSON.stringify({ error: "Firecrawl not configured" }) };
  }

  try {
    const { location } = JSON.parse(event.body || "{}");
    if (!location) {
      return { statusCode: 400, body: JSON.stringify({ error: "Location required" }) };
    }

    const response = await fetch("https://api.firecrawl.dev/v1/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        query: `solar irradiance ${location} kWh m2 year annual`,
        limit: 3,
      }),
    });

    if (!response.ok) {
      return { statusCode: response.status, body: JSON.stringify({ error: `Firecrawl API error: ${response.status}` }) };
    }

    const data = await response.json();
    const results = data?.data || [];
    let annualIrradiance = null;
    let source = "Firecrawl Search";

    if (results.length > 0) {
      const snippet = results[0]?.description || results[0]?.markdown || "";
      const match = snippet.match(/(\d+\.?\d*)\s*kWh/i);
      annualIrradiance = match ? match[1] + " kWh/m²/year" : "Data found (see source)";
      source = results[0]?.url || "Firecrawl Search";
    } else {
      annualIrradiance = "No data found";
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location, annualIrradiance, source, fetchedAt: new Date().toISOString() }),
    };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e instanceof Error ? e.message : String(e) }) };
  }
};
