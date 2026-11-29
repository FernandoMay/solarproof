// Firecrawl integration for web app - uses Netlify Function proxy (no API key in client)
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

  try {
    const response = await fetch("/.netlify/functions/firecrawl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ location }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      result.error = data.error || `API error: ${response.status}`;
      return result;
    }

    const data = await response.json();
    result.annualIrradiance = data.annualIrradiance;
    result.source = data.source || "Firecrawl Search";
    result.fetchedAt = data.fetchedAt || result.fetchedAt;
    if (data.error) result.error = data.error;
  } catch (e) {
    result.error = e instanceof Error ? e.message : String(e);
  }

  return result;
}

export const isFirecrawlEnabled = (): boolean => true; // Always available via proxy
