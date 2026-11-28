import { useCallback, useEffect, useState } from "react";
import { verifyEvidence, type VerifyResult } from "@solarproof/evidence";
import { address } from "@solana/kit";
import {
  loadProtocolConfig, loadProjects, loadProject, loadEvidence, loadEvidenceForProject,
  addressExplorer, txExplorer, type LoadState,
} from "./lib/chain.js";
import type { ProjectAccount, EvidenceAccount, ProtocolConfigAccount } from "@solarproof/solana";
import { PROGRAM_ID, CLUSTER, RPC_URL } from "./config.js";
import { PollarPaymentSection } from "./PollarIntegration.js";

type Tab = "explore" | "evidence" | "proof" | "about";

export default function App() {
  const [tab, setTab] = useState<Tab>("explore");
  const [config, setConfig] = useState<LoadState<ProtocolConfigAccount>>({ kind: "loading" });
  const [projects, setProjects] = useState<LoadState<Array<ProjectAccount & { publicKey: string }>>>({ kind: "loading" });
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<{ project: string; evidenceId: bigint } | null>(null);

  const reload = useCallback(async () => {
    setConfig({ kind: "loading" });
    setProjects({ kind: "loading" });
    const [c, p] = await Promise.all([loadProtocolConfig(), loadProjects()]);
    setConfig(c);
    setProjects(p);
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const protocolLabel = PROGRAM_ID;

  return (
    <>
      <header className="top">
        <div className="inner">
          <span className="brand">☀️ NikoSun SolarProof</span>
          <span className="badge devnet">Solana {CLUSTER}</span>
          <span className="badge muted mono truncate" style={{ maxWidth: 240 }} title={protocolLabel}>{short(protocolLabel)}</span>
          <span className="spread" />
          <button className="btn ghost" onClick={() => void reload()}>Refresh</button>
        </div>
      </header>

      <div className="container">
        <nav className="tabs">
          <button className={tab === "explore" ? "active" : ""} onClick={() => { setTab("explore"); setSelectedProject(null); }}>Explore</button>
          <button className={tab === "evidence" ? "active" : ""} onClick={() => setTab("evidence")}>Evidence</button>
          <button className={tab === "proof" ? "active" : ""} onClick={() => setTab("proof")}>Proof</button>
          <button className={tab === "about" ? "active" : ""} onClick={() => setTab("about")}>About / Methodology</button>
        </nav>

        <div className="notice">
          <strong>Discover. Verify. Participate. Prove.</strong> All records shown are <strong>Solana {CLUSTER}</strong>.
          A hash match proves <em>file integrity against an on-chain commitment</em> — not physical installation, document authenticity, energy production, legal title, or returns.
        </div>

        <ProtocolStatus config={config} />

        {tab === "explore" && (
          selectedProject
            ? <ProjectView key={selectedProject} projectKey={selectedProject}
                onBack={() => setSelectedProject(null)}
                onOpenEvidence={(p, id) => { setSelectedEvidence({ project: p, evidenceId: id }); setTab("evidence"); }} />
            : <ExploreView projects={projects} onOpen={(k) => setSelectedProject(k)} />
        )}

        {tab === "evidence" && (
          selectedEvidence
            ? <EvidenceView project={selectedEvidence.project} evidenceId={selectedEvidence.evidenceId} onBack={() => setSelectedEvidence(null)} />
            : <EvidenceBrowser projects={projects} onOpen={(p, id) => setSelectedEvidence({ project: p, evidenceId: id })} />
        )}

        {tab === "proof" && <ProofView config={config} programId={protocolLabel} cluster={CLUSTER} rpcUrl={RPC_URL} />}

        {tab === "about" && <AboutView />}
      </div>
    </>
  );
}

function ProtocolStatus({ config }: { config: LoadState<ProtocolConfigAccount> }) {
  if (config.kind === "loading") return <div className="notice">Loading protocol status…</div>;
  if (config.kind === "unavailable") return <div className="notice danger">RPC unavailable: {config.error}</div>;
  if (config.kind === "not_found") return <div className="notice danger">ProtocolConfig not found. Program may not be initialized on {CLUSTER}.</div>;
  return (
    <div className="notice">
      Protocol v{config.data.version} · {config.data.paused ? <span className="badge bad">PAUSED</span> : <span className="badge ok">ACTIVE</span>}
      {" "}· admin <span className="mono">{short(config.data.admin)}</span> · projects {config.data.projectCount.toString()}
    </div>
  );
}

function ExploreView({ projects, onOpen }: { projects: LoadState<Array<ProjectAccount & { publicKey: string }>>; onOpen: (k: string) => void }) {
  if (projects.kind === "loading") return <div className="empty">Loading projects…</div>;
  if (projects.kind === "unavailable") return <div className="notice danger">Could not load projects: {projects.error}</div>;
  if (projects.kind === "not_found") return <div className="empty">No projects.</div>;
  if (projects.data.length === 0) return <div className="empty">No projects registered on {CLUSTER} yet.</div>;
  return (
    <div className="grid">
      {projects.data.map((p) => (
        <button key={p.publicKey} className="card" style={{ textAlign: "left" }} onClick={() => onOpen(p.publicKey)}>
          <div className="row spread">
            <h3>{p.name}</h3>
            <StatusBadge status={p.status} />
          </div>
          <div className="sub">{p.locationLabel || "Location not provided"}</div>
          <dl className="kv">
            <dt>Capacity</dt><dd>{p.capacityKw !== null ? `${p.capacityKw.toString()} kW (declared)` : "Not provided"}</dd>
            <dt>Energy</dt><dd>{p.energyKwhDeclared !== null ? `${p.energyKwhDeclared.toString()} kWh (declared)` : "Not provided"}</dd>
            <dt>Evidence</dt><dd>{p.evidenceCount}</dd>
            <dt>Creator</dt><dd className="mono">{short(p.creator)}</dd>
          </dl>
          <div className="muted small mono truncate">{p.publicKey}</div>
        </button>
      ))}
    </div>
  );
}

function ProjectView({ projectKey, onBack, onOpenEvidence }: { projectKey: string; onBack: () => void; onOpenEvidence: (p: string, id: bigint) => void }) {
  // projectKey is the PDA; derive id is unknown, so read directly
  const [state, setState] = useState<LoadState<ProjectAccount & { publicKey: string }>>({ kind: "loading" });
  const [evidence, setEvidence] = useState<LoadState<Array<EvidenceAccount & { publicKey: string }>>>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { fetchAccountData, decodeProject, PROGRAM_ID: _ } = await import("@solarproof/solana");
        const { getRpc } = await import("./config.js");
        const acct = await fetchAccountData(getRpc(), address(projectKey));
        if (cancelled) return;
        if (!acct) { setState({ kind: "not_found" }); return; }
        const proj = { ...decodeProject(acct.data), publicKey: projectKey };
        setState({ kind: "ok", data: proj, slot: acct.slot });
        setEvidence(await loadEvidenceForProject(projectKey));
      } catch (e) { if (!cancelled) setState({ kind: "unavailable", error: e instanceof Error ? e.message : String(e) }); }
    })();
    return () => { cancelled = true; };
  }, [projectKey]);

  if (state.kind === "loading") return <div className="empty">Loading project…</div>;
  if (state.kind === "not_found") return <div className="empty">Project not found. <button className="btn ghost" onClick={onBack}>Back</button></div>;
  if (state.kind === "unavailable") return <div className="notice danger">{state.error}</div>;
  const p = state.data;
  return (
    <section className="card">
      <div className="row spread"><button className="btn ghost" onClick={onBack}>← Back</button><StatusBadge status={p.status} /></div>
      <h1>{p.name}</h1>
      <div className="muted">{p.locationLabel || "Location not provided"}</div>
      <dl className="kv">
        <dt>Project PDA</dt><dd className="mono"><a className="plain" href={addressExplorer(p.publicKey)} target="_blank" rel="noreferrer">{p.publicKey}</a></dd>
        <dt>Project ID</dt><dd>{p.projectId.toString()}</dd>
        <dt>Creator</dt><dd className="mono"><a className="plain" href={addressExplorer(p.creator)} target="_blank" rel="noreferrer">{p.creator}</a></dd>
        <dt>Capacity (declared)</dt><dd>{p.capacityKw !== null ? `${p.capacityKw.toString()} kW` : "Not provided"}</dd>
        <dt>Energy (declared)</dt><dd>{p.energyKwhDeclared !== null ? `${p.energyKwhDeclared.toString()} kWh` : "Not provided"}</dd>
        <dt>Created</dt><dd>{formatTs(p.createdAt)}</dd>
        <dt>Updated</dt><dd>{formatTs(p.updatedAt)}</dd>
        <dt>Evidence count</dt><dd>{p.evidenceCount}</dd>
        <dt>Precio</dt><dd>{(Number(p.priceLamports) / 1e9).toFixed(4)} SOL</dd>
        <dt>Supply total</dt><dd>{p.totalSupply.toString()}</dd>
        <dt>Minted</dt><dd>{p.minted.toString()}</dd>
        <dt>Mín. compra</dt><dd>{p.minPurchase.toString()}</dd>
        <dt>Ventas acum.</dt><dd>{(Number(p.salesBalance) / 1e9).toFixed(4)} SOL</dd>
        <dt>Ingresos totales</dt><dd>{(Number(p.totalRevenue) / 1e9).toFixed(4)} SOL</dd>
      <dt>Confidence</dt><dd><span className="badge warn">Creator-declared</span></dd>
      </dl>
      <h2>Contribuir con Pollar (USDC)</h2>
      <PollarPaymentSection projectPda={p.publicKey} projectName={p.name} recipient={p.creator} />
      {p.descriptionUri && <p className="small muted mono truncate">description: {p.descriptionUri}</p>}
      <div className="notice">Capacity and energy values are <strong>creator-declared</strong>. SolarProof does not independently verify the physical installation or production.</div>

      <h2>Evidence</h2>
      {evidence.kind === "loading" && <div className="empty">Loading evidence…</div>}
      {evidence.kind === "ok" && evidence.data.length === 0 && <div className="empty">No evidence committed.</div>}
      {evidence.kind === "ok" && evidence.data.map((e) => (
        <button key={e.publicKey} className="card" style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 10 }} onClick={() => onOpenEvidence(p.publicKey, e.evidenceId)}>
          <div className="row spread"><strong>#{e.evidenceId.toString()} · v{e.version}</strong><EvidenceStatusBadge status={e.status} /></div>
          <div className="small muted">{e.issuerLabel || "Unknown issuer"} · {typeLabel(e.evidenceType)}</div>
          <div className="mono small truncate">sha256: {e.sha256Hex}</div>
        </button>
      ))}
    </section>
  );
}

