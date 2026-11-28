import { createClient } from "@supabase/supabase-js";

// Supabase config — set via env or replace with your project credentials
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = (SUPABASE_URL && SUPABASE_ANON_KEY)
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

export const isSupabaseEnabled = (): boolean => supabase !== null;

// Types for Supabase tables
export interface SupabaseProject {
  id: string;
  project_pda: string;
  name: string;
  location_label: string | null;
  capacity_kw: number | null;
  energy_kwh_declared: number | null;
  status: string;
  evidence_count: number;
  price_lamports: string | null;
  total_supply: string | null;
  minted: string | null;
  creator: string;
  network: string;
  created_at: string;
  updated_at: string;
}

export interface SupabaseEvidence {
  id: string;
  project_pda: string;
  evidence_pda: string;
  evidence_id: number;
  sha256_hex: string;
  uri: string;
  evidence_type: string;
  issuer_label: string;
  issued_at: string | null;
  committed_at: string;
  version: number;
  status: string;
}

export interface SupabaseActivity {
  id: string;
  wallet: string;
  signature: string;
  label: string;
  cluster: string;
  created_at: string;
}

// Helper: sync project from on-chain to Supabase
export async function syncProjectToSupabase(project: {
  publicKey: string;
  name: string;
  locationLabel?: string;
  capacityKw?: bigint | null;
  energyKwhDeclared?: bigint | null;
  status: string;
  evidenceCount: number;
  priceLamports: bigint;
  totalSupply: bigint;
  minted: bigint;
  creator: string;
  network: string;
}): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from("projects").upsert({
      project_pda: project.publicKey,
      name: project.name,
      location_label: project.locationLabel || null,
      capacity_kw: project.capacityKw ? Number(project.capacityKw) : null,
      energy_kwh_declared: project.energyKwhDeclared ? Number(project.energyKwhDeclared) : null,
      status: project.status,
      evidence_count: project.evidenceCount,
      price_lamports: project.priceLamports.toString(),
      total_supply: project.totalSupply.toString(),
      minted: project.minted.toString(),
      creator: project.creator,
      network: project.network,
      updated_at: new Date().toISOString(),
    }, { onConflict: "project_pda" });
  } catch (e) {
    console.warn("Supabase sync failed:", e);
  }
}

// Helper: log activity
export async function logActivity(wallet: string, signature: string, label: string, cluster: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from("activity").insert({
      wallet, signature, label, cluster,
    });
  } catch (e) {
    console.warn("Supabase activity log failed:", e);
  }
}

// Helper: fetch projects from Supabase (fast discovery)
export async function fetchProjectsFromSupabase(): Promise<SupabaseProject[]> {
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data || [];
  } catch {
    return [];
  }
}
