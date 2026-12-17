import { MODELS } from "@/data/pricing";
import { eligibleModels, tierInfo } from "@/data/tiers";
import { DEFAULT_ASSUMPTIONS } from "./assumptions";
import type { EngineContext } from "./types";

/**
 * Production wiring: real prices, the sourced quality tiers from MODEL_TIERS.md, and the default
 * assumptions. Tests build their own context with fixture data instead.
 */
export const defaultContext: EngineContext = {
  catalog: MODELS,
  eligibleModels,
  tierInfo,
  assumptions: DEFAULT_ASSUMPTIONS,
};
