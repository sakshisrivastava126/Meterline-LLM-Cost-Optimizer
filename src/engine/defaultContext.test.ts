import { describe, expect, it } from "vitest";
import { defaultContext } from "./defaultContext";
import { calculateReport } from "./engine";
import type { WorkloadLine } from "./types";

/** Integration: real prices + real tiers. Asserts behaviour, not exact prices, so it survives price updates. */
describe("calculateReport with the default context", () => {
  const classification: WorkloadLine = {
    id: "support-tickets",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 50,
    taskType: "classification_extraction",
    quality: "cheapest",
    repeatedPrefixShare: 0.6,
    deferrableShare: 0.3,
  };

  it("downgrades a flagship classification line at 'cheapest' quality, without double counting", () => {
    const report = calculateReport([classification], defaultContext);
    const line = report.lines[0];
    if (!line) throw new Error("no line");

    const downgrade = line.levers.find((l) => l.lever === "downgrade");
    expect(line.recommendedModel.id).not.toBe("gpt-6.3-astra");
    expect(downgrade?.savings).toBeGreaterThan(0);
    // The recommended model must actually be eligible, and options carry their quality tier.
    expect(defaultContext.eligibleModels("classification_extraction", "cheapest")).toContain(
      line.recommendedModel.id,
    );
    expect(line.options[0]?.id).toBe(line.recommendedModel.id);
    for (const o of line.options) expect(o.qualityTier).toBeDefined();

    const leverSum = line.levers.reduce((s, l) => s + l.savings, 0);
    expect(Math.abs(leverSum - (line.currentMonthly - line.optimisedMonthly))).toBeLessThan(0.005);
    const { selfServeMonthlySavings, committedMonthlySavings, currentMonthly, optimisedMonthly } =
      report.totals;
    expect(
      Math.abs(
        selfServeMonthlySavings + committedMonthlySavings - (currentMonthly - optimisedMonthly),
      ),
    ).toBeLessThan(0.005);
  });

  it("keeps a frontier line on a frontier model", () => {
    const report = calculateReport(
      [{ ...classification, taskType: "code_generation", quality: "frontier" }],
      defaultContext,
    );
    const id = report.lines[0]?.recommendedModel.id ?? "";
    expect(defaultContext.eligibleModels("code_generation", "frontier")).toContain(id);
  });
});
