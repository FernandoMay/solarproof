# SolarProof On-chain Protocol Specification

**Target:** Solana program written in Rust with Anchor. Exact Anchor / Solana crate versions must be selected after checking current official compatibility guidance.

## 1. Design principles

- PDA-scoped accounts with deterministic seeds.
- Explicit authority checks on every mutation.
- Checked arithmetic for all numeric operations.
- Bounded strings and vectors.
- No PII or raw evidence documents on-chain.
- Events for observability; accounts remain the state source of truth.
- Devnet demo only; no financial promises or real-money participation in MVP.

## 2. Proposed accounts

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
Fields:
- `project_id: u64`
- `creator: Pubkey`
- `name: String` (bounded)
- `description_uri: String` (bounded)
- `location_label: String` (bounded; no precise personal address)
- `capacity_kw: Option<u64>`
- `energy_kwh_declared: Option<u64>`
- `status: ProjectStatus`
- `created_at: i64`
- `updated_at: i64`
- `evidence_count: u32`
- `bump: u8`

`ProjectStatus`: `Draft`, `Active`, `Paused`, `Archived`.

### `Evidence`
Seeds: `[b"evidence", project_pubkey, evidence_id_le_bytes]`
Fields:
- `project: Pubkey`
- `evidence_id: u64`
- `submitter: Pubkey`
- `sha256: [u8; 32]`
- `uri: String` (bounded pointer; never embed secret URL credentials)
- `evidence_type: EvidenceType`
- `issuer_label: String` (bounded)
- `issued_at: i64`
- `committed_at: i64`
- `version: u32`
- `supersedes: Option<Pubkey>`
- `status: EvidenceStatus`
- `bump: u8`

`EvidenceType`: `InstallationReport`, `GenerationReport`, `MaintenanceReport`, `OwnershipDocument`, `Other`.
`EvidenceStatus`: `Committed`, `Superseded`, `Revoked`.

### Optional `Attestation`
Do not implement unless time permits and an actual attestor model is defined.
Fields should identify attestor pubkey, evidence pubkey, attestation type, result, timestamp, and revocation state. An attestation records an attestor's statement; it is not an oracle of truth by itself.

## 3. Instructions

### `initialize(admin)`
- One-time config initialization.
- Admin signs.
- Reject if config already initialized.

### `create_project(project_id, name, description_uri, location_label, capacity_kw)`
- Creator signs.
- Validate lengths and numeric bounds.
- Create Project PDA.
- Initialize status `Draft` or `Active` according to product decision.
- Emit `ProjectCreated`.

### `update_project(fields...)`
- Project creator or explicitly authorized admin signs.
- Validate all fields.
- Preserve immutable project identity.
- Emit `ProjectUpdated`.

### `commit_evidence(evidence_id, sha256, uri, evidence_type, issuer_label, issued_at, version, supersedes)`
- Project creator or designated evidence submitter signs.
- Project must exist and be in a mutable status.
- URI and labels bounded.
- Digest exactly 32 bytes.
- Version monotonic for a given evidence lineage.
- Emit `EvidenceCommitted`.

### `revoke_evidence(reason_code)`
- Authorized project creator or admin signs, according to governance policy.
- Preserve record; never erase history.
- Emit `EvidenceRevoked`.

### `get_project` / `get_evidence`
Solana account reads are generally performed via RPC rather than custom read-only program instructions. Client derives PDAs and decodes accounts.

### `set_paused(paused)`
- Admin only.
- Emergency control.
- Document what operations remain available while paused.

## 4. Financial instructions (ported from NikoSun Stellar, adapted for Solana)

The source Stellar contract supports `purchase_tokens`, `deposit_revenue`, `claim_revenue`, and `withdraw_sales`. These have been ported to Solana with the following adaptations:

- Native SOL (lamports) instead of XLM/Soroban token.
- Per-project vault PDA (seeds: `[b"vault", project_pubkey]`) for fund isolation.
- Per-holder `Participation` account (seeds: `[b"participation", project, holder]`) for reward tracking.
- Reward-per-token accounting with 1e18 precision, ported from Stellar.
- Late-buyer protection: a buyer who purchases after a revenue deposit cannot claim a share of that earlier deposit.

### Instructions

#### `purchase(amount: u64)`
- Buyer signs. Project must be Active. Amount >= min_purchase. minted + amount <= total_supply.
- Transfers SOL: buyer -> vault. Creates/updates Participation. Settles rewards at old balance. Updates project.minted, sales_balance, total_revenue.

#### `deposit_revenue(amount: u64, energy_delta: u64)`
- Creator signs. Project active. amount > 0. minted > 0.
- Transfers SOL: creator -> vault. reward_increase = amount * PRECISION / minted. reward_per_token += reward_increase. total_revenue += amount. energy_kwh_declared += energy_delta.

#### `claim_revenue() -> u64`
- Holder signs. Participation must exist and match holder.
- accrued = balance * (reward_per_token - checkpoint) / PRECISION + pending_claim.
- If earned == 0, returns 0. Otherwise transfers SOL: vault -> holder. Updates checkpoint, clears pending_claim, increments total_claimed.

#### `withdraw_sales(amount: u64)`
- Creator signs. amount > 0. sales_balance >= amount.
- sales_balance -= amount. Transfers SOL: vault -> creator.

#### `update_energy(energy_delta: u64)`
- Creator signs. Project active.
- energy_kwh_declared += energy_delta (saturating).

### Vault isolation
Each project has its own vault PDA. Funds from different projects are never mixed. This prevents cross-project insolvency.

### Future design considerations (not yet implemented)
If financial functionality is later expanded, design a separate protocol version with:
- SPL Token / Token-2022 compatibility decision.
- Mint authority and supply policy.
- Vault PDA and token-account ownership constraints.
- Escrow / distribution accounting model.
- Snapshot semantics for transfers and reward entitlement.
- Claim replay protection and per-holder accounting.
- Fee, rounding, dust, and insolvency handling.
- Pause, upgrade, and authority rotation policy.
- Independent security review and legal review.

## 5. Events

- `ProjectCreated { project, project_id, creator }`
- `ProjectUpdated { project, updater }`
- `EvidenceCommitted { project, evidence, evidence_id, digest, submitter, version }`
- `EvidenceRevoked { project, evidence, actor, reason_code }`

## 6. Security invariants

- A project PDA can only be mutated by an authorized signer.
- Evidence PDA is bound to exactly one project.
- No duplicate evidence PDA / ID.
- Digest is exactly 32 bytes.
- Version numbers cannot silently roll back.
- Revoked / superseded evidence remains inspectable.
- Every account is checked for expected owner, PDA seeds, and relationship.
- Arithmetic uses checked operations.
- Program pause blocks all specified mutation instructions.
