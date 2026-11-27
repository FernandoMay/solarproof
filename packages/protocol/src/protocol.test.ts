import { describe, it, expect } from "vitest";
import { calculateDemoDistribution, INSTRUCTION_DISCRIMINATORS } from "./index.js";

describe("protocol", () => {
  it("demo distribution is pro-rata floor", () => {
    const r = calculateDemoDistribution({ poolUnits: 420, participationUnits: 100, totalParticipationUnits: 10000 });
    expect(r.shareUnits).toBe(4);
    expect(r.shareBps).toBe(100);
    expect(r.label).toContain("NOT ON-CHAIN");
  });

  it("zero total participation -> zero", () => {
    expect(calculateDemoDistribution({ poolUnits: 420, participationUnits: 0, totalParticipationUnits: 0 }).shareUnits).toBe(0);
  });

  it("rejects invalid input", () => {
    expect(() => calculateDemoDistribution({ poolUnits: -1, participationUnits: 1, totalParticipationUnits: 1 })).toThrow();
  });

  it("has all six instruction discriminators of length 8", () => {
    expect(Object.keys(INSTRUCTION_DISCRIMINATORS)).toHaveLength(11);
    for (const d of Object.values(INSTRUCTION_DISCRIMINATORS)) expect(d).toHaveLength(8);
  });
});
