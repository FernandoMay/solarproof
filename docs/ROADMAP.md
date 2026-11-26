# 3-day Hackathon Execution Roadmap

This is a prioritization plan, not a claim that work has already been completed.

## Before the event / Day 0
- Confirm official submission rules and judging criteria.
- Freeze MVP scope and visual direction.
- Verify current Solana Mobile SDK and wallet compatibility.
- Create repo, CI, lint, typecheck, test harness.
- Prepare sample evidence files and demo project metadata.

## Day 1 — Protocol and core app
- Scaffold Anchor program.
- Implement config, project creation, project reads, evidence commit.
- Write positive and negative program tests.
- Scaffold Android app and navigation.
- Implement project list / detail with seeded read-only fixtures.

## Day 2 — Wallet and evidence
- Integrate supported wallet connection.
- Implement local SHA-256 and evidence metadata validation.
- Submit evidence commitment on Devnet.
- Read back account and show transaction receipt.
- Add mismatch / unavailable states.

## Day 3 — Polish and proof
- Test on target Android device / emulator.
- Fix transaction and RPC edge cases.
- Capture screenshots and demo recording.
- Publish deployment and evidence pack.
- Complete README and submission checklist.
- Rehearse 3-minute demo.

## Cut line
If schedule slips, preserve this minimum:
1. project discovery,
2. evidence digest verification,
3. wallet connection,
4. one real Devnet evidence commitment,
5. explorer proof.
Defer financial participation and distributions.
