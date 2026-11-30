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
import { fetchSolarIrradiance, isFirecrawlEnabled, type SolarDataResult } from "./lib/firecrawl.js";
import { generateProjectNarration, isElevenLabsEnabled } from "./lib/elevenlabs.js";

type Tab = "explore" | "evidence" | "proof" | "about";

export default function App() {
  const [tab, setTab] = useState<Tab>("explore");
  const [config, setConfig] = useState<LoadState<ProtocolConfigAccount>>({ kind: "loading" });
  const [projects, setProjects] = useState<LoadState<Array<ProjectAccount & { publicKey: string }>>>({ kind: "loading" });
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [selectedEvidence, setSelectedEvidence] = useState<{ project: string; evidenceId: bigint } | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("solarproof-theme") as "light" | "dark") || "light";
    }
    return "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("solarproof-theme", theme);
  }, [theme]);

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
          <a href="/" className="brand-link">
            <img src="/solana-mobile-logo.jpg" alt="Solana Mobile" className="brand-logo" />
            <div className="brand-text">
              <div className="brand-name">NIKO<span className="brand-accent">SUN</span> <span className="brand-sub">SolarProof</span></div>
              <div className="brand-tag">Powered by Solana</div>
            </div>
          </a>
          <div className="header-right">
            <span className="network-indicator devnet"><span className="dot" /> {CLUSTER}</span>
            <button className="wallet-btn" title="Connect Solana wallet (mobile app)">
              🔗 Connect Wallet
            </button>
            <button className="theme-toggle" onClick={() => setTheme(t => t === "light" ? "dark" : "light")} title="Toggle dark mode">
              {theme === "light" ? "🌙" : "☀️"}
            </button>
            <button className="btn ghost small" onClick={() => void reload()}>↻ Refresh</button>
          </div>
        </div>
      </header>

      <div className="container">
        {/* Hero */}
        <section className="hero">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            <span className="hero-badge-text">SOLANA {CLUSTER.toUpperCase()} • DEVNET</span>
          </div>
          <h1 className="hero-title">Discover solar projects.{" "}<span className="hero-gradient-text">Verify their evidence.</span></h1>
          <p className="hero-sub">Inspect on-chain commitments, verify SHA-256 hashes locally, and participate in solar projects — all on Solana Devnet.</p>
          <div className="hero-actions">
            <a href="#projects" className="btn">Explore Projects</a>
            <a href="#proof" className="btn ghost">Public Proof</a>
          </div>
          {config.kind === "ok" && (
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="hero-stat-value">{config.data.projectCount.toString()}</span>
                <span className="hero-stat-label">Projects</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-value">v{config.data.version}</span>
                <span className="hero-stat-label">Protocol</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-value">{config.data.paused ? "Paused" : "Active"}</span>
                <span className="hero-stat-label">Status</span>
              </div>
            </div>
          )}
        </section>

        <ProtocolStatus config={config} onRetry={() => void reload()} />

        <nav className="tabs" role="tablist" aria-label="Main navigation">
          <button role="tab" aria-selected={tab === "explore"} className={tab === "explore" ? "active" : ""} onClick={() => { setTab("explore"); setSelectedProject(null); }}>Explore</button>
          <button role="tab" aria-selected={tab === "evidence"} className={tab === "evidence" ? "active" : ""} onClick={() => setTab("evidence")}>Evidence</button>
          <button role="tab" aria-selected={tab === "proof"} className={tab === "proof" ? "active" : ""} onClick={() => setTab("proof")}>Proof</button>
          <button role="tab" aria-selected={tab === "about"} className={tab === "about" ? "active" : ""} onClick={() => setTab("about")}>About</button>
        </nav>

        {tab === "explore" && (
          selectedProject
            ? <ProjectView key={selectedProject} projectKey={selectedProject}
                onBack={() => setSelectedProject(null)}
                onOpenEvidence={(p, id) => { setSelectedEvidence({ project: p, evidenceId: id }); setTab("evidence"); }} />
            : <ExploreView projects={projects} onOpen={(k) => setSelectedProject(k)} onRetry={() => void reload()} />
        )}

        {tab === "evidence" && (
          selectedEvidence
            ? <EvidenceView project={selectedEvidence.project} evidenceId={selectedEvidence.evidenceId} onBack={() => setSelectedEvidence(null)} />
            : <EvidenceBrowser projects={projects} onOpen={(p, id) => setSelectedEvidence({ project: p, evidenceId: id })} />
        )}

        {tab === "proof" && <ProofView config={config} programId={protocolLabel} cluster={CLUSTER} rpcUrl={RPC_URL} />}

        {tab === "about" && <AboutView />}
      </div>

      <footer className="site-footer">
        <div className="inner">
          <div>
            <h4>SolarProof</h4>
            <a href="https://github.com/FernandoMay/solarproof" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://solarproof.netlify.app/" target="_blank" rel="noreferrer">Web App</a>
            <a href="https://explorer.solana.com/?cluster=devnet" target="_blank" rel="noreferrer">Solana Explorer</a>
          </div>
          <div>
            <h4>Resources</h4>
            <a href="https://github.com/FernandoMay/solarproof#readme" target="_blank" rel="noreferrer">Documentation</a>
            <a href="https://github.com/FernandoMay/solarproof/releases" target="_blank" rel="noreferrer">Releases</a>
            <a href="https://github.com/FernandoMay/solarproof/blob/main/PROTOCOL.md" target="_blank" rel="noreferrer">Protocol Spec</a>
          </div>
          <div>
            <h4>Network</h4>
            <span className="network-indicator devnet"><span className="dot" /> Solana Devnet</span>
            <p className="small muted" style={{ marginTop: 8 }}>Program: BbuLUjYJ...22Tu</p>
          </div>
          <div className="copyright">
            SolarProof — Devnet only. No real-money investment. Creator-declared data, not independently verified. Apache-2.0.
          </div>
        </div>
      </footer>
    </>
  );
}

