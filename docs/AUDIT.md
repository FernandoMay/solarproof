# NikoSun Stellar Audit & Reuse Matrix (SolarProof)

Source repository: https://github.com/FernandoMay/niko-sun-stellar (branch `main`)

This document records what SolarProof reused from the NikoSun Stellar prototype and what was rebuilt on Solana. It is not a claim that Stellar state was migrated.

## 1. What NikoSun contains

| Area | Observed |
|---|---|
| Contract | Rust + Soroban (Stellar) |
| Frontend | Next.js + React |
| Wallet | Freighter |
| Network | Stellar Testnet |
| Projects | 4 registered historical projects |
| Purchases | XLM payment flow |
| Distributions | Creator-deposited revenue + proportional claims |
| Evidence | Transactions, snapshot, indexer reconciliation |
| App native / Solana program | None |
| Historical proof | Stellar Testnet snapshot at ledger 4,856,253, observed 2026-09-24 |

## 2. SolarProof treatment

SolarProof rebuilt the relevant concepts as a new Anchor/Solana implementation.

| Existing NikoSun concept | SolarProof treatment |
|---|---|
| Solar project identity | Solana `Project` PDA |
| Creator authority | Signer + PDA relationship |
| XLM purchase | Native SOL financial flow on Devnet |
| Participation accounting | Solana `Participation` accounts |
| Revenue distribution | Implemented with reward-per-token accounting |
| Sales withdrawal | Implemented against project-specific Vault |
| `update_energy` | Creator-declared metric update |
| Freighter | Solana Mobile MWA |
| Historical Stellar proof | Preserved separately as legacy provenance |
| Design system | Reused/adapted for NikoSun SolarProof |

## 3. Current Solana financial implementation

The financial layer is implemented and exercised on Devnet.

### Vault isolation

Vault seeds are:

`[b"vault", project_pubkey]`

The previous implementation used a single global Vault. That was corrected before the current Devnet E2E. The previous global Vault contained 0 SOL at the time of migration, so no funds required migration.

### Project 10 E2E

| Operation | Result |
|---|---:|
| Purchase | 5 tokens @ 0.01 SOL |
| Deposit revenue | 0.10 SOL |
| Claim revenue | 0.10 SOL |
| Withdraw sales | 0.025 SOL |
| Final minted | 5 / 1000 |
| Final sales balance | 0.025 SOL |
| Final total revenue | 0.15 SOL |
| Holder balance | 5 |
| Pending claim | 0 |
| Total claimed | 0.10 SOL |
| Final Vault | 0.025 SOL |

This is a Devnet protocol demonstration, not an investment or return guarantee.

## 4. Evidence model

SolarProof treats evidence integrity separately from physical-world truth:

- The artifact is hashed with SHA-256.
- The digest is committed on-chain.
- The client can recompute the digest.
- `MATCH` proves byte-level digest equality.
- `MATCH` does not prove that the document is authentic, that the installation exists, or that generation occurred as claimed.

The evidence pack records deployment information, transaction references, account snapshots, and test results.

## 5. Migration boundaries

SolarProof does **not** migrate:

- Stellar balances.
- Stellar participation positions.
- Stellar claims.
- Stellar contract state.
- Stellar deployment addresses.

The Stellar repository and historical snapshot remain separate provenance.

## 6. Security and production limitations

The current Solana implementation is a Devnet demonstration. Before mainnet/production:

- Perform independent financial/security review.
- Review exact accounting, rounding, dust, and insolvency behavior.
- Define production token/asset semantics if participation becomes transferable.
- Define pause, upgrade, and authority rotation policy.
- Obtain appropriate legal/regulatory review.
- Do not describe creator-declared energy updates as independent telemetry.

## 7. Verification terminology

Use these terms precisely:

- **Implemented:** present in source code.
- **Built/tested:** local build/tests completed.
- **Deployed:** program/transaction exists on Devnet.
- **Devnet E2E verified:** the stated flow was executed successfully against Devnet and the resulting state was checked.
- **Independently verified:** only when a separate reviewer or independent reproduction has performed the verification.

The current Project 10 financial flow is **Devnet E2E verified by the project execution record**; it should not be labelled independently verified unless such a separate verification occurs.

## 8. Legacy findings resolved

The original audit identified that financial functionality was initially deferred and that the Vault design required isolation. The current SolarProof implementation resolves those MVP blockers by:

1. Implementing the financial instructions.
2. Adding per-project Vault PDAs.
3. Adding holder Participation accounts.
4. Exercising purchase, deposit, claim, and withdrawal on Devnet.
5. Recording final account state in the evidence pack.

Remaining limitations are production-hardening concerns, not missing MVP financial functionality.
