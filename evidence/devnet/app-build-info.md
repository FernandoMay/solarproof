# Android app build info

- App ID: `com.nikosun.solarproof`
- App name: NikoSun SolarProof
- Version: 0.1.0 (versionCode 1)
- Platform: Android-first (Solana Mobile target)
- Build variant: debug (standalone, no dev client)
- minSdkVersion: 24
- Built with: Expo SDK 58 + React Native 0.88.1 + `@wallet-ui/react-native-kit` 4.4.1
- Node: 26.13.1 · JDK: Temurin 17.0.21.1 · Android SDK platforms 34-36 · build-tools 35/36
- APK: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (sha256 `3b621b92646f6eb5789f9ae4ac93d403c9f88ad2ecd27542157f85eff8cc6db8`)
- Build result: **BUILD SUCCESSFUL**
- Program ID baked in: `BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu` (Solana Devnet)
- RPC: `https://api.devnet.solana.com`
- Polyfill: `react-native-quick-crypto` `install()` + `react-native-get-random-values`
- Entry point: `./index.js` → `./polyfill` first → `registerRootComponent(App)`
- Vault: per-project PDA (seeds: `[b"vault", project_pubkey]`)
