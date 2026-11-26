#!/usr/bin/env bash
# Full anchor test on a fresh local validator (solana-test-validator 4.x).
set -euo pipefail

export PATH="$HOME/tools/bin:$HOME/tools/solana/bin:$HOME/.cargo/bin:$PATH"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LEDGER="${LEDGER:-${TMPDIR:-/tmp}/solarproof-ledger}"
URL="http://127.0.0.1:8899"
WALLET="${ANCHOR_WALLET:-$HOME/.config/solana/id.json}"

if [[ ! -f "$WALLET" ]]; then
  mkdir -p "$(dirname "$WALLET")"
  solana-keygen new --no-bip39-passphrase --silent -o "$WALLET" --force
fi
ADMIN="$(solana-keygen pubkey "$WALLET")"

VALIDATOR_PID=""
cleanup() { [[ -n "$VALIDATOR_PID" ]] && kill "$VALIDATOR_PID" 2>/dev/null || true; }
trap cleanup EXIT

solana-test-validator --reset --quiet --ledger "$LEDGER" >/dev/null 2>&1 &
VALIDATOR_PID=$!

# wait for RPC
for _ in $(seq 1 60); do
  if solana cluster-version --url "$URL" >/dev/null 2>&1; then break; fi
  sleep 0.5
done
solana airdrop 100 "$ADMIN" --url "$URL" >/dev/null

cd "$ROOT"
ANCHOR_PROVIDER_URL="$URL" ANCHOR_WALLET="$WALLET" \
  anchor test --skip-local-validator --skip-lint "$@"
