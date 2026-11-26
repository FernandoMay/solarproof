# Migration Map — NikoSun Stellar → SolarProof Solana

## 1. Source facts confirmed from repository

The source README and contract document a Soroban contract with:
- constructor-bound admin and payment token
- `create_project`
- `purchase_tokens`
- `deposit_revenue`
- `claim_revenue`
- `withdraw_sales`
- `update_energy`
- `get_project`, `get_claimable`, `get_portfolio`
- project-scoped state and purchase events

Frontend uses Next.js 15, React 19, Stellar SDK 17, Freighter API 6. The source evidence pack identifies a historical Stellar Testnet snapshot at ledger 4,856,253, observed 2026-09-24. Four project registrations are documented.

## 2. Reuse matrix

| Existing NikoSun concept | SolarProof treatment |
|---|---|
| Solar project identity / description | Reuse domain concept; redesign account as Solana Project PDA |
| Creator authority | Reuse role concept; enforce signer + PDA relationship |
| XLM purchase | Do not port in MVP; future SPL token design required |
| Internal project participation balance | Do not assume transferable SPL token; make explicit future design decision |
| `deposit_revenue` | Deferred; separate financial protocol design |
| `reward_per_token_stored` | Do not copy blindly; requires new accounting model and transfer semantics |
| `claim_revenue` | Deferred; requires vault and replay-safe claim model |
| `withdraw_sales` | Deferred; requires vault segregation and withdrawal policy |
| `update_energy` | Replace with declared metric update plus evidence / attestation linkage |
| Freighter | Replace with supported Solana Mobile wallet flow |
| `/proof` historical snapshot | Preserve as legacy Stellar evidence; do not relabel as Solana proof |
| Holder indexer | Rebuild around Solana program events and account reads |
| Design system | Reuse brand colors, typography, content hierarchy where useful |

## 3. Legacy projects

Source README names:
1. Solar Lima Miraflores
2. Solar Lima Norte
3. Solar Arequipa
4. Solar San Martín

Treat these as migration candidates / demo fixtures only. Do not claim their Solana registration, current state, energy production, or legal status until new on-chain transactions and source evidence exist.

## 4. Historical proof boundary

The source `evidence/README.md` and `transactions.md` state that the proof pack is a historical snapshot at ledger 4,856,253, observed 2026-09-24. Later project registrations are intentionally excluded from that snapshot. It is not a live-state guarantee and does not establish physical generation or legal title.

## 5. Migration procedure

1. Preserve Stellar repository and deployment unchanged.
2. Create a separate SolarProof repository / branch.
3. Import only domain models, copy, visual patterns, and tested business concepts.
4. Implement new Anchor accounts and instructions.
5. Create new Devnet project PDAs; do not reuse Stellar IDs as Solana addresses.
6. Attach legacy source links as provenance metadata where appropriate.
7. Create new evidence records with their own digest and transaction.
8. Label legacy Stellar proof and new Solana proof separately.
9. Never bridge user balances or financial claims without a separately reviewed bridge protocol.

## 6. Open questions requiring decisions
- Are projects created by one admin or self-service creators?
- Are evidence commits creator-only, or can approved third-party issuers submit?
- Which off-chain storage provider is acceptable?
- Are documents public, private, or access-controlled?
- What evidence file types and size limits are allowed?
- Is any financial participation feature actually required by judging criteria?
