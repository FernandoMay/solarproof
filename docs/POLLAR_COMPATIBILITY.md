# Pollar Integration — Compatibility & Status

## SDK Version
- `@pollar/react`: 0.12.0
- `@pollar/core`: 0.12.0
- `@pollar/react-native`: 0.12.0

## Official Compatibility (verified from SDK type definitions)

### Solana Support
- ✅ Pollar SDK supports Solana as a chain (`chain: 'SOLANA'`)
- ✅ Solana Devnet is supported ("testnet means devnet" per SDK docs)
- ✅ USDC SPL transfer is supported (`mint` parameter for SPL tokens)
- ✅ Native SOL transfer is supported (omit `mint`)
- ✅ `sendPayment` returns `SubmitOutcome` with `success`/`pending`/`cosign_pending`/`failed` statuses
- ✅ Transaction signature returned for explorer verification

### Web Compatibility
- ✅ `@pollar/react` provides `PollarProvider`, `WalletButton`, `usePollar`
- ✅ `sendPayment` works from web browser
- ⚠️ Requires domain to be in "Allowed Origins" in Pollar dashboard
- ⚠️ Health check returns 403 if origin not configured

### Android/Mobile Compatibility
- ✅ `@pollar/react-native` provides `WalletButton`, `usePollar`
- ✅ `sendPayment` works from React Native
- ❌ Health check returns 403 (origin restriction on native mobile)
- ⚠️ Full flow requires Pollar account authentication + wallet creation
- ⚠️ Custody policy must be configured in Pollar dashboard

### USDC on Solana Devnet
- ✅ Circle USDC mint: `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`
- ✅ Amount in base units (6 decimals)
- ✅ Destination = recipient wallet address

## Current Status

### What IS implemented
- Client initialization with API key (web + mobile)
- `PollarProvider` wrapping payment section (web)
- `WalletButton` for auth (web + mobile)
- `sendPayment` call with SOLANA chain, USDC mint, destination, amount
- Transaction signature display with Solana Explorer link
- Success/pending/failed status handling
- Clear disclaimer: "This is a USDC payment to the creator's wallet. It does NOT execute SolarProof's native SOL purchase instruction nor create a Participation account."

### What is NOT verified
- ❌ No Pollar API key configured in any environment
- ❌ No successful auth flow tested (requires Pollar account)
- ❌ No wallet creation tested (requires custody policy setup)
- ❌ No USDC transfer executed
- ❌ No E2E transaction on Devnet
- ❌ No health check passed (403 origin restriction)
- ❌ No independent verification of Pollar transaction on Solana Explorer

### Limitations
1. **Origin restriction**: Pollar's config endpoint returns 403 for origins not in "Allowed Origins". This blocks both web (if domain not configured) and mobile (native origin not allowed).
2. **Account setup required**: Full flow requires Pollar dashboard account, app configuration, custody policy, and allowed origins.
3. **No server-side proxy**: The current implementation uses publishable app key directly in client. For production, a backend proxy should manage Pollar API calls.
4. **Separate from SolarProof**: Pollar USDC transfer is a direct SPL token transfer to the creator's wallet. It does NOT interact with SolarProof's on-chain program, does NOT create Participation accounts, and does NOT affect SolarProof's financial layer (Vault, reward-per-token, etc.).

## Security Assessment

- ✅ No private secrets in VITE_* or EXPO_PUBLIC_* (only publishable app key)
- ✅ No hardcoded secrets in source code
- ✅ Pollar API key stored in environment variables, not in git
- ⚠️ Pollar API key would be visible in client bundle (publishable key by design)
- ⚠️ For production, consider backend proxy for Pollar API calls

## Claim Status

**Pollar track ($500): NOT CLAIMED**

Reason: No E2E transaction has been executed. The integration code exists and follows the SDK's documented API, but:
- No Pollar account configured
- No successful auth/wallet creation
- No USDC transfer completed
- No transaction signature to verify

To claim this track, the following evidence is required:
1. Screenshot of Pollar dashboard with app configured
2. Screenshot of successful auth + wallet creation
3. Screenshot of USDC transfer initiation
4. Transaction signature on Solana Devnet
5. Independent verification on Solana Explorer
6. Before/after balance screenshots

## Separation from SolarProof Financial Layer

```
SolarProof native flow (SOL):
  User → purchase() → Vault PDA → deposit_revenue() → claim_revenue() → withdraw_sales()
  On-chain: Participation account, reward-per-token accounting

Pollar USDC flow (separate):
  User → Pollar sendPayment() → SPL transfer → Creator's wallet
  On-chain: SPL token transfer (no SolarProof program interaction)
  No Participation account created
  No Vault interaction
  No reward-per-token accounting
```

These are **distinct operations**. Pollar USDC contribution does NOT purchase SolarProof participation. This is clearly stated in the UI.
