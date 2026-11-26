# NikoSun Stellar Audit & Reuse Matrix (SolarProof)

Source repository: https://github.com/FernandoMay/niko-sun-stellar (branch `main`)
Reviewed: README.md, Cargo.toml, contracts/niko_project/Cargo.toml, contracts/niko_project/src/lib.rs (1181 lines), frontend/package.json, frontend/.env.example, evidence/README.md, evidence/transactions.md, evidence/deployment.md, .github/workflows/ci.yml.

## 1. What NikoSun actually contains

| Area | Observed |
|---|---|
| Contract | Rust + Soroban (Stellar) |
| Frontend | Next.js 15 + React 19 |
| Wallet | Freighter |
| Network | Stellar Testnet |
| Projects | 4 registered (Solar Lima Miraflores, Solar Lima Norte, Solar Arequipa, Solar San Martín) |
| Purchases | XLM payment flow |
| Distributions | Creator-deposited revenue + proportional claims |
| Evidence | Transactions, snapshot, indexer reconciliation |
| App native / Solana program | None |
| Historical proof | Stellar Testnet snapshot at ledger 4,856,253, observed 2026-09-24 (not a live-state guarantee) |

## 2. Source contract surface (Soroban)

`__constructor(env, admin, token)` binds admin + payment token at deployment.
Functions: `create_project`, `purchase_tokens`, `deposit_revenue`, `claim_revenue`, `withdraw_sales`, `update_energy`, `get_project`, `get_project_name`, `get_sales_balance`, `get_claimable`, `get_portfolio`, `get_user_projects`, `next_project_id`, `get_total_sales`, `set_project_status`, `transfer_ownership`.

Internal state: `Project { creator, total_supply, minted, min_purchase, price, created_at, active, total_energy_kwh, total_revenue, reward_per_token_stored }`, `InvestorPosition`, maps for balances / reward_paid / pending_claim / claimed / sales / user_projects. Precision multiplier `1e18`. Purchase event `("purchase", buyer) -> (project_id, amount)`.

## 3. Findings that must be resolved before reusing

**A. Deployed-contract version mismatch.** `frontend/.env.example` points at `CAW37S6RDQCRCHUBMFG4KMMZHSNI6AD5AR5MG5OQS76J7FU7JUDR3UAK` (deployment ledger 4855641) with the comment "Fallback is v2 contract deployed with initialize (CB7V…INR3). Replace when redeploying constructor-based contract of feat/xlm-payments." The source contract in `lib.rs` uses `__constructor(admin, token)` (constructor-based). The deployed contract used `initialize`. Any reuse of the deployed address must identify which version is actually live before trusting state. SolarProof therefore does **not** reuse any Stellar deployment address or state.

**B. `update_energy` is creator-authorized and accumulative.** It does not represent an independent measurement. SolarProof replaces it with declared metric updates linked to versioned evidence records, labelled "creator-declared".

**C. CI is billing-blocked.** `evidence/README.md` states the GitHub Actions workflow is billing-blocked; do not describe CI as passing without rerunning. SolarProof ships a new workflow and records local results in `evidence/devnet/test-results.txt`.

**D. Evidence is a historical snapshot, not live state.** Snapshot ledger 4,856,253 observed 2026-09-24; later registrations excluded. SolarProof keeps Stellar proof as a separate legacy artifact and creates new Devnet commitments with their own digest and transaction.

## 4. Reuse matrix (what we keep vs rebuild)

| Existing NikoSun concept | SolarProof treatment |
|---|---|
| Solar project identity / description | Reuse domain concept; redesigned as Solana `Project` PDA |
| Creator authority | Reuse role concept; enforce signer + PDA relationship |
| XLM purchase | Not ported in MVP; future SPL design required |
| Internal participation balance | Not assumed transferable; explicit future design decision |
| `deposit_revenue` | Deferred; separate financial protocol design |
| `reward_per_token_stored` | Not copied blindly; needs new accounting model + transfer semantics |
| `claim_revenue` | Deferred; requires vault + replay-safe claim model |
| `withdraw_sales` | Deferred; requires vault segregation + withdrawal policy |
| `update_energy` | Replaced by declared metric update + evidence/attestation linkage |
| Freighter | Replaced by Solana Mobile MWA flow |
| `/proof` historical snapshot | Preserved as legacy Stellar evidence; never relabelled as Solana proof |
| Holder indexer | Rebuilt around Solana program events + account reads |
| Design system | Reuse brand colors, typography, content hierarchy |
| Visual identity (NikoSun) | Retained; product/sub-brand "NikoSun SolarProof" |

## 5. Legacy projects

The four NikoSun projects are migration candidates / demo fixtures only. Do not claim their Solana registration, current state, energy production, or legal status. SolarProof's Devnet demo project ("SolarProof Devnet Demo") is a new Solana record and does not assert continuity with any Stellar project.

## 6. Migration procedure followed

1. Preserved Stellar repository and deployment unchanged.
2. Created a separate SolarProof repository/branch (`solarproof-foundation`).
3. Imported only domain models, copy, visual patterns, and tested business concepts.
4. Implemented new Anchor accounts and instructions (no Soroban bytecode reuse).
5. Created new Devnet project PDAs; did not reuse Stellar IDs as Solana addresses.
6. Attached legacy source links as provenance metadata where appropriate.
7. Created new evidence records with their own digest and transaction.
8. Labelled legacy Stellar proof and new Solana proof separately.
9. Did not bridge user balances or financial claims.

## 7. Open questions — resolution for MVP

- Projects are created by a single demo authority on Devnet (self-service creator flow is a documented future option).
- Evidence commits are creator-only in the MVP; third-party issuers require an attestation model (deferred).
- Off-chain storage: public HTTPS URI in the MVP (access-controlled storage for confidential files is a future requirement).
- Public vs private documents: only the digest + compact metadata + URI pointer are on-chain; raw documents never on-chain.
- Financial participation: deferred per ADR 0001 and `docs/PROTOCOL.md §4`. A labelled demo calculation exists in `@solarproof/protocol`.
- Seeker-specific integration: code targets MWA generally; not claimed as Seeker-tested without device evidence.
