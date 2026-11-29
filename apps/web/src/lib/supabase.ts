// Supabase integration for web app
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const isSupabaseEnabled = (): boolean => !!(SUPABASE_URL && SUPABASE_ANON_KEY);

export interface SupabaseProject {
  id: string;
  project_pda: string;
  name: string;
  location_label: string | null;
  capacity_kw: number | null;
  evidence_count: number;
  status: string;
  creator: string;
  network: string;
}

export async function fetchProjectsFromSupabase(): Promise<SupabaseProject[]> {
  if (!isSupabaseEnabled()) return [];
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?select=*&order=created_at.desc`, {
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}
