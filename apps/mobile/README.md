# apps/mobile

Android-first Solana Mobile client specification.

## MVP capabilities
- Explore solar projects.
- View project details and provenance labels.
- List and inspect evidence records.
- Hash exact file bytes with SHA-256.
- Compare local digest to on-chain commitment.
- Connect a supported Solana wallet.
- Submit evidence commitment on Devnet.
- Show transaction receipt and explorer link.

## Implementation gate
Confirm current official Solana Mobile wallet and React Native / Expo compatibility before pinning dependencies. Do not claim Seeker-specific integration without device testing.

## Build (verified in this environment)
- Node 26 + JDK 17 (Temurin) + Android SDK (platforms 34-36, build-tools 35/36).
- `npm install`
- `npx expo prebuild --platform android --clean`
- `cd android && ./gradlew assembleDebug`
- Output: `android/app/build/outputs/apk/debug/app-debug.apk` (sha256 `3b621b92646f6eb5789f9ae4ac93d403c9f88ad2ecd27542157f85eff8cc6db8`).
- Typecheck: `npx tsc -p tsconfig.json --noEmit` (passes).
- Runtime on device: not executed (no device/emulator attached in this environment); wallet flow is code-reviewed only.


## Pollar native payments

The project detail screen mounts Pollar's React Native provider when `EXPO_PUBLIC_POLLAR_API_KEY` is set. The SDK uses Expo SecureStore for session/DPoP persistence and the runtime polyfills loaded from `polyfill.js`.

Required build environment:

- `EXPO_PUBLIC_POLLAR_API_KEY`: publishable Pollar app key (never a private server secret).
- `EXPO_PUBLIC_POLLAR_SOLANA_USDC_MINT`: optional; defaults to Circle USDC on Solana Devnet.

Pollar's dashboard must enable Solana Devnet, USDC, authentication, wallet provisioning, and the native app configuration/allowlist required by the account. The WalletButton owns wallet creation and respects the app's custody policy.

The mobile USDC contribution sends to the project's creator wallet. It does not execute the protocol's native-SOL purchase instruction. The code path is present, but a real Pollar login, funded Devnet wallet, confirmed payment signature, and physical-device run are still required before claiming native E2E or the Pollar track.
