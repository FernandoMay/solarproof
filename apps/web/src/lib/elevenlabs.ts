// ElevenLabs integration for web app - uses Netlify Function proxy (no API key in client)
export async function generateProjectNarration(project: {
  name: string;
  locationLabel?: string;
  capacityKw?: number | null;
  energyKwhDeclared?: number | null;
  evidenceCount: number;
  status: string;
}): Promise<{ audioUrl: string | null; error?: string }> {
  const text = `Este proyecto es ${project.name}, ubicado en ${project.locationLabel || "ubicación no proporcionada"}. ` +
    `Capacidad declarada: ${project.capacityKw ? project.capacityKw + " kilowatts" : "no proporcionada"}. ` +
    `Energía declarada: ${project.energyKwhDeclared ? project.energyKwhDeclared + " kilowatt horas" : "no proporcionada"}. ` +
    `Evidencia: ${project.evidenceCount} registro${project.evidenceCount !== 1 ? "s" : ""} comprometido${project.evidenceCount !== 1 ? "s" : ""} on-chain. ` +
    `Estado: ${project.status}. ` +
    `La evidencia fue comprometida en Solana Devnet con hash SHA-256. ` +
    `Esto no verifica la instalación física, la autenticidad del documento, ni la producción de energía.`;

  try {
    const response = await fetch("/.netlify/functions/elevenlabs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return { audioUrl: null, error: data.error || `API error: ${response.status}` };
    }

    const data = await response.json();
    if (!data.audioBase64) {
      return { audioUrl: null, error: "No audio returned" };
    }

    const binaryString = atob(data.audioBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/mpeg" });
    const audioUrl = URL.createObjectURL(blob);
    return { audioUrl };
  } catch (e) {
    return { audioUrl: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export const isElevenLabsEnabled = (): boolean => true; // Always available via proxy
