import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "@/engine/assumptions";
import type { LeverName, LeverResult, LineReport, Report } from "@/engine/types";
import { pickCta } from "./cta";
import { buildLeverChart, formatShare } from "./leverChart";

type Savings = Record<LeverName, number>;

const lever = (name: LeverName, savings: number, reason = `${name} reason`): LeverResult => ({
  lever: name,
  costBefore: 1000,
  costAfter: 1000 - savings,
  savings,
  reason,
});

const lineWith = (s: Savings, reasons: Partial<Record<LeverName, string>> = {}): LineReport => ({
  lineId: "l1",
  currentModel: { id: "a", provider: "openai", displayName: "A" },
  currentMonthly: 1000,
  recommendedModel: { id: "a", provider: "openai", displayName: "A" },
  providerSwitch: false,
  levers: (Object.keys(s) as LeverName[]).map((n) => lever(n, s[n], reasons[n])),
  optimisedMonthly: 0,
  options: [],
  headline: "",
});

/** A report whose totals match its lines, built from per-line lever savings. */
function report(
  lines: LineReport[],
  flags: Report["flags"] = { alreadyEfficient: false, highSavings: false },
): Report {
  const sum = (n: LeverName) =>
    lines.reduce((t, l) => t + (l.levers.find((r) => r.lever === n)?.savings ?? 0), 0);
  const savingsByLever: Savings = {
    downgrade: sum("downgrade"),
    routing: sum("routing"),
    caching: sum("caching"),
    batch: sum("batch"),
    committed: sum("committed"),
  };
  const selfServe =
    savingsByLever.downgrade +
    savingsByLever.routing +
    savingsByLever.caching +
    savingsByLever.batch;
  const monthly = selfServe + savingsByLever.committed;
  return {
    lines,
    totals: {
      currentMonthly: 1000 * lines.length,
      optimisedMonthly: 1000 * lines.length - monthly,
      selfServeMonthlySavings: selfServe,
      committedMonthlySavings: savingsByLever.committed,
      monthlySavings: monthly,
      annualSavings: monthly * 12,
      selfServeAnnualSavings: selfServe * 12,
      savingsByLever,
    },
    flags,
    assumptions: DEFAULT_ASSUMPTIONS,
  };
}

describe("buildLeverChart", () => {
  it("orders self-serve levers largest first, with $0 levers last in lever order", () => {
    const chart = buildLeverChart(
      report([lineWith({ downgrade: 100, routing: 0, caching: 300, batch: 0, committed: 50 })]),
    );
    expect(chart.bars.map((b) => b.lever)).toEqual(["caching", "downgrade", "routing", "batch"]);
  });

  it("gives each lever's share of the self-serve total, summing to 100%", () => {
    const chart = buildLeverChart(
      report([lineWith({ downgrade: 100, routing: 0, caching: 300, batch: 100, committed: 50 })]),
    );
    expect(chart.selfServeTotal).toBe(500);
    expect(chart.bars.map((b) => b.share)).toEqual([0.6, 0.2, 0.2, 0]);
    expect(chart.bars.reduce((s, b) => s + b.share, 0)).toBeCloseTo(1, 12);
  });

  it("keeps Meterline's committed savings out of the bars and their percentages", () => {
    const chart = buildLeverChart(
      report([lineWith({ downgrade: 100, routing: 0, caching: 0, batch: 0, committed: 400 })]),
    );
    expect(chart.bars.map((b) => b.lever)).not.toContain("committed");
    expect(chart.bars[0]).toMatchObject({ lever: "downgrade", share: 1 });
    expect(chart.committed).toEqual({ savings: 400, discount: 0.2 });
  });

  it("handles all-zero self-serve savings without dividing by zero, and says why each is $0", () => {
    const chart = buildLeverChart(
      report([
        lineWith(
          { downgrade: 0, routing: 0, caching: 0, batch: 0, committed: 8 },
          { batch: "No requests can wait, so batch pricing doesn't apply." },
        ),
      ]),
    );
    expect(chart.selfServeTotal).toBe(0);
    for (const bar of chart.bars) {
      expect(bar.share).toBe(0);
      expect(Number.isFinite(bar.share)).toBe(true);
      expect(bar.zeroReason).toBeTruthy();
    }
    expect(chart.bars.find((b) => b.lever === "batch")?.zeroReason).toBe(
      "No requests can wait, so batch pricing doesn't apply.",
    );
  });

  it("uses a neutral reason for a $0 lever when workloads give different reasons", () => {
    const a = lineWith(
      { downgrade: 10, routing: 0, caching: 0, batch: 0, committed: 0 },
      { routing: "x" },
    );
    const b = {
      ...lineWith(
        { downgrade: 10, routing: 0, caching: 0, batch: 0, committed: 0 },
        { routing: "y" },
      ),
      lineId: "l2",
    };
    const routing = buildLeverChart(report([a, b])).bars.find((bar) => bar.lever === "routing");
    expect(routing?.zeroReason).toBe(
      "Didn't apply to any workload; see each workload below for why.",
    );
  });
});

describe("formatShare", () => {
  it("never shows a real saving as 0%", () => {
    expect(formatShare(10.5 / 2359.5)).toBe("<1%");
    expect(formatShare(0)).toBe("0%");
    expect(formatShare(0.6)).toBe("60%");
  });
});

describe("pickCta", () => {
  const savings = { downgrade: 2000, routing: 0, caching: 0, batch: 0, committed: 300 };

  it("frames Meterline around the gateway and the full savings, prominently, when savings are high", () => {
    const cta = pickCta(
      report([lineWith(savings)], { alreadyEfficient: false, highSavings: true }),
    );
    expect(cta).toMatchObject({ kind: "talk", prominent: true });
    expect(cta).toMatchObject({
      heading: "Capture these savings without the migration work",
      button: "Book a call with Meterline",
    });
    expect(cta.body).toBe(
      "Meterline's gateway routes each request to the cheapest model that meets your quality bar — so you get the $2,000.00/month above without rewriting your integration — plus about $300.00/month more from committed pricing (assumed 20% off list).",
    );
  });

  it("offers price-drop alerts, not savings, when the setup is already efficient", () => {
    const cta = pickCta(
      report([lineWith({ ...savings, downgrade: 10, committed: 2 })], {
        alreadyEfficient: true,
        highSavings: false,
      }),
    );
    expect(cta).toMatchObject({
      kind: "price_alerts",
      heading: "Tell me when prices drop for my stack",
      prominent: false,
    });
  });

  it("offers to save the report otherwise", () => {
    const cta = pickCta(report([lineWith({ ...savings, downgrade: 400 })]));
    expect(cta).toMatchObject({ kind: "save", heading: "Save this report", prominent: false });
  });
});
