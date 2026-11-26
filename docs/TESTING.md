# Test Plan and Acceptance Criteria

## 1. Program unit tests

- Initialize config once; reject second initialization.
- Create project with valid fields.
- Reject zero / oversized / invalid fields.
- Reject unauthorized project update.
- Commit evidence with 32-byte digest.
- Reject wrong project PDA / wrong evidence PDA.
- Reject duplicate evidence ID.
- Reject non-monotonic evidence version.
- Revoke evidence only by authorized actor.
- Pause blocks mutation instructions.
- Superseded evidence remains readable.

## 2. Evidence package tests

- SHA-256 known test vectors.
- Exact-byte hashing (newline / encoding changes alter digest).
- File too large rejected.
- Unsupported MIME type rejected.
- Hash mismatch returns `MISMATCH`.
- Missing file returns `UNAVAILABLE`.
- Revoked / superseded state is visible.
- URI credentials are rejected.

## 3. Mobile integration tests

- Wallet absent.
- Wallet installed but connection rejected.
- Wallet connected on wrong cluster.
- User rejects transaction.
- Transaction confirmed.
- RPC timeout followed by successful reconciliation.
- Duplicate tap does not create duplicate submission.
- App restarts after submission and restores receipt state.

## 4. E2E demo test

1. Launch app on Devnet.
2. Open a seeded project.
3. Open evidence record.
4. Verify exact file and see `MATCH`.
5. Change one byte in local copy and see `MISMATCH`.
6. Connect wallet.
7. Commit a new evidence record.
8. Verify account state through RPC.
9. Open transaction in Solana Explorer.

## 5. Release gate

No “working” or “deployed” claim without:
- test output,
- program ID,
- transaction signature,
- account readback,
- device / emulator evidence,
- known limitations.
