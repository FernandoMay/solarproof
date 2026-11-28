// Partner integrations: Supabase, Firecrawl, ElevenLabs, Pollar
// Each is optional and degrades gracefully if not configured.

export { supabase, isSupabaseEnabled, syncProjectToSupabase, logActivity, fetchProjectsFromSupabase } from "./supabase";
export { fetchSolarIrradiance, isFirecrawlEnabled } from "./firecrawl";
export { generateProjectNarration, isElevenLabsEnabled } from "./elevenlabs";
