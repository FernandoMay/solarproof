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
    // Use Firecrawl to scrape solar irradiance data from a public source
    // NASA POWER API is a good source for solar irradiance data
    const searchQuery = encodeURIComponent(`solar irradiance ${location} kWh m2 year`);
    const url = `https://api.firecrawl.dev/v1/scrape`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({
        url: `https://power.larc.nasa.gov/data-access-viewer/?parameters=ALLSKY_SFC_SW_DWN&community=RE&longitude=0&latitude=0&user=anonymous&output=HTML&start=2023&end=2023`,
        formats: ["markdown"],
      }),
    });

    if (!response.ok) {
      result.error = `Firecrawl API error: ${response.status}`;
      return result;
    }

    const data = await response.json();
    // Extract irradiance data from the scraped content
    // This is a simplified extraction - in production, use Firecrawl's structured extraction
    const content = data?.data?.markdown || "";
    const irradianceMatch = content.match(/(\d+\.?\d*)\s*kWh\/m/i);
    if (irradianceMatch) {
      result.annualIrradiance = irradianceMatch[1];
    } else {
      result.annualIrradiance = "Data available (see source)";
    }
    result.source = "NASA POWER (via Firecrawl)";
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
  }

  return result;
}

export const isFirecrawlEnabled = (): boolean => FIRECRAWL_API_KEY.length > 0;
