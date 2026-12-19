/**
 * Version of the cost engine's math, stored with every saved report so an old snapshot can be told
 * apart from one made after the levers or their formulas change. Bump it when calculateReport's
 * output would change for the same inputs and prices (a price update alone is covered by
 * CHECKED_ON, which is stored too).
 */
export const ENGINE_VERSION = "engine-v1";