function ProtocolStatus({ config, onRetry }: { config: LoadState<ProtocolConfigAccount>; onRetry: () => void }) {
  if (config.kind === "loading") return (
    <div className="protocol-bar">
      {[1,2,3,4].map(i => (
        <div key={i} className="protocol-item">
          <div className="skeleton skeleton-text" style={{ width: 60 }} />
          <div className="skeleton skeleton-text" style={{ width: 40, height: 20 }} />
        </div>
      ))}
    </div>
  );
  if (config.kind === "unavailable") return (
    <div className="error-state">
      <h3>RPC unavailable</h3>
      <p>{config.error}</p>
      <button className="btn ghost small" onClick={onRetry}>Retry</button>
    </div>
  );
  if (config.kind === "not_found") return <div className="notice danger">ProtocolConfig not found. Program may not be initialized on {CLUSTER}.</div>;
  return (
    <div className="protocol-bar">
      <div className="protocol-item">
        <span className="protocol-label">Protocol</span>
        <span className="protocol-value">v{config.data.version}</span>
      </div>
      <div className="protocol-item">
        <span className="protocol-label">Status</span>
        {config.data.paused ? <span className="badge bad">PAUSED</span> : <span className="badge ok">ACTIVE</span>}
      </div>
      <div className="protocol-item">
        <span className="protocol-label">Projects</span>
        <span className="protocol-value">{config.data.projectCount.toString()}</span>
      </div>
      <div className="protocol-item">
        <span className="protocol-label">Admin</span>
        <span className="mono small">{short(config.data.admin)}</span>
      </div>
    </div>
  );
}

