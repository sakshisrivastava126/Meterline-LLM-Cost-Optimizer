import { describe, expect, it } from "vitest";
import { qualitySchema, taskTypeSchema } from "@/engine/schema";
import { MODELS } from "./pricing";
import { eligibleModels, getTier, TIERS } from "./tiers";

const TASKS = taskTypeSchema.options;
const isIsoDate = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

const placements = () =>
  Object.entries(TIERS).flatMap(([id, byTask]) =>
    TASKS.map((task) => ({ id, task, placement: byTask[task] })),
  );

describe("TIERS", () => {
  it("places every priced model for all six task types, and nothing else", () => {
    const priced = MODELS.map((m) => m.id).sort();
    expect(Object.keys(TIERS).sort()).toEqual(priced);
    for (const id of priced) {
      for (const task of TASKS) expect(getTier(id, task).tier).toBeTruthy();
    }
  });

  it("backs every placement with an https source and a valid date, or an explicit judgment", () => {
    for (const { id, task, placement } of placements()) {
      const sourced =
        placement.sources.length > 0 &&
        placement.sources.every(
          (s) => s.url.startsWith("https://") && isIsoDate(s.checkedOn) && s.detail.length > 0,
        );
      const judged = placement.judgment && placement.reason.trim().length > 0;
      expect(sourced || judged, `${id} / ${task}`).toBe(true);
      expect(placement.reason.trim().length, `${id} / ${task} reason`).toBeGreaterThan(0);
    }
  });

  it("has at least one frontier model for every task type", () => {
    for (const task of TASKS) expect(eligibleModels(task, "frontier").length).toBeGreaterThan(0);
  });

  it("never places a provider's small model at frontier", () => {
    for (const m of MODELS.filter((model) => model.tierLevel === "small")) {
      for (const task of TASKS)
        expect(getTier(m.id, task).tier, `${m.id} / ${task}`).not.toBe("frontier");
    }
  });

  it("nests eligibility: frontier ⊆ good_enough ⊆ cheapest", () => {
    for (const task of TASKS) {
      const frontier = eligibleModels(task, "frontier");
      const goodEnough = eligibleModels(task, "good_enough");
      const cheapest = eligibleModels(task, "cheapest");
      for (const id of frontier) expect(goodEnough).toContain(id);
      for (const id of goodEnough) expect(cheapest).toContain(id);
    }
  });

  it("never makes a not_recommended model eligible", () => {
    for (const { id, task, placement } of placements()) {
      if (placement.tier !== "not_recommended") continue;
      for (const quality of qualitySchema.options) {
        expect(eligibleModels(task, quality), `${id} / ${task} / ${quality}`).not.toContain(id);
      }
    }
  });

  it("throws for a model with no placements", () => {
    expect(() => getTier("nope", "chat")).toThrow(/No quality tiers/);
  });
});
