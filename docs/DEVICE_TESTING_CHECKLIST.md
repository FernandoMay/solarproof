# Device Testing Checklist — SolarProof Android

## Environment
- **APK:** `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`
- **Size:** 118 MB
- **Version:** 0.1.0 (versionCode 1)
- **Signed:** Yes (RSA 2048-bit)
- **Architecture:** ARM64 (arm64-v8a)
- **SHA-256:** `3c08b930ff8b999f58ce20a96fb4da4a32e06ca9da9a09af9284a5f9fd95229f`
- **GitHub Release:** https://github.com/FernandoMay/solarproof/releases/tag/v0.1.0

## Prerequisites
- [ ] Android device (API 26+ / Android 8.0+)
- [ ] Phantom, Solflare, or Solana Mobile Wallet installed
- [ ] Devnet SOL in wallet (from faucet.solana.com)
- [ ] "Install from unknown sources" enabled

## Test Matrix

### 1. Installation
- [ ] APK downloads from GitHub Release
- [ ] APK installs without error
- [ ] App icon appears in launcher
- [ ] App launches without crash

### 2. Explore
- [ ] Project list loads from Devnet RPC
- [ ] Project cards show correct data (name, location, capacity, price)
- [ ] Tap on project card navigates to detail
- [ ] Pull-to-refresh works
- [ ] Empty state shown if no projects

### 3. Project Detail
- [ ] Project PDA, creator, capacity, price displayed
- [ ] Evidence list loads
- [ ] "Creator-declared" label visible
- [ ] "Not provided" for missing values (not 0)

### 4. Evidence
- [ ] Evidence records load
- [ ] SHA-256 hash displayed
- [ ] Artifact URI displayed
- [ ] Tap on evidence navigates to verify screen

### 5. Wallet Connection
- [ ] MWA detects installed wallets (Phantom/Solflare)
- [ ] Connect wallet flow works
- [ ] Wallet address displayed correctly
- [ ] Disconnect works
- [ ] Reconnect after app restart

### 6. Transaction Signing
- [ ] Purchase flow: enter amount → sign → confirm
- [ ] Transaction signature returned
- [ ] Success feedback shown
- [ ] Portfolio updated after purchase

### 7. Transaction Rejection
- [ ] User rejects transaction in wallet
- [ ] App shows error message
- [ ] App state not corrupted
- [ ] Retry available

### 8. Transaction Success
- [ ] Purchase transaction confirmed on-chain
- [ ] Vault balance updated
- [ ] Participation account created
- [ ] Portfolio reflects new holding

### 9. Confirmation
- [ ] Transaction signature displayed
- [ ] "Open in Explorer" link works
- [ ] Transaction verifiable on Solana Explorer (Devnet)

### 10. Portfolio
- [ ] Token balances displayed
- [ ] Claimable revenue shown
- [ ] Claim button works
- [ ] After claim: balance updated

### 11. Claim
- [ ] Claim revenue flow works
- [ ] Transaction signed and confirmed
- [ ] Pending claim → 0 after claim
- [ ] Total claimed updated

### 12. Error/Retry
- [ ] Network error shows retry button
- [ ] Retry works
- [ ] Invalid input shows validation error
- [ ] Timeout shows appropriate message

### 13. Network Handling
- [ ] Offline state detected
- [ ] Reconnect after network restored
- [ ] RPC calls retry on failure
- [ ] Loading states shown during network calls

### 14. Deep Links / Explorer Links
- [ ] Explorer links open in browser
- [ ] Transaction signature link works
- [ ] Address link works
- [ ] Back navigation works

### 15. Integrations
- [ ] Supabase: project sync works
- [ ] Firecrawl: solar data lookup works
- [ ] ElevenLabs: voice narration works
- [ ] Pollar: config loads (if key configured)

## Required Evidence for Submission

For each test, capture:
- [ ] Screenshot of screen before action
- [ ] Screenshot of wallet approval prompt
- [ ] Screenshot of success state
- [ ] Transaction signature (copy)
- [ ] Screen recording of full flow (≤3 min)

## Device Info Template

```
Device: ________________
Android version: ________________
APK version: 0.1.0
APK SHA-256: 3c08b930ff8b999f58ce20a96fb4da4a32e06ca9da9a09af9284a5f9fd95229f
Wallet used: ________________
Devnet SOL balance: ________________
Test date: ________________
Tester: ________________
```

## Status

**NOT TESTED ON PHYSICAL DEVICE.** All testing has been done via:
- TypeScript typecheck (0 errors)
- Android build (assembleRelease successful)
- Browser automation (web app only)
- Unit/integration tests (Anchor + packages)

**This checklist must be completed on a physical Android device before submission.**
