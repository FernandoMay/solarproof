# SolarProof On-chain Protocol Specification

**Target:** Solana program written in Rust with Anchor.

## 1. Design principles

- PDA-scoped accounts with deterministic seeds.
- Explicit authority checks on every mutation.
- Checked arithmetic for financial and bounded numeric operations.
- Bounded strings and vectors.
- No PII or raw evidence documents on-chain.
- Events for observability; accounts remain the state source of truth.
- Devnet demo only; no financial promises or real-money participation.

## 2. Accounts

### `ProtocolConfig`
Seeds: `[b"config"]`

Fields:
- `admin: Pubkey`
- `paused: bool`
- `authority_bump: u8`
- `project_count: u64`
- `version: u8`

### `Project`
Seeds: `[b"project", project_id_le_bytes]`

Financial fields:
- `total_supply`
- `minted`
- `min_purchase`
- `price_lamports`
- `sales_balance`
- `total_revenue`
- `reward_per_token`

Energy fields are creator-declared and are not independent measurements.

### `Participation`
Seeds: `[b"participation", project_pubkey, holder_pubkey]`

Tracks holder balance and reward accounting:
- `token_balance`
- `reward_checkpoint`
- `pending_claim`
- `total_claimed`

### `Evidence`
Seeds: `[b"evidence", project_pubkey, evidence_id_le_bytes]`

Stores the exact SHA-256 digest and bounded URI/metadata pointer. Raw evidence documents are never stored on-chain.

## 3. Core instructions

### Evidence
- `initialize`
- `create_project`
- `update_project`
- `commit_evidence`
- `revoke_evidence`
- `set_paused`

### Energy
- `update_energy` — creator-authorized, additive update of the declared energy metric. This is an attested/declarative field, not independent telemetry.

## 4. Financial instructions

The financial layer is implemented and has been exercised end-to-end on Solana Devnet.

### Per-project Vault

Every project has an isolated Vault PDA:

`[b"vault", project_pubkey]`

The signer seeds for Vault-authorized transfers include the same project public key. There is no single global financial Vault.

### `purchase(amount)`

- Buyer signs.
- Project must be active.
- `amount >= min_purchase`.
- `minted + amount <= total_supply`.
- Buyer transfers `amount * price_lamports` to the project's Vault.
- `Participation` is created/updated.
- Reward state is settled against the holder's pre-purchase balance.
- `minted` and `sales_balance` are updated.

### `deposit_revenue(amount, energy_delta)`

- Creator signs.
- Project must be active and have minted participation.
- Creator transfers SOL to the project's Vault.
- Revenue is added to `total_revenue`.
- Reward-per-token accounting is updated using PRECISION = 1e18.
- `energy_delta` updates the creator-declared energy metric.

### `claim_revenue() -> u64`

- Holder signs.
- Claimable amount is calculated from the holder's token balance and reward checkpoint plus pending claim.
- The project's Vault pays the holder.
- Checkpoint/pending state is updated and `total_claimed` increases.
- A late buyer cannot claim revenue deposited before that purchase.

### `withdraw_sales(amount)`

- Creator signs.
- `sales_balance >= amount`.
- The project's Vault pays the creator.
- `sales_balance` is reduced by the withdrawn amount.

### Devnet E2E reference

Project 10 was exercised with:

- Purchase: 5 tokens at 0.01 SOL each.
- Revenue deposit: 0.10 SOL.
- Holder claim: 0.10 SOL.
- Creator withdrawal: 0.025 SOL.
- Final minted: 5 / 1000.
- Final `sales_balance`: 25,000,000 lamports.
- Final `total_revenue`: 150,000,000 lamports.
- Holder `token_balance`: 5.
- Holder `pending_claim`: 0.
- Holder `total_claimed`: 100,000,000 lamports.
- Final project Vault: 25,000,000 lamports.

The previous global Vault held 0 SOL before the per-project Vault migration, so no funds were migrated.

## 5. Security invariants

- A project PDA can only be mutated by an authorized signer.
- Every financial account is bound to exactly one project.
- Vault PDA seeds include the project public key.
- Evidence PDA is bound to exactly one project.
- Digest is exactly 32 bytes.
- Version numbers cannot silently roll back.
- Revoked/superseded evidence remains inspectable.
- Account owner, PDA seeds, and project relationships are checked.
- Financial arithmetic uses bounded/checked operations.
- Late buyers cannot receive earlier revenue deposits.
- Project A funds are held in Project A's Vault and cannot be consumed through Project B's Vault address.
- Program pause/upgrade authority policy is documented separately.

## 6. Events

- `ProjectCreated`
- `ProjectUpdated`
- `EvidenceCommitted`
- `EvidenceRevoked`

Financial events should be treated as transaction-level observability; account state remains authoritative.

## 7. Production limitations

The current implementation is a Devnet demonstration. Before production/mainnet use, independently review:

- Financial accounting and rounding/dust behavior.
- SPL Token / Token-2022 compatibility if required.
- Transfer semantics if participation becomes transferable.
- Fee and insolvency policy.
- Pause/upgrade/authority rotation.
- Independent security review.
- Legal/regulatory treatment of any financial product.
