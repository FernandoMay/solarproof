# Evidence Verification — SolarProof Devnet

## Demo Project (Project 10)

| Field | Value |
|-------|-------|
| Project PDA | `8FF1tAhD3RGRiFN8uVTN6dYcUx1scH4czPZXosmZerTA` |
| Project ID | 10 |
| Name | SolarProof Devnet Demo |
| Location | Lima, Peru |
| Capacity | 250 kW (creator-declared) |
| Price | 0.10 SOL |
| Status | Active |

## Evidence Record

| Field | Value |
|-------|-------|
| Evidence PDA | `98q5drLnLkReLByEjvWzmbkHXTZNwWQohjX5hLs5Tzes` |
| Evidence ID | 0 |
| Version | 1 |
| Issuer (self-declared) | SolarProof demo |
| Evidence type | generation_report |
| Status | committed |

## Hashing Method

- **Algorithm:** SHA-256
- **Input:** Exact bytes of source artifact (no normalization, no trimming)
- **Tool:** `sha256sum` / `@solarproof/evidence` package
- **Digest (hex):** `eefffde37333cad8dcda5671ca067ef54483da858ea380d5155c15ea37e3f7be`

## Source Data

- **File:** `evidence/devnet/samples/solarproof-generation-report.md`
- **URI:** `https://github.com/FernandoMay/solarproof/raw/solarproof-foundation/evidence/devnet/samples/solarproof-generation-report.md`

## Verification Result

- **On-chain digest:** `eefffde37333cad8dcda5671ca067ef54483da858ea380d5155c15ea37e3f7be`
- **Computed digest (SHA-256 of source):** `eefffde37333cad8dcda5671ca067ef54483da858ea380d5155c15ea37e3f7be`
- **Result:** ✅ MATCH (integrity only)
- **Commit transaction:** See `evidence/devnet/transactions.md`

## Verification Method

1. Download source artifact from URI
2. Compute SHA-256 of exact bytes: `sha256sum <file>`
3. Compare with `Evidence.sha256` field on-chain
4. If equal → MATCH (integrity match only, not factual accuracy)

## Limitations

- MATCH = integrity match only. Does NOT certify:
  - Physical solar plant exists
  - Document is authentic
  - Energy figures are accurate
  - Legal ownership or investment rights
