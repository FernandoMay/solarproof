# Partner Integrations — SolarProof

## Supabase

| Field | Value |
|-------|-------|
| Provider | Supabase |
| Purpose | Project data sync, activity logging, fast discovery |
| Configuration | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable) |
| Actual test | Connection + upsert + read verified |
| Result | ✅ Working |
| Evidence | Connection test successful, upsert returns no error, select returns data |
| Limitations | Schema not independently verified as applied. RLS policies not audited. |

## Firecrawl

| Field | Value |
|-------|-------|
| Provider | Firecrawl |
| Purpose | External solar irradiance data lookup by location |
| Configuration | `FIRECRAWL_API_KEY` (server-side via Netlify Function) |
| Actual test | API call returns 200 with solar data for Lima, Peru |
| Result | ✅ Working |
| Evidence | `fetchSolarIrradiance("Lima, Peru")` returns annualIrradiance data |
| Limitations | Data is external/unverified. Not independent verification. |

## ElevenLabs

| Field | Value |
|-------|-------|
| Provider | ElevenLabs |
| Purpose | AI voice narration of project details (Spanish) |
| Configuration | `ELEVENLABS_API_KEY` (server-side via Netlify Function) |
| Actual test | API returns 200, audio TTS generated (10KB MP3) |
| Result | ✅ Working |
| Evidence | `generateProjectNarration()` returns audioBase64 |
| Limitations | Premade voice (EXAVITQu4vr4xnSDxMaL). No custom voice cloning. |

## Pollar

| Field | Value |
|-------|-------|
| Provider | Pollar |
| Purpose | USDC payment contribution to creator wallet |
| Configuration | `VITE_POLLAR_API_KEY` (publishable app key) |
| Actual test | Config loads, WalletButton renders, auth modal opens |
| Result | ⚠️ Partially working |
| Evidence | Config loads successfully on web. "Login with Pollar" button visible. |

### Pollar Status Breakdown

| Step | Status | Evidence |
|------|--------|----------|
| SDK installed | ✅ | `@pollar/react` v0.12.0, `@pollar/react-native` v0.12.0 |
| Client initializes | ✅ | `PollarProvider` with apiKey |
| Config loads | ✅ | "Cargando configuración" → ready |
| Auth flow | 🔴 | Not tested (requires Pollar account) |
| Wallet creation | 🔴 | Not tested (requires custody policy setup) |
| USDC transfer | 🔴 | Not executed |
| Transaction signature | 🔴 | Not obtained |
| Independently verified | 🔴 | No |

### Limitations
- Health check returns 403 on native mobile (origin restriction)
- Full flow requires Pollar dashboard account setup
- No E2E transaction executed
- Track NOT claimed

### Product Boundary
Pollar USDC transfer is a **direct SPL token transfer** to the creator's wallet. It does NOT:
- Execute SolarProof's `purchase` instruction
- Create a Participation account
- Interact with SolarProof's Vault PDA
- Affect reward-per-token accounting

This is clearly stated in the UI: "Este flujo transfiere USDC directamente al wallet del creador. Es un pago real verificable en Devnet, pero no ejecuta la instrucción purchase de SolarProof ni crea una participación."