function EvidenceBrowser({ projects, onOpen }: { projects: LoadState<Array<ProjectAccount & { publicKey: string }>>; onOpen: (p: string, id: bigint) => void }) {
  if (projects.kind !== "ok") return <div className="empty">Load a project in Explore to see its evidence.</div>;
  return (
    <section className="card">
      <h2>Evidence</h2>
      <p className="muted small">Select a project in Explore, then choose an evidence record.</p>
      {projects.data.map((p) => <div key={p.publicKey} className="small mono truncate">{p.name}: {p.evidenceCount} evidence · {short(p.publicKey)}</div>)}
    </section>
  );
}

function EvidenceView({ project, evidenceId, onBack }: { project: string; evidenceId: bigint; onBack: () => void }) {
  const [state, setState] = useState<LoadState<EvidenceAccount & { publicKey: string }>>({ kind: "loading" });
  const [verify, setVerify] = useState<VerifyResult | null>(null);
  const [artifactUrl, setArtifactUrl] = useState("");
  const [file, setFile] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const s = await loadEvidence(project, evidenceId);
      if (!cancelled) { setState(s); if (s.kind === "ok") setArtifactUrl(s.data.uri); }
    })();
    return () => { cancelled = true; };
  }, [project, evidenceId]);

  if (state.kind === "loading") return <div className="empty">Loading evidence…</div>;
  if (state.kind === "not_found") return <div className="empty">Evidence not found. <button className="btn ghost" onClick={onBack}>Back</button></div>;
  if (state.kind === "unavailable") return <div className="notice danger">{state.error}</div>;
  const e = state.data;

  async function runVerify() {
    const r = await verifyEvidence({
      committed: { sha256Hex: e.sha256Hex, status: e.status },
      fetchArtifact: async () => {
        if (file) return file;
        if (!artifactUrl) return null;
        const res = await fetch(artifactUrl);
        if (!res.ok) return null;
        return new Uint8Array(await res.arrayBuffer());
      },
    });
    setVerify(r);
  }

  return (
    <section className="card">
      <div className="row spread"><button className="btn ghost" onClick={onBack}>← Back</button><EvidenceStatusBadge status={e.status} /></div>
      <h1>Evidence #{e.evidenceId.toString()} · v{e.version}</h1>
      <dl className="kv">
        <dt>Evidence PDA</dt><dd className="mono"><a className="plain" href={addressExplorer(e.publicKey)} target="_blank" rel="noreferrer">{e.publicKey}</a></dd>
        <dt>Project</dt><dd className="mono truncate"><a className="plain" href={addressExplorer(e.project)} target="_blank" rel="noreferrer">{e.project}</a></dd>
        <dt>Type</dt><dd>{typeLabel(e.evidenceType)}</dd>
        <dt>Issuer (self-declared)</dt><dd>{e.issuerLabel || "Unknown"}</dd>
        <dt>Submitter</dt><dd className="mono truncate"><a className="plain" href={addressExplorer(e.submitter)} target="_blank" rel="noreferrer">{e.submitter}</a></dd>
        <dt>Issued at</dt><dd>{e.issuedAt !== null ? formatTs(e.issuedAt) : "Not provided"}</dd>
        <dt>Committed at</dt><dd>{formatTs(e.committedAt)}</dd>
        <dt>Version</dt><dd>{e.version}{e.supersedes ? ` (supersedes ${short(e.supersedes)})` : ""}</dd>
        <dt>Confidence</dt><dd><span className="badge warn">Creator-submitted · not independently attested</span></dd>
      </dl>
      <label>SHA-256 committed on-chain</label>
      <div className="mono" style={{ wordBreak: "break-all" }}>{e.sha256Hex}</div>
      {e.uri && <><label>Artifact URI</label><div className="mono small truncate">{e.uri}</div></>}

      <h2>Verify integrity</h2>
      <label>Artifact URL (optional; otherwise use local file)</label>
      <input value={artifactUrl} onChange={(ev) => setArtifactUrl(ev.target.value)} placeholder="https://… or leave empty and pick a file" />
      <div style={{ marginTop: 8 }}>
        <input type="file" onChange={async (ev) => {
          const f = ev.target.files?.[0];
          if (!f) { setFile(null); setFileName(""); return; }
          setFile(new Uint8Array(await f.arrayBuffer())); setFileName(f.name);
        }} />
        {fileName && <div className="small muted">Using local file: {fileName}</div>}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => void runVerify()}>Verify on this device</button>
      </div>
      {verify && (
        <div className={`notice ${verify.status === "MATCH" ? "" : "danger"}`} style={{ marginTop: 12 }}>
          <strong>{verify.status}</strong>
          {verify.status === "MATCH" && <div className="small">{verify.caveat}</div>}
          {verify.expectedDigest && <div className="mono small truncate">expected: {verify.expectedDigest}</div>}
          {verify.actualDigest && <div className="mono small truncate">actual: {verify.actualDigest}</div>}
          <div className="small muted">Evidence committed on-chain ✓ · Physical asset independently verified: <strong>no</strong></div>
        </div>
      )}
    </section>
  );
}

