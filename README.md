# NikoSun SolarProof — Solana Mobile Evidence Layer

> **NikoSun existed before the hackathon. During Dev3pack we built its Solana Mobile layer and introduced verifiable solar participation.**

SolarProof is a new Solana implementation informed by the existing [NikoSun Stellar](https://github.com/FernandoMay/niko-sun-stellar) prototype. It does **not** port Soroban bytecode or storage, and it does **not** migrate Stellar balances or claims. It reuses NikoSun's domain concepts, product logic, brand, and lessons learned, and rebuilds them on Solana with an Android-first Mobile Wallet Adapter flow.

**Tagline:** Discover. Verify. Participate. Prove.

## Current status

| Item | Status | Evidence |
|---|---|---|
| Anchor program `solarproof` | ✅ built + tested | 28 tests passing (23 evidence + 5 financial) |
| Solana Devnet deployment | ✅ deployed + upgraded | program `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu` |
| Real Devnet evidence transactions | ✅ | `evidence/devnet/transactions.md` |
| SHA-256 evidence commitment | ✅ verified | on-chain digest == SHA-256 of artifact; `verifyEvidence` returns `MATCH` |
| Financial participation/distribution | ✅ Devnet E2E verified | Project 10: purchase → deposit → claim → withdraw |
| Per-project Vault isolation | ✅ verified | Vault PDA `[b"vault", project_pubkey]`; Project 10 vault isolated |
| TS packages (`@solarproof/protocol`, `@solarproof/evidence`, `@solarproof/solana`) | ✅ built + tested | 28 package tests |
| Mobile app | ✅ functional | Explore, Project, Evidence, Verify, Wallet, Purchase, Portfolio, Creator Dashboard, Activity, About, Receipt |
| Android release APK | ✅ built + signed | 109 MB, ARM64, `apksigner verify` passed |
| Public web dashboard + explorer | ✅ builds | `apps/web` |
| Evidence pack | ✅ present | deployment, transactions, account snapshots, test results |
| Final demo video | 🟡 remaining | Record final ≤3 min capture with MIUI recorder |

## Product

SolarProof makes solar-project information and its supporting evidence inspectable. A reviewer can see what is claimed, who supplied the evidence, whether the evidence file matches its on-chain commitment, and what a wallet transaction actually did.

**Journey:** Discover project → inspect evidence → verify SHA-256 locally vs on-chain commitment → connect wallet → participate → inspect portfolio/activity → prove on Solana Explorer.

### MVP screens

Home / project discovery · project detail · evidence list + detail · verify result · connect wallet / wallet status · purchase · portfolio · creator dashboard · activity history · transaction receipt · methodology & disclaimers.

### Financial flow

SolarProof's financial layer uses native SOL and a dedicated Vault PDA per project:

1. Holder purchases project participation.
2. Creator deposits revenue into that project's Vault.
3. Holder claims accrued revenue according to reward-per-token accounting.
4. Creator withdraws available sales balance.
5. Project energy updates are creator-declared metrics, not independent measurements.

The Devnet E2E was executed against **Project 10**:

| State | Result |
|---|---:|
| Purchase | 5 tokens @ 0.01 SOL |
| Revenue deposit | 0.10 SOL |
| Holder claim | 0.10 SOL |
| Creator withdrawal | 0.025 SOL |
| Final minted | 5 / 1000 |
| Final sales balance | 0.025 SOL |
| Total revenue | 0.15 SOL |
| Holder token balance | 5 |
| Pending claim | 0 |
| Total claimed | 0.10 SOL |
| Final project Vault | 0.025 SOL |

The previous global Vault held 0 SOL at migration time, so no fund migration was required.

### Honesty rules

- Use: "Creator-declared", "Document hash matches on-chain commitment", "Devnet demonstration", "Not independently verified".
- Never use without evidence: "Verified solar plant", "Audited generation", "Guaranteed returns", "Tokenized ownership", "Investment", "Carbon credits", "Real-time IoT verified".
- Unknown values are shown as "Not provided", never as 0. Failed RPC / not-found states are explicit.
- `MATCH` = integrity match only; it does not certify factual accuracy, document authenticity, physical installation, or energy production.
- Devnet financial E2E demonstrates protocol behavior; it does not represent real-world investment or guaranteed returns.

## Architecture

```
apps/
  mobile/        # Android-first Solana Mobile app
  web/           # Public landing / reviewer portal
packages/
  protocol/      # Domain types, financial math, seeds, bounds
  evidence/      # SHA-256 exact-byte hashing and verification
  solana/        # PDA derivation, Borsh encoders, account decoders, RPC + Explorer
programs/
  solarproof/    # Anchor program (Rust)
evidence/devnet/ # Real Devnet deployment + transactions + snapshots + APK info
docs/            # Specs, ADR, migration, security, testing, deployment, demo
```

### Trust boundaries

On-chain program state is authoritative for registered projects, participation accounting, and evidence commitments. Wallet signatures prove authorization, not physical-world truth. Off-chain files may be inaccurate or fraudulent. UI displays provenance and confidence — it does not turn unknown data into confirmed facts.

### Protocol

Accounts: `ProtocolConfig`, `Project`, `Evidence`, `Participation`.

Instructions: `initialize`, `create_project`, `update_project`, `update_energy`, `commit_evidence`, `revoke_evidence`, `set_paused`, `purchase`, `deposit_revenue`, `claim_revenue`, `withdraw_sales`.

Financial Vault seeds: `[b"vault", project_pubkey]`.

### Solana Mobile

Android-first with Mobile Wallet Adapter, explicit user approval per transaction, cluster/program-ID validation, reconcile-before-retry on timeout, and native-device E2E coverage.

## Build & test

```bash
# Anchor program + 28 tests
cd programs/solarproof && bash scripts/test-anchor.sh

# TS packages (build + 28 tests)
npm install && npm run build && npm run test

# Web app
npm run build -w @solarproof/web

# Mobile app typecheck
cd apps/mobile && npx tsc -p tsconfig.json --noEmit

# Android release APK
cd apps/mobile && npx expo prebuild --platform android --clean
cd apps/mobile/android && ./gradlew assembleRelease
```

CI status is intentionally not used as a completion criterion here; local build/test results and Devnet evidence are the source of the final implementation status.

## Devnet proof

- Program ID: `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu`
- Upgrade authority: `HHK352gcEYtYD23siG1D6jQfmk8oRuSw93nPW2F5MUGZ`
- Project 10 financial E2E completed successfully on Devnet.
- Project 10 Vault PDA: `4fEf5ugaea2vd3gLaK57xnvYYr7CNC8oZzhhBpqBuYfC`
- Previous global Vault: 0 SOL before the migration to per-project Vaults.
- Evidence digest verification remains recorded in `evidence/devnet/`.

Reproduce the deployment seed flow with the repository scripts and use the evidence pack for the recorded Devnet transactions and account snapshots.

## Partner integrations (honest status)

| Partner | Track prize | Code status | Requires | Tested |
|---|---|---|---|---|
| Supabase | $100 credits | Client + schema + sync helpers | Supabase project URL/key + schema applied | ✅ Connection + upsert + read verified |
| Firecrawl | $1,197 | REST API call (search) | Firecrawl API key | ✅ API 200, solar data returned for Lima |
| ElevenLabs | $897 | REST API call (TTS) | ElevenLabs API key | ✅ API 200, 10KB audio generated |
| Pollar | $500 | Client init + health check | Pollar API key | ⚠️ Client initializes, health check returns 403 (origin restriction on native). Full payment flow requires Pollar account setup + auth. **Not fully E2E tested.** |

**Pollar status:** Client initializes with API key. Health check returns 403 (origin not allowed for native mobile). Full payment flow requires Pollar account authentication + wallet creation. Web app has PollarProvider + SendModal integration. **Claim this track only if full payment flow is demonstrated.**

## Migration from NikoSun Stellar

See `docs/MIGRATION_FROM_STELLAR.md` and `docs/AUDIT.md`.

SolarProof does not reuse Stellar balances, claims, deployment addresses, or state. The Stellar project remains historical provenance only.

## Security & limitations

- Devnet only. No mainnet, no real funds, no real-money investment, no guaranteed yield.
- No legal ownership, fractional title, investment solicitation, carbon credits, or IoT-verified telemetry claims.
- `update_energy` is a creator-declared metric update; it is not an independent measurement.
- Evidence URI must be `https`/`ipfs` with no embedded credentials; ≤200 bytes.
- Program remains upgradeable by the deployer authority; authority rotation policy is documented in `docs/SECURITY.md`.
- Financial functionality should receive independent security review and legal review before any production/mainnet use.

## Docs

`docs/PRODUCT.md` · `TECHNICAL_SPEC.md` · `PROTOCOL.md` · `DATA_MODEL.md` · `MIGRATION_FROM_STELLAR.md` · `AUDIT.md` · `EVIDENCE_SPEC.md` · `MOBILE.md` · `SECURITY.md` · `TESTING.md` · `DEPLOYMENT.md` · `DEMO_SCRIPT.md` · `DEV3PACK_SUBMISSION.md` · `ROADMAP.md` · `adr/0001-solana-program.md`.

## License

Apache-2.0 (see `LICENSE`).
