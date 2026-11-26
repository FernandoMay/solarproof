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
