// Firecrawl integration for web app - solar data verification
const FIRECRAWL_API_KEY = import.meta.env.VITE_FIRECRAWL_API_KEY || "";

export interface SolarDataResult {
  location: string;
  annualIrradiance: string | null;
  source: string;
  fetchedAt: string;
  error?: string;
}

export async function fetchSolarIrradiance(location: string): Promise<SolarDataResult> {
  const result: SolarDataResult = {
    location,
    annualIrradiance: null,
    source: "Firecrawl",
    fetchedAt: new Date().toISOString(),
  };

  if (!FIRECRAWL_API_KEY) {
    result.error = "Firecrawl API key not configured";
    return result;
  }

  try {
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
      result.error = `Firecrawl API error: ${response.status}`;
      return result;
    }

    const data = await response.json();
    const results = data?.data || [];

    if (results.length > 0) {
      const snippet = results[0]?.description || results[0]?.markdown || "";
      const irradianceMatch = snippet.match(/(\d+\.?\d*)\s*kWh/i);
      if (irradianceMatch) {
        result.annualIrradiance = irradianceMatch[1] + " kWh/m²/year";
      } else {
        result.annualIrradiance = "Data found (see source)";
      }
      result.source = results[0]?.url || "Firecrawl Search";
    } else {
      result.annualIrradiance = "No data found";
      result.source = "Firecrawl Search";
    }
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
  }

  return result;
}

export const isFirecrawlEnabled = (): boolean => FIRECRAWL_API_KEY.length > 0;
