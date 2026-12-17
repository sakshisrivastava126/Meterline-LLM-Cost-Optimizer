import { MODELS } from "@/data/pricing";
import { DEFAULT_ASSUMPTIONS } from "./assumptions";
import type { EngineContext } from "./types";

/**
 * Production wiring: real prices and default assumptions.
 *
 * TODO(MODEL_TIERS): eligibleModels returns no alternatives until MODEL_TIERS.md and its data file
 * exist. The engine always keeps the line's current model as the "stay" option, so an empty list
 * means exactly "only the current model is eligible": no downgrade and no routing is recommended,
 * and only caching, batch and the committed discount can save money.
 */
export const defaultContext: EngineContext = {
  catalog: MODELS,
  eligibleModels: () => [],
  assumptions: DEFAULT_ASSUMPTIONS,
};
