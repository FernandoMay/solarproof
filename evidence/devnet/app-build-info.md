# Android app build info

## Release APK (for submission)
- App ID: `com.nikosun.solarproof`
- App name: NikoSun SolarProof
- Version: 0.1.0 (versionCode 1)
- Platform: Android-first (Solana Mobile target)
- Build variant: **release** (signed, minified, ARM64-only)
- minSdkVersion: 24
- Built with: Expo SDK 58 + React Native 0.88.1 + `@wallet-ui/react-native-kit` 4.4.1
- Node: 26.13.1 · JDK: Temurin 17.0.21.1 · Android SDK platforms 34-36 · build-tools 35/36
- APK: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk` (118 MB)
- SHA-256: `3c08b930ff8b999f58ce20a96fb4da4a32e06ca9da9a09af9284a5f9fd95229f`
- Signature: v2 scheme (APK Signature Scheme v2), 1 signer
- Keystore: independent release keystore (solarproof-release.jks, RSA 2048, 10000 days validity)
- apksigner verify: **Verifies** ✅
- abiFilters: arm64-v8a only
- R8 minification: enabled
- Build result: **BUILD SUCCESSFUL** in 15m 48s

## Debug APK (development only)
- APK: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (232 MB, all ABIs)
- SHA-256: `3b621b92646f6eb5789f9ae4ac93d403c9f88ad2ecd27542157f85eff8cc6db8`

## Program ID baked in
- `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu` (Solana Devnet)
- RPC: `https://api.devnet.solana.com`

## Status
- APK built and verified. **Not installed on device** (Xiaomi subscreen launcher blocks adb install in some cases).
- Wallet flow: code-reviewed + typechecked, not device-tested with real wallet.
- Fake wallet MWA installed on device for automated testing.