function ProofView({ config, programId, cluster, rpcUrl }: { config: LoadState<ProtocolConfigAccount>; programId: string; cluster: string; rpcUrl: string }) {
  return (
    <section className="card">
      <h1>Public proof</h1>
      <p className="muted">Everything SolarProof records is readable directly from Solana RPC — no indexer is the source of truth.</p>
      <dl className="kv">
        <dt>Cluster</dt><dd>{cluster}</dd>
        <dt>RPC</dt><dd className="mono small truncate">{rpcUrl}</dd>
        <dt>Program ID</dt><dd className="mono"><a className="plain" href={addressExplorer(programId)} target="_blank" rel="noreferrer">{programId}</a></dd>
        <dt>ProtocolConfig</dt><dd>{config.kind === "ok" ? `v${config.data.version} · ${config.data.paused ? "paused" : "active"} · ${config.data.projectCount.toString()} projects` : config.kind}</dd>
      </dl>
      <h2>How to verify independently</h2>
      <pre>{`# Program
solana program show ${programId} --url ${cluster}

# ProtocolConfig PDA: seeds ["config"]
# Project PDA:        seeds ["project", u64le(project_id)]
# Evidence PDA:       seeds ["evidence", project_pubkey, u64le(evidence_id)]

# Recompute an evidence digest from exact bytes:
sha256sum <artifact-file>
# compare with Evidence.sha256 (hex) on-chain.`}</pre>
      <h2>Legacy historical proof (Stellar)</h2>
      <p className="small muted">
        NikoSun's original Stellar Testnet evidence pack is a <strong>separate historical snapshot</strong> (ledger 4,856,253, observed 2026-09-24) and is <strong>not</strong> Solana proof.
        Source: <a href="https://github.com/FernandoMay/niko-sun-stellar" target="_blank" rel="noreferrer">niko-sun-stellar</a>.
      </p>
    </section>
  );
}

