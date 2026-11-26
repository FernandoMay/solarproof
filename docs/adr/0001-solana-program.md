# ADR 0001 — Implement SolarProof as a new Solana program

- Status: Proposed
- Date: 2026-11-26

## Context
NikoSun's current public implementation is a Soroban / Stellar contract. Solana programs have different account, ownership, signer, CPI, token, and deployment models.

## Decision
Implement a new Anchor program for SolarProof. Reuse domain concepts and product logic, not Soroban bytecode or storage assumptions.

## Consequences
- New PDAs and program ID.
- New wallet integration.
- New Devnet proof pack.
- No automatic migration of balances or legal claims.
- Financial features require a separate protocol design.
