# Technical Specification

## 1. Proposed monorepo

```text
solarproof/
├── apps/
│   ├── mobile/                 # Android app, Solana Mobile-first
│   └── web/                    # Optional public landing / reviewer portal
├── programs/
│   └── solarproof/             # Anchor program
├── packages/
│   ├── protocol/               # Shared domain types and validation
│   ├── solana/                 # PDA derivation, RPC and instruction clients
│   └── evidence/               # Canonicalization, SHA-256, metadata validation
├── services/
│   └── indexer/                # Optional event indexer; not source of truth
├── tests/
│   ├── program/
│   ├── integration/
│   └── e2e/
├── docs/
└── evidence/
    ├── devnet/
    └── screenshots/
```

## 2. Component responsibilities

### Mobile client
- Project discovery and project detail.
- Wallet connection and signing.
- Evidence file selection, local hashing, and verification.
- Transaction submission and receipt display.
- Explicit network and error state.

### Anchor program
- Owns project registry state and evidence commitment records.
- Validates signer authority and project relationships.
- Emits events for off-chain indexing.
- Does not store files or personally identifying data.

### Evidence package
- Defines canonical metadata schema.
- Computes SHA-256 over exact file bytes.
- Stores files off-chain using a content-addressed or controlled object store.
- Returns digest, URI, size, MIME type, issuer, and timestamps.

### Indexer (optional for MVP)
- Improves discovery and activity feeds.
- Must be reconstructible from on-chain state / events.
- Must not be the authority for balances, evidence digests, or transaction truth.

## 3. Trust boundaries

- On-chain program state: authoritative for registered project / evidence commitments.
- Wallet signature: proves that a wallet authorized a transaction, not that a physical-world claim is true.
- Off-chain evidence file: source artifact; may be inaccurate or fraudulent.
- Issuer identity: only as trustworthy as its verification / attestation process.
- Indexer: convenience layer; verify critical values against RPC.
- UI: must display provenance and confidence, not convert unknown data into confirmed facts.

## 4. Environment separation

- Local development: local validator.
- Hackathon demonstration: Devnet.
- Production: separate design review, security review, legal review, and operational readiness. No automatic promotion from Devnet.

## 5. Network configuration

Use environment configuration, never hardcode a production endpoint or private key:
- `EXPO_PUBLIC_SOLANA_CLUSTER=devnet`
- `EXPO_PUBLIC_SOLANA_RPC_URL=...`
- `EXPO_PUBLIC_SOLARPROOF_PROGRAM_ID=...`
- `EXPO_PUBLIC_EVIDENCE_BASE_URL=...`

Never bundle deployer keypairs, API secrets, or service-role credentials in the mobile app.

## 6. Error semantics

Every read must distinguish:
- `LOADING`
- `AVAILABLE`
- `NOT_FOUND`
- `STALE`
- `UNAVAILABLE`
- `INVALID`

Transaction state must distinguish:
- wallet approval pending
- submitted
- confirmed
- finalized (where relevant)
- failed
- unknown / timeout (must be reconciled before retrying)

## 7. Data flow: evidence commit

1. User selects file.
2. Client checks file size and allowed MIME type.
3. Client computes SHA-256 from exact bytes.
4. Client creates metadata record and stores the file off-chain.
5. Client submits `commit_evidence` with project PDA, digest, URI reference, issuer label, evidence type, and timestamp.
6. Program validates project authority / policy and stores commitment.
7. Client fetches account state and verifies stored digest.
8. Client records signature, slot, and explorer URL in local receipt.
9. Reviewer later downloads exact bytes and recomputes digest.

Do not treat a successful upload as a successful on-chain commit, or a successful commit as proof of factual accuracy.
