# NikoSun SolarProof — Solana Mobile Evidence Layer

> **NikoSun existed before the hackathon. During Dev3pack we built its Solana Mobile layer and introduced verifiable solar participation.**

SolarProof is a new Solana implementation informed by the existing [NikoSun Stellar](https://github.com/FernandoMay/niko-sun-stellar) prototype. It does **not** port Soroban bytecode or storage, and it does **not** migrate Stellar balances or claims. It reuses NikoSun's domain concepts, product logic, brand, and lessons learned, and rebuilds them on Solana with an Android-first Mobile Wallet Adapter flow.

**Tagline:** Discover. Verify. Participate. Prove.

## Current status (verified in this repo)

| Item | Status | Evidence |
|---|---|---|
| Anchor program `solarproof` (ProtocolConfig / Project / Evidence / Participation) | ✅ built + tested | `programs/solarproof/` · 28 tests passing (23 evidence + 5 financial) |
| Solana Devnet deployment | ✅ deployed | program `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu` |
| Real Devnet transactions (initialize / create_project / commit_evidence) | ✅ | `evidence/devnet/transactions.md` |
| SHA-256 evidence commitment | ✅ verified | on-chain digest == `sha256sum` of the artifact; `verifyEvidence` returns `MATCH` |
| TS packages (`@solarproof/protocol`, `@solarproof/evidence`, `@solarproof/solana`) | ✅ built + 28 tests | `packages/` |
| Public web dashboard + explorer (`apps/web`) | ✅ builds | `apps/web/dist` |
| Android app (`apps/mobile`) | ✅ APK built (debug) | `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (sha256 `3b621b…`) |
| Wallet flow on a real device | ⚠️ not device-tested | code-reviewed + typechecked |
| Financial participation / distribution on-chain | ❌ deferred | separate protocol design (ADR 0001) |

## Product

SolarProof makes solar-project information and its supporting evidence inspectable. A reviewer can see what is claimed, who supplied the evidence, whether the evidence file matches its on-chain commitment, and what a wallet transaction actually did.

**Journey:** Discover project → inspect evidence → verify SHA-256 locally vs on-chain commitment → connect wallet → commit evidence on Devnet → prove on Solana Explorer.

### MVP screens (mobile + web)

Home / project discovery · project detail · evidence list + detail · verify result · connect wallet / wallet status · submit evidence · transaction receipt · activity history · methodology & disclaimers.

### Honesty rules

- Use: "Creator-declared", "Document hash matches on-chain commitment", "Devnet demonstration", "Not independently verified".
- Never use without evidence: "Verified solar plant", "Audited generation", "Guaranteed returns", "Tokenized ownership", "Investment", "Carbon credits", "Real-time IoT verified".
- Unknown values are shown as "Not provided", never as 0. Failed RPC / not-found states are explicit.
- `MATCH` = integrity match only; does not certify factual accuracy, document authenticity, physical installation, or energy production.

## Architecture

```
apps/
  mobile/        # Android-first Solana Mobile app (Expo + @wallet-ui/react-native-kit)
  web/           # Public landing / reviewer portal (Vite + React)
packages/
  protocol/      # Domain types, seeds, bounds, discriminators, labelled demo distribution
  evidence/      # SHA-256 exact-byte hashing, verification, URI/MIME/size policy
  solana/        # PDA derivation, Borsh instruction encoders, account decoders, RPC + Explorer
programs/
  solarproof/    # Anchor program (Rust)
services/ (planned)  indexer — convenience only, never source of truth
evidence/devnet/    # Real Devnet deployment + transactions + snapshots + APK info
docs/               # Specs, ADR, migration, security, testing, deployment, demo
```

### Trust boundaries

On-chain program state is authoritative for registered projects/evidence commitments. Wallet signatures prove authorization, not physical-world truth. Off-chain files may be inaccurate or fraudulent. Indexer is a convenience layer. UI displays provenance and confidence — it does not turn unknown data into confirmed facts.

### Protocol (Anchor, Solana Devnet)

Accounts: `ProtocolConfig`, `Project`, `Evidence`, `Participation`.
Instructions: `initialize`, `create_project`, `update_project`, `update_energy`, `commit_evidence`, `revoke_evidence`, `set_paused`, `purchase`, `deposit_revenue`, `claim_revenue`, `withdraw_sales`.
Events: `ProtocolInitialized`, `ProjectCreated`, `ProjectUpdated`, `EvidenceCommitted`, `EvidenceRevoked`, `PausedSet`.

Financial instructions from NikoSun Stellar (`purchase_tokens`, `deposit_revenue`, `claim_revenue`, `withdraw_sales`) are **ported** to Solana with native SOL and per-project vault PDAs. See `docs/PROTOCOL.md §4` and ADR 0001. A clearly-labelled demo distribution calculation exists in `@solarproof/protocol` (`calculateDemoDistribution`) — it is **not** on-chain and not a promise of returns.

### Solana Mobile

Android-first, `MobileWalletProvider` + `useMobileWallet`, MWA connection, explicit user approval per transaction, cluster/program-ID validation, reconcile-before-retry on timeout, polyfill via `react-native-quick-crypto`.

## Build & test

```bash
# Anchor program + 23 tests (fresh local validator)
cd programs/solarproof && bash scripts/test-anchor.sh

# TS packages (build + 28 tests)
npm install && npm run build && npm run test

# Web app
npm run build -w @solarproof/web

# Mobile app typecheck
cd apps/mobile && npx tsc -p tsconfig.json --noEmit

# Mobile APK (needs JDK 17 + Android SDK)
cd apps/mobile && npx expo prebuild --platform android --clean
cd apps/mobile/android && ./gradlew assembleDebug
```

CI workflow: `.github/workflows/ci.yml`. The source NikoSun project documented a billing-blocked Actions run; this workflow is added but was not executed in CI during this build — local results are in `evidence/devnet/test-results.txt`.

## Devnet proof (real transactions)

- Program ID: `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu`
- Upgrade authority: `HHK352gcEYtYD23siG1D6jQfmk8oRuSw93nPW2F5MUGZ`
- ProtocolConfig PDA: `HgGeC97k68kSqtAeaJxrYazGt2h5dePZS3ochLaoMZQc`
- Demo project PDA: `CRtnLT9s3JdRdek39RUkuHCcxwgT2HmrpxsjfwNDuDCD`
- Evidence PDA: `wEHToLBzCu4cWCh1YhfecPQP7Jph7XUFCcT6Jp3cTzB`
- commit_evidence tx: `YSSRcKBiTKENf2XMBHqh7T8PvZ3kAZRRsms8AZ86DmeZRvGj9ajoiR1d5Gp4StSApRT5HGZr9SR5cYKeosEgTrQ`
- Explorer: https://explorer.solana.com/address/BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu?cluster=devnet
- Evidence digest (exact bytes): `eefffde37333cad8dcda5671ca067ef54483da858ea380d5155c15ea37e3f7be` — `sha256sum` of `evidence/devnet/samples/solarproof-generation-report.md` matches; `verifyEvidence` returns `MATCH`.

Reproduce: `PROGRAM_ID=… node scripts/devnet-seed.mjs`.

## Migration from NikoSun Stellar

See `docs/MIGRATION_FROM_STELLAR.md` and `docs/AUDIT.md`. Summary:

- Reused: solar project domain model, creator authority concept, purchase/participation accounting *concept* (deferred), deposit/claim math *concept* (deferred), portfolio/dashboard model, design system, public evidence & reconciliation pattern, four legacy projects as demo fixtures only.
- Reimplemented: Soroban contract → Anchor program; Freighter → Solana Mobile MWA; Next.js web → Android-first app; internal balances → explicit future asset design; Stellar events → Solana program events; historical evidence → new Devnet commitments with their own digest and tx.
- Legacy Stellar proof (ledger 4,856,253, observed 2026-09-24) is a **separate historical snapshot**, not Solana proof. Stellar balances are never bridged.

## Security & limitations

- Devnet only. No mainnet, no real funds, no real-money investment, no guaranteed yield.
- No legal ownership, fractional title, investment solicitation, carbon credits, or IoT-verified telemetry claims.
- `update_energy`-style metric updates are not an independent measurement. Attestation (third-party) is a documented optional follow-up, not implemented.
- Program is upgradeable by the deployer keypair; authority rotation policy documented in `docs/SECURITY.md`.
- Evidence URI must be `https`/`ipfs` with no embedded credentials; ≤200 bytes.

## Docs

`docs/PRODUCT.md` · `TECHNICAL_SPEC.md` · `PROTOCOL.md` · `DATA_MODEL.md` · `MIGRATION_FROM_STELLAR.md` · `AUDIT.md` · `EVIDENCE_SPEC.md` · `MOBILE.md` · `SECURITY.md` · `TESTING.md` · `DEPLOYMENT.md` · `DEMO_SCRIPT.md` · `DEV3PACK_SUBMISSION.md` · `ROADMAP.md` · `adr/0001-solana-program.md`.

## License

Apache-2.0 (see `LICENSE`).