function ExploreView({ projects, onOpen, onRetry }: { projects: LoadState<Array<ProjectAccount & { publicKey: string }>>; onOpen: (k: string) => void; onRetry: () => void }) {
  if (projects.kind === "loading") return (
    <div className="grid">
      {[1,2,3].map(i => (
        <div key={i} className="card skeleton-card">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-text" style={{ width: "80%" }} />
          <div className="skeleton skeleton-text" style={{ width: "60%" }} />
          <div className="skeleton skeleton-text" style={{ width: "40%" }} />
        </div>
      ))}
    </div>
  );
  if (projects.kind === "unavailable") return (
    <div className="error-state">
      <h3>Could not load projects</h3>
      <p>{projects.error}</p>
      <button className="btn ghost small" onClick={onRetry}>Retry</button>
    </div>
  );
  if (projects.kind === "not_found") return (
    <div className="empty-state">
      <div className="icon">☀</div>
      <h3>No projects yet</h3>
      <p>No solar projects are registered on {CLUSTER}. Check back later or create one via the mobile app.</p>
    </div>
  );
  if (projects.data.length === 0) return (
    <div className="empty-state">
      <div className="icon">☀</div>
      <h3>No projects yet</h3>
      <p>No solar projects are registered on {CLUSTER}. Check back later or create one via the mobile app.</p>
    </div>
  );
  return (
    <>
      <div id="projects" className="section-header">
        <div className="section-badge"><span className="dot" /> Estado On-chain</div>
        <h2>Proyectos Solares</h2>
        <p className="muted">Project IDs derivados de next_project_id - 1. Sin fallback de datos para proyectos no disponibles.</p>
      </div>
      <div className="grid">
        {projects.data.map((p) => (
          <button key={p.publicKey} className="card project-card" onClick={() => onOpen(p.publicKey)}>
            <div className="card-header">
              <div className="card-icon">☀</div>
              <div className="card-info">
                <h3>{p.name}</h3>
                <div className="sub">{p.locationLabel || "Location not provided"}</div>
              </div>
              <StatusBadge status={p.status} />
            </div>
            <div className="stats-row">
              <div className="stat">
                <div className="stat-label">CAPACIDAD</div>
                <div className="stat-value">{p.capacityKw !== null ? `${p.capacityKw.toString()} kW` : "N/D"}</div>
              </div>
              <div className="stat">
                <div className="stat-label">EVIDENCIA</div>
                <div className="stat-value">{p.evidenceCount}</div>
              </div>
              <div className="stat">
                <div className="stat-label">PRECIO</div>
                <div className="stat-value">{(Number(p.priceLamports) / 1e9).toFixed(2)} SOL</div>
              </div>
            </div>
            <div className="card-footer">
              <span className="mono small truncate">{short(p.publicKey, 8)}</span>
              <span className="view-link">Ver proyecto →</span>
            </div>
          </button>
        ))}
      </div>

      <footer className="site-footer">
        <div className="inner">
          <div>
            <h4>SolarProof</h4>
            <a href="https://github.com/FernandoMay/solarproof" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://solarproof.netlify.app/" target="_blank" rel="noreferrer">Web App</a>
            <a href="https://explorer.solana.com/?cluster=devnet" target="_blank" rel="noreferrer">Solana Explorer</a>
          </div>
          <div>
            <h4>Resources</h4>
            <a href="https://github.com/FernandoMay/solarproof#readme" target="_blank" rel="noreferrer">Documentation</a>
            <a href="https://github.com/FernandoMay/solarproof/releases" target="_blank" rel="noreferrer">Releases</a>
            <a href="https://github.com/FernandoMay/solarproof/blob/main/PROTOCOL.md" target="_blank" rel="noreferrer">Protocol Spec</a>
          </div>
          <div>
            <h4>Network</h4>
            <span className="network-indicator devnet"><span className="dot" /> Solana Devnet</span>
            <p className="small muted" style={{ marginTop: 8 }}>Program: BbuLUjYJ...22Tu</p>
          </div>
          <div className="copyright">
            SolarProof — Devnet only. No real-money investment. Creator-declared data, not independently verified. Apache-2.0.
          </div>
        </div>
      </footer>
    </>
  );
}

