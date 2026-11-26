# NikoSun SolarProof — Specification Pack

**Purpose:** build a Solana / Solana Mobile implementation based on the existing NikoSun Stellar prototype, while preserving an honest boundary between declared project information and independently verified evidence.

**Status:** specifications and scaffolding plan. This ZIP does not claim that a Solana program, mobile application, Devnet deployment, or wallet integration has already been implemented.

## Source project reviewed

- Repository: https://github.com/FernandoMay/niko-sun-stellar
- Branch: `main`
- Reviewed files: `README.md`, `Cargo.toml`, `contracts/niko_project/Cargo.toml`, `contracts/niko_project/src/lib.rs`, `frontend/package.json`, `frontend/.env.example`, `evidence/README.md`, `evidence/transactions.md`, `.github/workflows/ci.yml`.

The source project documents:
- Soroban / Rust contract and Next.js 15 / React 19 frontend.
- Freighter wallet integration.
- Project creation, XLM purchases, creator-deposited revenue, proportional claims, sales withdrawals, and creator-authorized energy updates.
- Four registered Testnet projects: Solar Lima Miraflores, Solar Lima Norte, Solar Arequipa, Solar San Martín.
- A historical evidence snapshot at ledger 4,856,253 observed 2026-09-24. This is not a live-state guarantee.
- Explicit limitations: no independently verified physical generation, legal title, audited IoT telemetry, fiat valuation, external audit, or guaranteed yield.
- The evidence README says the GitHub Actions workflow is billing-blocked; do not describe CI as passing without rerunning it.

## Product definition

SolarProof is the evidence and project-verification layer for NikoSun on Solana Mobile:
**Discover the project → inspect evidence → verify its cryptographic commitment → connect wallet → perform a clearly labelled Devnet demo action → inspect the transaction.**

The MVP prioritizes project registry, evidence commitments, wallet connection, project detail, transaction receipts, and a public proof screen. Real-world asset ownership, investment solicitation, guaranteed yield, and production financial settlement are explicitly out of MVP scope.

## Package map

- `docs/PRODUCT.md` — product requirements and scope.
- `docs/TECHNICAL_SPEC.md` — system architecture and boundaries.
- `docs/PROTOCOL.md` — Anchor program account and instruction specification.
- `docs/DATA_MODEL.md` — canonical domain model.
- `docs/MIGRATION_FROM_STELLAR.md` — source-to-Solana reuse map.
- `docs/EVIDENCE_SPEC.md` — evidence provenance, hashing, verification semantics.
- `docs/MOBILE.md` — Solana Mobile app and wallet integration requirements.
- `docs/SECURITY.md` — threat model and security requirements.
- `docs/TESTING.md` — acceptance and test plan.
- `docs/DEPLOYMENT.md` — localnet / devnet release checklist.
- `docs/DEMO_SCRIPT.md` — judging demo walkthrough.
- `docs/DEV3PACK_SUBMISSION.md` — submission checklist and claims policy.
- `docs/ROADMAP.md` — 3-day execution plan.
- `docs/adr/0001-solana-program.md` — platform decision.
- `programs/solarproof/README.md` — program scaffold contract.
- `apps/mobile/README.md` — mobile app scaffold requirements.
- `packages/evidence/README.md` — evidence package contract.

## Important implementation rule

Before coding, verify current Solana Mobile and Solana SDK package versions and APIs against official documentation. This pack deliberately specifies capabilities and interfaces without pinning unverified future package versions.
