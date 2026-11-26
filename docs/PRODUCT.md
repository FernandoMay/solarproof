# Product Requirements — NikoSun SolarProof

## 1. Product thesis

SolarProof makes solar-project information and its supporting evidence inspectable. It is not merely a token dashboard. A reviewer should be able to understand what is claimed, who supplied the evidence, whether the evidence file matches its on-chain commitment, and what a wallet transaction actually did.

Tagline: **Discover. Verify. Participate. Prove.**

## 2. Problem

Solar project interfaces can present project descriptions, energy metrics, financial activity, and documents without making their provenance obvious. A blockchain transaction alone does not prove a physical installation exists or that a reported energy figure is true.

## 3. Users

- **Explorer / reviewer:** discovers projects and inspects project facts and evidence.
- **Project creator / operator:** registers a project and submits evidence packages.
- **Wallet user:** connects a Solana wallet and performs an explicitly labelled Devnet demo action.
- **Judge / auditor:** follows public evidence and independently checks transactions.

## 4. MVP user journeys

### Journey A — Discover
1. Open Home.
2. See projects with status, location label, capacity / energy values only when sourced, and evidence count.
3. Open a project detail.
4. See project description, creator, network, and data provenance labels.

### Journey B — Verify evidence
1. Open Evidence.
2. Inspect document name, issuer, issue date, evidence type, and verification status.
3. App downloads or receives the exact evidence bytes.
4. App computes SHA-256 locally.
5. App compares the digest with the on-chain commitment.
6. App reports `MATCH`, `MISMATCH`, or `UNAVAILABLE`, never a vague success.

### Journey C — Commit evidence (creator flow)
1. Creator selects an allowed evidence file.
2. App validates file type / size and computes SHA-256.
3. Creator reviews metadata and disclosure.
4. Wallet signs a Devnet transaction.
5. Program stores the digest and compact metadata on-chain.
6. UI displays transaction signature and explorer link.

### Journey D — Wallet demo action
A clearly labelled Devnet-only interaction demonstrates that the app can request a wallet signature and submit a program instruction. It must not be represented as a real investment or purchase of a legally enforceable financial interest.

## 5. MVP screens

- Home / project discovery.
- Project detail.
- Evidence list and evidence detail.
- Verify evidence result.
- Connect wallet / wallet status.
- Submit evidence (creator role).
- Transaction receipt.
- Portfolio / activity (read-only demo state).
- About / methodology / disclaimers.

## 6. Non-goals for hackathon MVP

- Mainnet launch.
- Fiat valuation or price oracle.
- Claims of legal ownership or fractional title.
- Real-money fundraising or investment solicitation.
- Guaranteed yield, APY, dividends, or returns.
- Physical sensor certification without a defined independent source and attestation process.
- Unreviewed bridge between Stellar and Solana.
- Migration of Stellar balances or user funds.

## 7. Product language

Use:
- “Creator-declared”
- “Document hash matches on-chain commitment”
- “Issuer-stated”
- “Devnet demonstration”
- “Not independently verified”

Do not use without evidence:
- “Verified solar plant”
- “Audited generation”
- “Guaranteed returns”
- “Tokenized ownership”
- “Investment”
- “Carbon credits”
- “Real-time IoT verified”

## 8. MVP acceptance criteria

- User can open a project and distinguish declared facts from evidence-backed facts.
- User can inspect at least one evidence item with issuer, timestamp, digest, and status.
- App computes a SHA-256 digest from exact bytes and reports match / mismatch.
- Creator can commit evidence on Devnet using a wallet signature.
- A reviewer can inspect the transaction on Solana Explorer.
- Every screen clearly indicates Devnet.
- No secrets or personal documents are written on-chain.
- Empty, stale, missing, and failed RPC states are explicit; unknown values are not rendered as zero.
