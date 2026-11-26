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

- [ ] Confirm Solana CLI / Anchor / Rust toolchain compatibility.
- [ ] Build program reproducibly.
- [ ] Run all unit tests.
- [ ] Deploy to Devnet using dedicated demo authority.
- [ ] Record program ID and upgrade authority.
- [ ] Initialize config.
- [ ] Create demo projects.
- [ ] Commit sample evidence digest.
- [ ] Read back config, project, evidence accounts.
- [ ] Save signatures, slots, explorer links, and command output.
- [ ] Test with a non-admin wallet.
- [ ] Capture screenshots / screen recording.

## 4. Evidence pack

Store in `evidence/devnet/`:
- deployment.json (cluster, program ID, deploy signature, slot, upgrade authority)
- transactions.md
- account-snapshots.json
- test-results.txt
- app-build-info.md
- screenshots/

Never commit private keys or wallet seed phrases.
