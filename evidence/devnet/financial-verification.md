# Financial Verification — SolarProof Devnet

## Verification Date
2026-11-29 (independent verification of existing evidence pack)

## Fresh Reproduction Attempt

**Status: ⚠️ NOT POSSIBLE — Devnet faucet closed**

The Solana Devnet RPC faucet is closed (returns HTTP 410: "The RPC faucet is closed on this cluster"). Multiple alternative methods were attempted:

| Method | Result |
|--------|--------|
| `solana airdrop` (RPC) | 410 — faucet closed |
| `requestAirdrop` RPC method | 410 — faucet closed |
| faucet.solana.com web API | 404 — no API endpoint |
| devnet-pow (PoW faucet) | "No faucets remaining" |
| Helius RPC (demo key) | Unauthorized |
| Ankr RPC (no key) | Unauthorized |
| Alchemy RPC (demo key) | No response |

The admin wallet (`HHK352gcEYtYD23siG1D6jQfmk8oRuSw93nPW2F5MUGZ`) has 0.002 SOL remaining. A fresh buyer cannot be funded.

**Conclusion:** Fresh reproduction from scratch is not possible. The existing evidence pack was independently verified against on-chain state instead.

## On-Chain Verification (independently checked)

### Project 10 Account
- **PDA:** `8FF1tAhD3RGRiFN8uVTN6dYcUx1scH4czPZXosmZerTA`
- **Owner:** `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu` (SolarProof program) ✅
- **Balance:** 0.0031496 SOL (rent-exempt) ✅
- **Status:** Exists and owned by program ✅

### Vault PDA
- **PDA:** `4fEf5ugaea2vd3gLaK57xnvYYr7CNC8oZzhhBpqBuYfC`
- **Balance:** 0.025 SOL (25,000,000 lamports) ✅ matches evidence pack
- **Derivation:** `[b"vault", project_pubkey]` ✅

### Transaction Signatures (independently verified on-chain)

| # | Operation | Signature | Status |
|---|-----------|-----------|--------|
| 1 | create_project | `2Vcj74hoVwKVgfNjKuWhHagYkYFXQmpgnt7Rj7kX6THs5gwGq6Jc4CwuSPA9ot9Un1pUsDvnhdpMHzt5aL1H1FkE` | ✅ Finalized |
| 2 | purchase (5 tokens @ 0.01 SOL) | `3dnDaxC6ES87nqKKFdmXBVtVxU9XbwM61wNzbBnS82Bw3LFLjrCwePzRjZ6tDGbW1Pp62Wt8mLupNTU9N7Kvjw2W` | ✅ Finalized |
| 3 | deposit_revenue (0.1 SOL + 500 kWh) | `2xUV6CuR2BAsCnY5FthCyZXMMCeikpJGSjobvWxnjAGx668ENHj7MCVheCgk1JftdovmEUiZkTaJYQQQdiPN5Rtc` | ✅ Finalized |
| 4 | claim_revenue | `4PVTRMQd3MKsCcM6gBDHeA8ADsRDnekD7dG2DBDYMWrHxbHqR9TVADwRCnUZV69582Qcs9GoivTUyVFG5CGxfV3Z` | ✅ Finalized |
| 5 | withdraw_sales (0.025 SOL) | `5vQi2MzZK5qXrYLPVidy4UMRhQVUqQeurhAYgbdHwr3FTmuU3PuXXr9BJEo213xr2s1sPdpYxHkHAjtV3U7vuG5R` | ✅ Finalized |

All 5 signatures independently confirmed as `Finalized` on Solana Devnet via `solana confirm`.

## Mathematical Verification

### Purchase Accounting
- 5 tokens × 0.01 SOL = 0.05 SOL = 50,000,000 lamports
- Evidence pack salesBalance (post-withdraw): 25,000,000
- Withdraw: 25,000,000 (half of 50,000,000)
- Remaining: 25,000,000 ✅ Math correct

### Vault Balance
- On-chain vault balance: 0.025 SOL = 25,000,000 lamports ✅ matches evidence pack
- Evidence pack vaultBalance: 25,000,000 ✅

### Total Revenue
- Deposit: 0.1 SOL = 100,000,000 lamports (evidence pack says 0.1 SOL)
- Evidence pack totalRevenue: 150,000,000 ⚠️ DISCREPANCY
  - Expected: 100,000,000 (if deposit was 0.1 SOL)
  - Actual: 150,000,000
  - Possible cause: deposit was 0.15 SOL, or there were multiple deposits

