// ElevenLabs integration for voice narration of solar projects

const ELEVENLABS_API_KEY = process.env.EXPO_PUBLIC_ELEVENLABS_API_KEY || "";

export async function generateProjectNarration(project: {
  name: string;
  locationLabel?: string;
  capacityKw?: number | null;
  energyKwhDeclared?: number | null;
  evidenceCount: number;
  status: string;
}): Promise<{ audioUrl: string | null; error?: string }> {
  if (!ELEVENLABS_API_KEY) {
    return { audioUrl: null, error: "ElevenLabs API key not configured" };
  }

  const text = `Este proyecto es ${project.name}, ubicado en ${project.locationLabel || "ubicación no proporcionada"}. ` +
    `Capacidad declarada: ${project.capacityKw ? project.capacityKw + " kilowatts" : "no proporcionada"}. ` +
    `Energía declarada: ${project.energyKwhDeclared ? project.energyKwhDeclared + " kilowatt horas" : "no proporcionada"}. ` +
    `Evidencia: ${project.evidenceCount} registro${project.evidenceCount !== 1 ? "s" : ""} comprometido${project.evidenceCount !== 1 ? "s" : ""} on-chain. ` +
    `Estado: ${project.status}. ` +
    `La evidencia fue comprometida en Solana Devnet con hash SHA-256. ` +
    `Esto no verifica la instalación física, la autenticidad del documento, ni la producción de energía. ` +
    `SolarProof hace la procedencia de la información solar inspectable.`;

  try {
    const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_monolingual_v1",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5,
        },
      }),
    });

    if (!response.ok) {
      return { audioUrl: null, error: `ElevenLabs API error: ${response.status}` };
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    return { audioUrl: url };
  } catch (e) {
    return { audioUrl: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export const isElevenLabsEnabled = (): boolean => ELEVENLABS_API_KEY.length > 0;
