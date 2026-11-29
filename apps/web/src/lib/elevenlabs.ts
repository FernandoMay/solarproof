// ElevenLabs integration for web app - voice narration
const ELEVENLABS_API_KEY = import.meta.env.VITE_ELEVENLABS_API_KEY || "";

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
    `Esto no verifica la instalación física, la autenticidad del documento, ni la producción de energía.`;

  try {
    const response = await fetch("https://api.elevenlabs.io/v1/text-to-speech/EXAVITQu4vr4xnSDxMaL", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": ELEVENLABS_API_KEY,
      },
      body: JSON.stringify({
        text,
        model_id: "eleven_flash_v2_5",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5,
        },
      }),
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      return { audioUrl: null, error: `ElevenLabs API error: ${response.status}` };
    }

    const arrayBuffer = await response.arrayBuffer();
    const blob = new Blob([arrayBuffer], { type: "audio/mpeg" });
    const audioUrl = URL.createObjectURL(blob);
    return { audioUrl };
  } catch (e) {
    return { audioUrl: null, error: e instanceof Error ? e.message : String(e) };
  }
}

export const isElevenLabsEnabled = (): boolean => ELEVENLABS_API_KEY.length > 0;
