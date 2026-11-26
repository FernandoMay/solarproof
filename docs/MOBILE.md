# Solana Mobile Application Specification

## 1. Platform target

Android-first application designed for Solana Mobile devices, with a responsive web reviewer surface optional. Verify current Solana Mobile SDK / wallet integration documentation before selecting package versions.

## 2. Wallet requirements

- Use a supported Solana Mobile wallet connection / signing flow.
- Detect installed compatible wallets and handle no-wallet state.
- Display active public key and selected cluster.
- Require explicit user approval for every transaction.
- Never request or store seed phrases / private keys.
- Validate cluster and program ID before signing.
- Reconcile transaction status after timeout before allowing a duplicate retry.

## 3. Navigation

Bottom tabs:
- Explore
- Evidence
- Activity
- Profile

Project detail tabs:
- Overview
- Evidence
- Activity

## 4. UI direction

Retain NikoSun visual continuity:
- Emerald primary `#059669`
- Orange secondary `#ea580c`
- Amber tertiary `#d97706`
- Geist / Inter / JetBrains Mono (verify font licensing and mobile availability)
- EnergyTech visual language; strong information hierarchy; high-contrast data labels.

Mobile-specific:
- Thumb-friendly actions.
- Clear transaction confirmation screens.
- Offline / RPC error states.
- Loading skeletons that do not fabricate values.
- Accessible contrast and scalable text.

## 5. Required screens

1. Splash / network check.
2. Explore projects.
3. Project detail.
4. Evidence list.
5. Evidence detail.
6. Verify result.
7. Wallet connect.
8. Submit evidence.
9. Transaction confirmation.
10. Activity history.
11. Methodology and disclaimers.

## 6. SDK selection gate

Before implementation, verify:
- Current recommended Solana Mobile wallet adapter / wallet UI approach.
- Expo / React Native compatibility and native build requirements.
- Android SDK / minimum OS requirements.
- Whether Seeker-specific APIs or rewards are actually available and relevant.
- App distribution and submission requirements for the event.

Do not assume a Seeker-only feature or claim Seeker integration until tested on a device / supported emulator.
