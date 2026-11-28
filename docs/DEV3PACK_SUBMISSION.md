# Dev3pack Submission Checklist

## Project statement
NikoSun SolarProof is a Solana Mobile application for discovering solar projects and verifying the integrity and provenance of supporting evidence through on-chain cryptographic commitments.

## Be transparent about lineage
Describe it as a new Solana implementation informed by the existing NikoSun Stellar prototype. Do not claim that the original Stellar deployment is a Solana deployment or that Stellar balances / assets were migrated.

## Submission assets (filled)
- [x] Project name: NikoSun SolarProof — "Discover. Verify. Participate. Prove."
- [x] Public source repository: https://github.com/FernandoMay/solarproof (branch `solarproof-foundation`)
- [ ] Short demo video — script in `docs/DEMO_SCRIPT.md`; recording not captured in this environment.
- [x] Android build / install instructions: `apps/mobile/README.md` + `docs/MOBILE.md`; APK `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (sha256 `3b621b92646f6eb5789f9ae4ac93d403c9f88ad2ecd27542157f85eff8cc6db8`).
- [x] Devnet program ID: `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu`
- [x] Successful Devnet transactions: initialize `38fBsti3…`, create_project `2E4G2q67…`, commit_evidence `YSSRcKBi…` (see `evidence/devnet/transactions.md`)
- [x] Explorer links: https://explorer.solana.com/address/BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu?cluster=devnet
- [ ] Screenshots of mobile app — none captured (no device run).
- [x] README with architecture and limitations.
- [ ] Team / builder attribution — to be filled by submitter.
- [ ] Confirm current event eligibility and submission rules from official event portal (not done in this environment).

## Claims policy
Allowed:
- “Evidence digest committed on Solana Devnet.”
- “Downloaded file matches the on-chain digest.”
- “Creator-submitted evidence.”
- “Built for Solana Mobile.”

Avoid:
- “Blockchain verified the solar plant.”
- “Audited energy production.”
- “Guaranteed yield.”
- “Ownership token” unless legal and technical status is established.


## Pollar track — claim only with transaction evidence

Pollar web and React Native payment flows are now implemented in source using the official SDK. They send USDC to the project creator wallet and display the returned Solana transaction signature. This payment is a creator contribution, **not** the protocol's native-SOL participation purchase and does not create a Participation account.

Do not claim the Pollar track as demonstrated until a real Pollar account completes authentication and wallet provisioning, a nonzero Devnet USDC transfer returns `status: "success"`, and the signature is independently checked for mint, sender, recipient, and amount. The native flow also needs a physical Android device run. Source integration alone is not E2E evidence. See `docs/POLLAR_INTEGRATION.md`.