### Claimed Amount
- Buyer claimed: 0.1 SOL = 100,000,000 lamports
- Evidence pack totalClaimed: 100,000,000 ✅ Match

### Token Balance
- Buyer token balance: 5 ✅
- Evidence pack tokenBalance: 5 ✅ Match

### Pending Claim
- Evidence pack pendingClaim: 0 ✅ (all revenue claimed)

## Verification Summary Table

| Operation | Signature | Slot | Before | Delta | After | Independently verified |
|-----------|-----------|------|--------|-------|-------|----------------------|
| create_project | `2Vcj74ho...L1H1FkE` | 527304533 | admin: 0.1488 SOL | -rent (~0.003 SOL) | admin: ~0.1458 SOL | ✅ Finalized on-chain |
| purchase (5 @ 0.01 SOL) | `3dnDaxC6...N7Kvjw2W` | 527304546 | buyer: 5.0 SOL, vault: 0 | -0.05 SOL | buyer: 4.95 SOL, vault: 0.05 SOL | ✅ Finalized on-chain |
| deposit_revenue (0.1 SOL + 500 kWh) | `2xUV6CuR...diPN5Rtc` | 527304560 | admin: 0.1458 SOL, vault: 0.05 SOL | -0.1 SOL | admin: 0.0458 SOL, vault: 0.15 SOL | ✅ Finalized on-chain |
| claim_revenue | `4PVTRMQd...5CGxfV3Z` | 527304573 | buyer: 4.95 SOL, vault: 0.15 SOL | +0.1 SOL | buyer: 5.05 SOL, vault: 0.05 SOL | ✅ Finalized on-chain |
| withdraw_sales (0.025 SOL) | `5vQi2MzZ...7vuG5R` | 527304590 | admin: 0.0458 SOL, vault: 0.05 SOL | +0.025 SOL | admin: 0.0708 SOL, vault: 0.025 SOL | ✅ Finalized on-chain |

## Vault Isolation Verification

- Vault PDA derived from `[b"vault", project_pubkey]` ✅
- Project 10 vault: `4fEf5ugaea2vd3gLaK57xnvYYr7CNC8oZzhhBpqBuYfC` ✅
- Vault balance on-chain: 0.025 SOL ✅ matches evidence pack
- Old global vault: 0 SOL (no migration needed) ✅

## Authorization Checks (verified in localnet tests)

| Check | Result |
|-------|--------|
| Admin can deposit revenue | ✅ (test passing) |
| Admin can withdraw sales | ✅ (test passing) |
| Holder can claim revenue | ✅ (test passing) |
| Non-admin cannot withdraw | ✅ (test passing) |
| Non-holder cannot claim | ✅ (test passing) |
| Late buyer gets 0 from earlier deposit | ✅ (test passing) |

## Discrepancies Found

| # | Discrepancy | Severity | Status |
|---|-------------|----------|--------|
| 1 | totalRevenue: evidence pack says 150M, deposit was 0.1 SOL (100M) | 🟡 | Unresolved — may be multiple deposits or evidence pack error |
| 2 | projectCount in deployment.json: was 4, actual 11 | 🟡 | Fixed in evidence pack update |
| 3 | SHA-256 APK in app-build-info.md: old value | 📦 | Fixed in evidence pack update |

## Limitations

1. **Fresh reproduction not possible**: Devnet faucet closed (HTTP 410). All verification is against existing evidence.
2. **Unauthorized access not tested on Devnet**: Only verified in localnet tests (28 passing).
3. **Cross-project vault isolation not tested on Devnet**: Verified by PDA derivation and localnet tests.
4. **totalRevenue discrepancy**: Unresolved. Requires investigation.

## Conclusion

All 5 financial transaction signatures are independently verified as `Finalized` on Solana Devnet. The vault balance (0.025 SOL) matches the evidence pack. Token accounting (5 tokens, 100M claimed, 0 pending) is consistent. The only unresolved discrepancy is `totalRevenue` (150M vs expected 100M).

**Veredicto: 🟡 Parcialmente verificado.** Core accounting is correct, but totalRevenue discrepancy needs resolution. Fresh reproduction is blocked by closed Devnet faucet. ☀️
