/**
 * DEMO ONLY — clearly labelled, NOT on-chain, NOT a promise of returns.
 *
 * Pure calculation used to illustrate "if revenue R were distributed
 * pro-rata to participation P under explicit rules, share would be X".
 * It is separate from any on-chain settlement (which is NOT implemented in
 * the hackathon MVP; see docs/PROTOCOL.md §4). Never render as real yield.
 */
export interface DemoDistributionInput {
  /** total demo reward pool in the demo's units (e.g. USDC cents) */
  poolUnits: number;
  /** caller's demo participation units */
  participationUnits: number;
  /** total demo participation units across all participants */
  totalParticipationUnits: number;
}

export interface DemoDistributionResult {
  label: "DEMO CALCULATION — NOT ON-CHAIN, NOT A PROMISE OF RETURN";
  shareUnits: number;
  shareBps: number;
}

export function calculateDemoDistribution(input: DemoDistributionInput): DemoDistributionResult {
  const { poolUnits, participationUnits, totalParticipationUnits } = input;
  if (
    !Number.isFinite(poolUnits) ||
    !Number.isFinite(participationUnits) ||
    !Number.isFinite(totalParticipationUnits) ||
    poolUnits < 0 ||
    participationUnits < 0 ||
    totalParticipationUnits < 0
  ) {
    throw new Error("invalid demo distribution input");
  }
  if (totalParticipationUnits === 0) {
    return { label: "DEMO CALCULATION — NOT ON-CHAIN, NOT A PROMISE OF RETURN", shareUnits: 0, shareBps: 0 };
  }
  const shareBps = Math.floor((participationUnits * 10_000) / totalParticipationUnits);
  const shareUnits = Math.floor((poolUnits * participationUnits) / totalParticipationUnits);
  return { label: "DEMO CALCULATION — NOT ON-CHAIN, NOT A PROMISE OF RETURN", shareUnits, shareBps };
}
