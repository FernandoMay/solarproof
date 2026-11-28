# Deployment and Environment Specification

## 1. Environments

- Local validator: development and deterministic tests.
- Devnet: hackathon demo.
- Mainnet: out of scope.

## 2. Secrets

- Deployer keypair stays outside repository and mobile bundle.
- `.env` files ignored by Git.
- CI secrets only for deployment workflows, never for ordinary test runs.
- Rotate exposed keys immediately.

## 3. Devnet deployment checklist

- [x] Confirm Solana CLI / Anchor / Rust toolchain compatibility (anchor 0.31.1, solana-cli 4.4.1, cargo 1.99.1).
- [x] Build program reproducibly (`.so` 268KB; `anchor build`).
- [x] Run all unit tests (23 program tests pass).
- [x] Deploy to Devnet (program `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu`, deploy tx `5jeuAro2…`).
- [x] Record program ID + upgrade authority (`HHK352gc…`).
- [x] Initialize config (tx `38fBsti3…`).
- [x] Create demo project (tx `2E4G2q67…`, PDA `CRtnLT9s…`).
- [x] Commit sample evidence digest (tx `YSSRcKBi…`, sha256 `eefffde3…`).
- [x] Read back config, project, evidence accounts (`evidence/devnet/account-snapshots.json`).
- [x] Save signatures, slots, explorer links, command output (`evidence/devnet/transactions.md`).
- [ ] Test with a non-admin wallet. (Not performed — wallet flow not device-tested.)
- [ ] Capture screenshots / screen recording. (Not captured.)

## 4. Evidence pack

Store in `evidence/devnet/`:
- deployment.json (cluster, program ID, deploy signature, slot, upgrade authority)
- transactions.md
- account-snapshots.json
- test-results.txt
- app-build-info.md
- screenshots/

Never commit private keys or wallet seed phrases.


## 5. Web production deployment (Netlify)

The repository root is the Netlify base directory. The configured command in `netlify.toml` builds the shared workspaces before the web app:

```sh
npm install
npm run build -w @solarproof/protocol -w @solarproof/evidence -w @solarproof/solana
npm run build -w @solarproof/web
```

Publish directory: `apps/web/dist`. Do not replace this with a web-only build: `@solarproof/web` imports the local `@solarproof/evidence` workspace and needs its generated output first.

Production variables include the Solana Devnet settings, Supabase URL/publishable anon key, and `VITE_POLLAR_API_KEY`. The Pollar key must be a publishable app key; never place a private Pollar secret in a `VITE_*` variable. Optional `VITE_POLLAR_SOLANA_USDC_MINT` defaults to Circle USDC on Devnet.

Pollar dashboard prerequisites: enable Solana Devnet, USDC, wallet provisioning/authentication, and the production web origin in Allowed Origins. A successful frontend build does not prove a Pollar payment; see `docs/POLLAR_INTEGRATION.md` for the real-payment acceptance steps.

**Lockfile follow-up:** workspace dependencies were updated for Pollar 0.12.1 and the React Native SDK. Run `npm install` from the repository root and commit the regenerated `package-lock.json` before treating clean `npm ci` as reproducible. The current CI command's `npm ci || npm install` fallback does not replace committing the lockfile.