function AboutView() {
  return (
    <section className="card">
      <h1>About / Methodology</h1>
      <p><strong>NikoSun SolarProof</strong> is a Solana Mobile + Solana Devnet experience converting solar projects into inspectable, evidence-backed records. It is a <strong>new Solana implementation informed by the existing NikoSun Stellar prototype</strong>; it does not migrate Stellar balances or claims.</p>
      <h2>What a commitment proves</h2>
      <ul>
        <li>A specific wallet committed a 32-byte SHA-256 digest + compact metadata to a Solana program at a specific slot/transaction.</li>
        <li>If you obtain the exact source bytes, you can independently recompute the digest and compare.</li>
      </ul>
      <h2>What it does NOT prove</h2>
      <ul>
        <li>That a physical solar plant exists or is operating.</li>
        <li>That a document is authentic or issued by a trusted party.</li>
        <li>That reported generation/capacity figures are accurate.</li>
        <li>Legal title, fractional ownership, investment rights, returns, carbon credits, or IoT-verified telemetry.</li>
      </ul>
      <h2>Verification states</h2>
      <p className="mono small">MATCH · MISMATCH · UNAVAILABLE · INVALID_METADATA · NOT_COMMITTED</p>
      <p className="small muted">MATCH = integrity match only; does not certify factual accuracy.</p>
      <h2>Confidence labels</h2>
      <p className="small">Creator-declared · Document-supported · Independently attested · Unknown. MVP records are creator-submitted.</p>
      <h2>Mobile-first</h2>
      <p className="small">The companion Android app (Solana Mobile) reproduces discover → verify → connect wallet → commit evidence on Devnet → prove, in under two minutes. See <span className="mono">apps/mobile</span>.</p>
      <h2>Honesty</h2>
      <p className="small">Unknown values are shown as “Not provided”, never as 0. Failed RPC and not-found states are explicit. Nothing here is investment advice or a real-money product.</p>
    </section>
  );
}

function StatusBadge({ status }: { status: string }) {
  const cls = status === "active" ? "ok" : status === "paused" ? "warn" : "muted";
  return <span className={`badge ${cls}`}>{status}</span>;
}
function EvidenceStatusBadge({ status }: { status: string }) {
  const cls = status === "committed" ? "ok" : status === "revoked" ? "bad" : "warn";
  return <span className={`badge ${cls}`}>{status}</span>;
}
function typeLabel(t: string): string { return t.replace(/_/g, " "); }
function short(s: string, n = 6): string { return s.length > 2 * n + 1 ? `${s.slice(0, n)}…${s.slice(-n)}` : s; }
function formatTs(unixSeconds: bigint | number): string {
  const n = typeof unixSeconds === "bigint" ? Number(unixSeconds) : unixSeconds;
  if (!Number.isFinite(n) || n <= 0) return "Not provided";
  return new Date(n * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC");
}