function ProjectView({ projectKey, onBack, onOpenEvidence }: { projectKey: string; onBack: () => void; onOpenEvidence: (p: string, id: bigint) => void }) {
  const [state, setState] = useState<LoadState<ProjectAccount & { publicKey: string }>>({ kind: "loading" });
  const [evidence, setEvidence] = useState<LoadState<Array<EvidenceAccount & { publicKey: string }>>>({ kind: "loading" });
  const [solarData, setSolarData] = useState<SolarDataResult | null>(null);
  const [loadingSolar, setLoadingSolar] = useState(false);
  const [narrationUrl, setNarrationUrl] = useState<string | null>(null);
  const [loadingNarration, setLoadingNarration] = useState(false);
  const [narrationError, setNarrationError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { fetchAccountData, decodeProject } = await import("@solarproof/solana");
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

  if (state.kind === "loading") return (
    <div className="card project-detail">
      <div className="skeleton skeleton-title" style={{ width: "40%" }} />
      <div className="skeleton skeleton-text" style={{ width: "60%" }} />
      <div className="skeleton skeleton-text" style={{ width: "100%", height: 200, marginTop: 16 }} />
    </div>
  );
  if (state.kind === "not_found") return (
    <div className="empty-state">
      <div className="icon">🔍</div>
      <h3>Project not found</h3>
      <p>The requested project does not exist on {CLUSTER}.</p>
      <button className="btn ghost" onClick={onBack}>← Back to Explore</button>
    </div>
  );
  if (state.kind === "unavailable") return (
    <div className="error-state">
      <h3>Could not load project</h3>
      <p>{state.error}</p>
      <button className="btn ghost small" onClick={onBack}>← Back</button>
    </div>
  );
  const p = state.data;
  return (
    <section className="card project-detail">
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

      <h2>Integraciones de partners</h2>
      {isFirecrawlEnabled() && (
        <div style={{ marginBottom: 12 }}>
          <button className="btn ghost small" disabled={loadingSolar} onClick={async () => {
            if (!p.locationLabel) return;
            setLoadingSolar(true);
            try {
              const data = await fetchSolarIrradiance(p.locationLabel);
              setSolarData(data);
            } catch (e) {
              console.error("Firecrawl error:", e);
            } finally { setLoadingSolar(false); }
          }}>
            {loadingSolar ? "Consultando Firecrawl…" : "🔍 Verificar con datos externos (Firecrawl)"}
          </button>
        </div>
      )}
      {solarData && (
        <div className="card" style={{ marginBottom: 12 }}>
          <h3>Datos externos (Firecrawl)</h3>
          <dl className="kv">
            <dt>Ubicación</dt><dd>{solarData.location}</dd>
            <dt>Irradiancia anual</dt><dd>{solarData.annualIrradiance ? solarData.annualIrradiance : "No disponible"}</dd>
            <dt>Fuente</dt><dd className="small muted">{solarData.source}</dd>
          </dl>
          {solarData.error && <div className="notice danger">{solarData.error}</div>}
          <div className="small muted">Datos externos — no son verificación independiente.</div>
        </div>
      )}

      {isElevenLabsEnabled() && (
        <div style={{ marginBottom: 12 }}>
          <button className="btn ghost small" disabled={loadingNarration} onClick={async () => {
            setLoadingNarration(true);
            setNarrationError(null);
            try {
              const res = await generateProjectNarration({
                name: p.name,
                locationLabel: p.locationLabel || undefined,
                capacityKw: p.capacityKw ? Number(p.capacityKw) : null,
                energyKwhDeclared: p.energyKwhDeclared ? Number(p.energyKwhDeclared) : null,
                evidenceCount: p.evidenceCount,
                status: p.status,
              });
              if (res.audioUrl) {
                setNarrationUrl(res.audioUrl);
              } else {
                setNarrationError(res.error || "Error generando narración");
              }
            } finally { setLoadingNarration(false); }
          }}>
            {loadingNarration ? "Generando voz…" : "🔊 Escuchar explicación (ElevenLabs)"}
          </button>
        </div>
      )}
      {narrationUrl && (
        <div className="notice success" style={{ marginBottom: 12 }}>
          <strong>Narración generada por ElevenLabs.</strong>
          <audio controls src={narrationUrl} style={{ width: "100%", marginTop: 8 }} />
        </div>
      )}
      {narrationError && (
        <div className="notice danger" style={{ marginBottom: 12 }}>{narrationError}</div>
      )}

      <h2>Pagar con Pollar (USDC)</h2>
      <PollarPaymentSection projectPda={p.publicKey} projectName={p.name} recipient={p.creator} />
    </section>
  );
}

function EvidenceBrowser({ projects, onOpen }: { projects: LoadState<Array<ProjectAccount & { publicKey: string }>>; onOpen: (p: string, id: bigint) => void }) {
  if (projects.kind !== "ok") return (
    <div className="empty-state">
      <div className="icon">📄</div>
      <h3>No evidence to browse</h3>
      <p>Select a project in Explore to view its evidence records.</p>
    </div>
  );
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

  if (state.kind === "loading") return (
    <div className="card">
      <div className="skeleton skeleton-title" style={{ width: "40%" }} />
      <div className="skeleton skeleton-text" style={{ width: "100%", height: 200, marginTop: 16 }} />
    </div>
  );
  if (state.kind === "not_found") return (
    <div className="empty-state">
      <div className="icon">📄</div>
      <h3>Evidence not found</h3>
      <p>The requested evidence record does not exist.</p>
      <button className="btn ghost" onClick={onBack}>← Back</button>
    </div>
  );
  if (state.kind === "unavailable") return (
    <div className="error-state">
      <h3>Could not load evidence</h3>
      <p>{state.error}</p>
      <button className="btn ghost small" onClick={onBack}>← Back</button>
    </div>
  );
  const e = state.data;

  async function runVerify() {
    const r = await verifyEvidence({
      committed: { sha256Hex: e.sha256Hex, status: e.status },
      fetchArtifact: async () => {
        if (file) return file;
        if (!artifactUrl) return null;
        try {
          const res = await fetch("/.netlify/functions/fetch-artifact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: artifactUrl }),
          });
          if (!res.ok) return null;
          const data = await res.json();
          if (!data.data) return null;
          const binaryString = atob(data.data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          return bytes;
        } catch {
          // Fallback to direct fetch (may fail on CORS)
          try {
            const res = await fetch(artifactUrl);
            if (!res.ok) return null;
            return new Uint8Array(await res.arrayBuffer());
          } catch {
            return null;
          }
        }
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
        <div className={`notice ${verify.status === "MATCH" ? "success" : "danger"}`} style={{ marginTop: 12 }}>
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
    <section className="card" id="proof">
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
      <p><strong>NikoSun SolarProof</strong> is a Solana Mobile + Solana Devnet experience for discovering solar projects and verifying the integrity of their evidence. It is a new Solana implementation informed by the existing NikoSun Stellar prototype; it does not migrate Stellar balances or claims.</p>
      <h2>What a commitment proves</h2>
      <ul>
        <li>A specific wallet committed a 32-byte SHA-256 digest + compact metadata to a Solana program at a specific transaction.</li>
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
      <p className="small">Creator-declared · Document-supported · Independently attested · Unknown. Unknown values are shown as "Not provided", never as 0.</p>
      <h2>Mobile-first</h2>
      <p className="small">The companion Android app (Solana Mobile) reproduces discover → verify → connect wallet → commit evidence on Devnet → prove, in under two minutes. See <span className="mono">apps/mobile</span>.</p>
      <h2>Honesty</h2>
      <p className="small">Unknown values are shown as "Not provided", never as 0. Failed RPC and not-found states are explicit. Nothing here is investment advice or a real-money product.</p>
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
