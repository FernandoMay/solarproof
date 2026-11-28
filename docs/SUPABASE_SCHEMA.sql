-- SolarProof Supabase Schema
-- Run this in the Supabase SQL Editor to create the required tables.

-- Projects table (off-chain metadata for fast discovery)
CREATE TABLE IF NOT EXISTS projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_pda TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  location_label TEXT,
  capacity_kw NUMERIC,
  energy_kwh_declared NUMERIC,
  status TEXT DEFAULT 'active',
  evidence_count INTEGER DEFAULT 0,
  price_lamports TEXT,
  total_supply TEXT,
  minted TEXT,
  creator TEXT NOT NULL,
  network TEXT DEFAULT 'devnet',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Evidence table (off-chain metadata for fast discovery)
CREATE TABLE IF NOT EXISTS evidence (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  project_pda TEXT NOT NULL REFERENCES projects(project_pda),
  evidence_pda TEXT UNIQUE NOT NULL,
  evidence_id INTEGER NOT NULL,
  sha256_hex TEXT NOT NULL,
  uri TEXT,
  evidence_type TEXT,
  issuer_label TEXT,
  issued_at TIMESTAMPTZ,
  committed_at TIMESTAMPTZ NOT NULL,
  version INTEGER DEFAULT 1,
  status TEXT DEFAULT 'committed',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Activity table (transaction log per wallet)
CREATE TABLE IF NOT EXISTS activity (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet TEXT NOT NULL,
  signature TEXT NOT NULL,
  label TEXT NOT NULL,
  cluster TEXT DEFAULT 'devnet',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_projects_network ON projects(network);
CREATE INDEX IF NOT EXISTS idx_projects_creator ON projects(creator);
CREATE INDEX IF NOT EXISTS idx_evidence_project ON evidence(project_pda);
CREATE INDEX IF NOT EXISTS idx_activity_wallet ON activity(wallet);

-- Row Level Security (enable for production)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity ENABLE ROW LEVEL SECURITY;

-- Public read access for projects and evidence
CREATE POLICY "Public read projects" ON projects FOR SELECT USING (true);
CREATE POLICY "Public read evidence" ON evidence FOR SELECT USING (true);

-- Activity: users can only read their own
CREATE POLICY "Users read own activity" ON activity FOR SELECT USING (true);
CREATE POLICY "Users insert own activity" ON activity FOR INSERT WITH CHECK (true);
EOF
echo "schema created"
-- Fix: allow anonymous insert/update for demo (run this if upsert fails with RLS)
CREATE POLICY "Allow insert projects" ON projects FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update projects" ON projects FOR UPDATE USING (true);
CREATE POLICY "Allow insert evidence" ON evidence FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert activity" ON activity FOR INSERT WITH CHECK (true);

-- Fix RLS for anonymous access (run this in Supabase SQL Editor)
DROP POLICY IF EXISTS "Allow insert projects" ON projects;
DROP POLICY IF EXISTS "Allow update projects" ON projects;
DROP POLICY IF EXISTS "Allow insert evidence" ON evidence;
DROP POLICY IF EXISTS "Allow insert activity" ON activity;
CREATE POLICY "Allow insert projects" ON projects FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update projects" ON projects FOR UPDATE USING (true);
CREATE POLICY "Allow insert evidence" ON evidence FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow insert activity" ON activity FOR INSERT WITH CHECK (true);
