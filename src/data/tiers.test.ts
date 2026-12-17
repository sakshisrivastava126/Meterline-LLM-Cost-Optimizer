import { describe, expect, it } from "vitest";
import { qualitySchema, taskTypeSchema } from "@/engine/schema";
import { MODELS } from "./pricing";
import { eligibleModels, getTier, isIndependentSource, TIERS } from "./tiers";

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

  it("backs every strong/frontier placement with a source not on the model maker's own site", () => {
    // Hosts (and Hugging Face orgs) of each model maker. gpt-oss models are served by Groq but made
    // by OpenAI, so their OpenAI and huggingface.co/openai pages count as provider evidence.
    const makerSites: Record<string, readonly string[]> = {
      openai: ["openai.com", "huggingface.co/openai"],
      anthropic: ["anthropic.com", "claude.com"],
      google: ["google", "google.com"],
      mistral: ["mistral.ai", "huggingface.co/mistralai"],
      deepseek: ["deepseek.com", "huggingface.co/deepseek-ai"],
    };
    const isMakerUrl = (url: string, maker: string) => {
      const { hostname, pathname } = new URL(url);
      return (makerSites[maker] ?? []).some((site) =>
        site.includes("/")
          ? `${hostname}${pathname}`.startsWith(`${site}/`)
          : hostname === site || hostname.endsWith(`.${site}`),
      );
    };
    for (const { id, task, placement } of placements()) {
      if (placement.tier !== "strong" && placement.tier !== "frontier") continue;
      const model = MODELS.find((m) => m.id === id);
      const maker = id.startsWith("openai/") ? "openai" : (model?.provider ?? "");
      const independent = placement.sources.filter((s) => !isMakerUrl(s.url, maker));
      expect(independent.length, `${id} / ${task}`).toBeGreaterThan(0);
      // Stricter: it is a leaderboard or benchmark site, not another provider's own page either.
      expect(
        independent.some((s) => isIndependentSource(s.url)),
        `${id} / ${task}`,
      ).toBe(true);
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
