// Firecrawl integration for solar data verification
// Fetches external solar irradiance data for a given location

const FIRECRAWL_API_KEY = process.env.EXPO_PUBLIC_FIRECRAWL_API_KEY || "";

export interface SolarDataResult {
  location: string;
  annualIrradiance: string | null; // kWh/m²/year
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
    // Use Firecrawl search to find solar irradiance data for the location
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
      // Extract irradiance value from search results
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

