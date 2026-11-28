# Pollar × SolarProof — Solana payment integration

## Current implementation

The web project detail view now mounts the official `@pollar/react` provider and uses Pollar's `sendPayment({ chain: "SOLANA" })` API. The flow:

1. Authenticates the user with the Pollar app.
2. Creates a Pollar-managed wallet when the account has no Solana wallet.
3. Sends the entered USDC amount to the project's creator wallet.
4. Handles Pollar's `success`, `pending`, `cosign_pending`, and `error` outcomes separately.
5. Shows the returned transaction signature and Solana Explorer link.

Amounts are converted to USDC base units (6 decimals). The default mint is Circle USDC on Solana Devnet:
`4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`.

## Important product boundary

This Pollar action is a **USDC contribution to the creator wallet**. It is not the SolarProof participation purchase. The current Anchor `purchase` instruction transfers native SOL to the project's vault and creates/updates the on-chain Participation account. Pollar's `sendPayment` performs a separate SPL-token transfer and does not call that Anchor instruction. The UI states this distinction; do not describe a Pollar transfer as a token purchase, vault deposit, or participation.

## Pollar dashboard requirements

Configure the Pollar application used by SolarProof:

- Enable the **Solana** chain.
- Enable the **Devnet/testnet** environment used by the app.
- Enable the Circle USDC Devnet mint above (or set the alternative supported mint in the web environment).
- Enable the login method and wallet provisioning required for users to create a Pollar-managed Solana wallet.
- Add the production origin `https://solarproof.netlify.app` to Allowed Origins. Add local development origins separately if needed.

The browser integration needs a **publishable Pollar app key**, not a private server secret. A key intended to be secret must never be exposed through a `VITE_*` variable.

## Web environment

Set these in Netlify's production environment:

- `VITE_POLLAR_API_KEY`: publishable Pollar app key for the Solana-enabled application.
- `VITE_POLLAR_SOLANA_USDC_MINT`: optional; defaults to the Circle USDC Devnet mint above.

Trigger a new production deploy after changing environment variables.

## E2E acceptance checklist

Do not mark the Pollar track as independently demonstrated until all steps have real evidence:

1. Open a live SolarProof project and confirm Pollar app config loads.
2. Authenticate with Pollar.
3. Create a Solana wallet if the account has none.
4. Fund that wallet with Devnet USDC.
5. Send a nonzero USDC amount to the creator wallet.
6. Confirm Pollar returns `status: "success"` (not merely client initialization or a health-check response).
7. Open the transaction signature in Solana Explorer and verify the mint, sender, recipient, and amount.
8. Verify the creator's USDC token-account balance changed by the same amount.

Capture the exact signature, wallet addresses, mint, amount, and a screen recording. Never invent a signature or treat a pending result as confirmed.

## Native app status

The React Native app now mounts `@pollar/react-native` with the Expo SecureStore adapter and required runtime polyfills. Its project view exposes Pollar authentication, Pollar-managed wallet provisioning through the official `WalletButton` (so the dashboard custody policy is respected), and the same USDC `sendPayment` flow. This is implemented in source but has **not yet been verified on a physical Android device with a real Pollar account and a confirmed Devnet transaction**; do not claim native E2E until that evidence exists. Set `EXPO_PUBLIC_POLLAR_API_KEY` in the mobile build environment to the same publishable Pollar app key.

## Credential hygiene

Partner API secrets were previously committed in `netlify.toml`. They have been removed from the current file, but remain in Git history and must be rotated at their providers. Firecrawl and ElevenLabs private credentials must be called through a backend, not embedded in `VITE_*` or `EXPO_PUBLIC_*` client bundles.
