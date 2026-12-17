import type {
  EngineAssumptions,
  EngineContext,
  LeverName,
  LeverResult,
  LineReport,
  ModelOption,
  ModelPrice,
  ModelRef,
  Provider,
  QualityRequirement,
  QualityTier,
  Report,
  TaskType,
  WorkloadLine,
} from "./types";

/*
 * The cost engine: pure, deterministic, no I/O. All money is USD per month, unrounded.
 *
 * How savings avoid double counting: a line is described by a configuration (which models serve
 * which requests, and whether caching / batch / the committed discount are on). Levers are applied
 * one at a time in a fixed order, each changing the configuration, and each lever's savings is the
 * cost of the configuration before it minus the cost after it. The savings therefore telescope:
 * they always add up exactly to currentMonthly − optimisedMonthly.
 */

const TOKENS_PER_UNIT = 1_000_000; // Prices are per 1M tokens.
const DAYS_PER_MONTH = 30;
const HOURS_PER_MONTH = DAYS_PER_MONTH * 24; // 720
const MINUTES_PER_MONTH = HOURS_PER_MONTH * 60; // 43,200

export const LEVER_ORDER: readonly LeverName[] = [
  "downgrade",
  "routing",
  "caching",
  "batch",
  "committed",
];

const TASK_LABELS: Record<TaskType, string> = {
  chat: "chat",
  classification_extraction: "classification/extraction",
  summarisation: "summarisation",
  code_generation: "code generation",
  rag_qa: "RAG Q&A",
  agentic: "agentic",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "frontier",
  good_enough: "good-enough",
  cheapest: "cheapest-that-works",
};

const PROVIDER_LABELS: Record<Provider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq",
};

// ---------------------------------------------------------------------------------------------
// Rates
// ---------------------------------------------------------------------------------------------

/** The per-1M-token rates that actually apply to one line on one model. */
type Rates = {
  input: number;
  output: number;
  /** null = no separate write price: the write is billed as normal input. */
  cacheWrite: number | null;
  /** null = this model can't cache at these settings. */
  cacheRead: number | null;
  /** USD per 1M cached tokens per hour, if the provider charges storage. */
  storagePerHour: number | null;
};

const blend = (share: number, peak: number, offPeak: number) =>
  share * peak + (1 - share) * offPeak;

/**
 * Rates for a line on a model: long-context rates if the prompt is over the model's threshold,
 * otherwise standard rates, blended with off-peak rates where the model has them.
 */
export function ratesFor(model: ModelPrice, avgInputTokens: number, a: EngineAssumptions): Rates {
  const storagePerHour = model.cacheStoragePerMTokHour ?? null;
  const lc = model.longContext;
  if (lc && avgInputTokens > lc.aboveInputTokens) {
    return {
      input: lc.inputPerMTok,
      output: lc.outputPerMTok,
      // No long-context write price is stored. Providers price writes as a fixed multiple of input
      // (OpenAI 30m and Anthropic 5m writes are both 1.25× input), so scale the write price by the
      // same factor as input.
      cacheWrite:
        model.cacheWritePerMTok === null
          ? null
          : model.cacheWritePerMTok * (lc.inputPerMTok / model.inputPerMTok),
      cacheRead: lc.cacheReadPerMTok,
      storagePerHour,
    };
  }
  const op = model.offPeak;
  if (op) {
    const p = a.deepseekPeakShare;
    const input = blend(p, model.inputPerMTok, op.inputPerMTok);
    return {
      input,
      output: blend(p, model.outputPerMTok, op.outputPerMTok),
      cacheWrite:
        model.cacheWritePerMTok === null
          ? null
          : model.cacheWritePerMTok * (input / model.inputPerMTok),
      cacheRead:
        model.cacheReadPerMTok === null || op.cacheReadPerMTok === null
          ? null
          : blend(p, model.cacheReadPerMTok, op.cacheReadPerMTok),
      storagePerHour,
    };
  }
  return {
    input: model.inputPerMTok,
    output: model.outputPerMTok,
    cacheWrite: model.cacheWritePerMTok,
    cacheRead: model.cacheReadPerMTok,
    storagePerHour,
  };
}

/** Monthly cost of a line on a model with no levers applied: requests × per-request token cost. */
export function baseMonthlyCost(
  line: WorkloadLine,
  model: ModelPrice,
  a: EngineAssumptions,
): number {
  const r = ratesFor(model, line.avgInputTokens, a);
  return (
    (line.requestsPerMonth * (line.avgInputTokens * r.input + line.avgOutputTokens * r.output)) /
    TOKENS_PER_UNIT
  );
}

// ---------------------------------------------------------------------------------------------
// Configuration and its cost
// ---------------------------------------------------------------------------------------------

/** Part of a line's traffic served by one model, with the levers switched on for it. */
type Segment = {
  model: ModelPrice;
  requests: number;
  cached: boolean;
  batched: boolean;
};

type LineConfig = {
  segments: Segment[];
  committed: boolean;
};

/** Cost of `requests` requests with the repeated prefix cached, excluding storage. */
function cachedVariableCost(
  line: WorkloadLine,
  model: ModelPrice,
  r: Rates,
  requests: number,
  a: EngineAssumptions,
): number {
  const prefix = line.avgInputTokens * line.repeatedPrefixShare;
  const rest = line.avgInputTokens - prefix;
  const readRate = r.cacheRead ?? r.input;
  // One write per TTL window, assuming steady traffic; every other request reads the cache.
  const windows = MINUTES_PER_MONTH / a.cacheTtlMinutes[model.provider];
  const writes = Math.min(requests, windows);
  const reads = requests - writes;
  const writeRate = r.cacheWrite ?? r.input;
  return (
    (writes * prefix * writeRate +
      reads * prefix * readRate +
      requests * (rest * r.input + line.avgOutputTokens * r.output)) /
    TOKENS_PER_UNIT
  );
}

function storageCost(line: WorkloadLine, r: Rates): number {
  if (r.storagePerHour === null) return 0;
  const prefix = line.avgInputTokens * line.repeatedPrefixShare;
  return (prefix * r.storagePerHour * HOURS_PER_MONTH) / TOKENS_PER_UNIT;
}

function segmentCost(line: WorkloadLine, seg: Segment, a: EngineAssumptions): number {
  const { model, requests } = seg;
  const r = ratesFor(model, line.avgInputTokens, a);
  const uncachedPerRequest =
    (line.avgInputTokens * r.input + line.avgOutputTokens * r.output) / TOKENS_PER_UNIT;
  const discount = seg.batched ? (model.batchDiscount ?? 0) : 0;
  const batchedRequests = seg.batched ? requests * line.deferrableShare : 0;

  if (!seg.cached) {
    return requests * uncachedPerRequest - batchedRequests * uncachedPerRequest * discount;
  }
  const stacks = model.batchStacksWithCache ?? a.batchStacksWithCacheDefault;
  if (stacks) {
    // Batched requests are a uniform slice of cached traffic, so the discount scales the whole cost.
    const variable = cachedVariableCost(line, model, r, requests, a);
    return variable * (1 - line.deferrableShare * discount) + storageCost(line, r);
  }
  // Doesn't stack (Groq): batched requests are billed at the batch rate on the UNCACHED price, and
  // only the remaining requests use the cache.
  const interactive = requests - batchedRequests;
  const cachedPart =
    interactive > 0 ? cachedVariableCost(line, model, r, interactive, a) + storageCost(line, r) : 0;
  return cachedPart + batchedRequests * uncachedPerRequest * (1 - discount);
}

function configCost(line: WorkloadLine, config: LineConfig, a: EngineAssumptions): number {
  const raw = config.segments.reduce((sum, seg) => sum + segmentCost(line, seg, a), 0);
  return config.committed ? raw * (1 - a.committedDiscount) : raw;
}

// ---------------------------------------------------------------------------------------------
// Levers
// ---------------------------------------------------------------------------------------------

const ref = (m: ModelPrice): ModelRef => ({
  id: m.id,
  provider: m.provider,
  displayName: m.displayName,
});

/** Adds `qualityTier` only when known, so the field is absent rather than undefined. */
const withTier = (qualityTier: QualityTier | undefined) => (qualityTier ? { qualityTier } : {});

/** Provider-specific notes shown on every option from that provider. */
const PROVIDER_NOTES: Partial<Record<Provider, string>> = {
  deepseek: "Hosted in China; check data-residency requirements.",
};

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  strong: 2,
  basic: 1,
  not_recommended: 0,
};

type Candidate = { model: ModelPrice; cost: number };

/** Costs closer than a billionth of a dollar (relative) are a tie: float noise, not a real difference. */
const sameCost = (x: number, y: number) =>
  Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));

/**
 * Orders candidate models for a line: lowest cost first; on a cost tie prefer the current
 * provider (no new API key or re-testing), then the higher quality tier, then catalog order.
 * Shared by the downgrade lever, the routing lever and the top-3 options, so they always agree.
 */
function byPreference(current: ModelPrice, taskType: TaskType, ctx: EngineContext) {
  const tierRank = (m: ModelPrice) => {
    const tier = ctx.tierInfo?.(m.id, taskType)?.tier;
    return tier ? TIER_RANK[tier] : -1;
  };
  const index = (m: ModelPrice) => ctx.catalog.indexOf(m);
  return (x: Candidate, y: Candidate): number => {
    if (!sameCost(x.cost, y.cost)) return x.cost - y.cost;
    const xSame = x.model.provider === current.provider;
    const ySame = y.model.provider === current.provider;
    if (xSame !== ySame) return xSame ? -1 : 1;
    const tierDiff = tierRank(y.model) - tierRank(x.model);
    if (tierDiff !== 0) return tierDiff;
    return index(x.model) - index(y.model);
  };
}

/** "Switches from Anthropic to Google: ..." sentence, or "" when the provider stays the same. */
function switchNote(from: ModelPrice, to: ModelPrice): string {
  if (from.provider === to.provider) return "";
  return ` Switches from ${PROVIDER_LABELS[from.provider]} to ${PROVIDER_LABELS[to.provider]}: needs a new API key and prompt re-testing.`;
}

/** One-line trade-off for a top-3 option, relative to the line's current model. */
function tradeOffFor(
  option: ModelPrice,
  current: ModelPrice,
  taskType: TaskType,
  ctx: EngineContext,
): string {
  const parts: string[] = [];
  const optionInfo = ctx.tierInfo?.(option.id, taskType);
  const currentInfo = ctx.tierInfo?.(current.id, taskType);
  const task = TASK_LABELS[taskType];
  let tierPhrase = "";
  if (optionInfo && currentInfo) {
    const diff = TIER_RANK[optionInfo.tier] - TIER_RANK[currentInfo.tier];
    const relation = diff === 0 ? "same tier" : diff < 0 ? "lower tier" : "higher tier";
    tierPhrase = `, ${relation} for ${task}`;
  }
  if (option.id === current.id) {
    parts.push("Your current model.");
  } else if (option.provider === current.provider) {
    parts.push(`Same provider${tierPhrase}.`);
  } else {
    const evidence = optionInfo?.evidence ? `; independent evidence: ${optionInfo.evidence}` : "";
    parts.push(`Different provider (${PROVIDER_LABELS[option.provider]})${tierPhrase}${evidence}.`);
  }
  const note = PROVIDER_NOTES[option.provider];
  if (note) parts.push(note);
  return parts.join(" ");
}

const pct = (share: number) => `${Math.round(share * 100)}%`;

const resolve = (ids: readonly string[], catalog: readonly ModelPrice[]): ModelPrice[] =>
  ids.flatMap((id) => catalog.filter((m) => m.id === id));

/** Why caching can't help this line on this model, or null if it can be tried. */
function cachingBlocker(
  line: WorkloadLine,
  model: ModelPrice,
  a: EngineAssumptions,
): string | null {
  const prefix = line.avgInputTokens * line.repeatedPrefixShare;
  if (prefix <= 0) return "There is no repeated prefix, so prompt caching saves nothing.";
  const min = a.minCacheablePrefixTokens[model.provider];
  if (prefix < min) {
    return `The repeated prefix (~${Math.round(prefix).toLocaleString("en-US")} tokens) is below ${PROVIDER_LABELS[model.provider]}'s ${min.toLocaleString("en-US")}-token caching minimum, so nothing is cached.`;
  }
  if (ratesFor(model, line.avgInputTokens, a).cacheRead === null) {
    return `${model.displayName} has no published cached-input price, so caching savings aren't counted.`;
  }
  return null;
}

type Step = { config: LineConfig; reason: string };

function applyDowngrade(
  line: WorkloadLine,
  config: LineConfig,
  current: ModelPrice,
  ctx: EngineContext,
  options: readonly { model: ModelPrice; cost: number }[],
): Step & { downgraded: boolean } {
  const best = options[0];
  const currentCost = baseMonthlyCost(line, current, ctx.assumptions);
  if (
    best &&
    best.model.id !== current.id &&
    best.cost < currentCost &&
    !sameCost(best.cost, currentCost)
  ) {
    return {
      downgraded: true,
      config: { ...config, segments: config.segments.map((s) => ({ ...s, model: best.model })) },
      reason: `Switched from ${current.displayName} to ${best.model.displayName}, the cheapest model that meets the ${QUALITY_LABELS[line.quality]} bar for ${TASK_LABELS[line.taskType]}.${switchNote(current, best.model)}`,
    };
  }
  return {
    downgraded: false,
    config,
    reason:
      options.length === 0
        ? `No alternative models are listed for ${TASK_LABELS[line.taskType]} at the ${QUALITY_LABELS[line.quality]} bar, so ${current.displayName} stays.`
        : `${current.displayName} is already the cheapest eligible model for ${TASK_LABELS[line.taskType]} at the ${QUALITY_LABELS[line.quality]} bar.`,
  };
}

function applyRouting(
  line: WorkloadLine,
  config: LineConfig,
  current: ModelPrice,
  downgraded: boolean,
  ctx: EngineContext,
): Step & { routedTo?: ModelRef & { share: number } } {
  if (downgraded) {
    return {
      config,
      reason:
        "Skipped: the whole line already moved to a cheaper model, so routing on top would double-count savings.",
    };
  }
  const share = ctx.assumptions.routingEasyShare[line.taskType];
  const currentCost = baseMonthlyCost(line, current, ctx.assumptions);
  // Easy requests only need the lowest quality bar, so candidates come from the "cheapest" list.
  const target = resolve(ctx.eligibleModels(line.taskType, "cheapest"), ctx.catalog)
    .filter((m) => m.provider === current.provider && m.id !== current.id)
    .map((m) => ({ model: m, cost: baseMonthlyCost(line, m, ctx.assumptions) }))
    .filter((o) => o.cost < currentCost && !sameCost(o.cost, currentCost))
    .sort(byPreference(current, line.taskType, ctx))[0];
  if (!target || share <= 0) {
    return {
      config,
      reason: `No cheaper ${PROVIDER_LABELS[current.provider]} model is eligible for easy ${TASK_LABELS[line.taskType]} requests, so nothing is routed.`,
    };
  }
  const routed = line.requestsPerMonth * share;
  return {
    config: {
      ...config,
      segments: [
        { model: current, requests: line.requestsPerMonth - routed, cached: false, batched: false },
        { model: target.model, requests: routed, cached: false, batched: false },
      ],
    },
    routedTo: { ...ref(target.model), share },
    reason: `Routed ${pct(share)} of easy ${TASK_LABELS[line.taskType]} requests to ${target.model.displayName}; the rest stays on ${current.displayName}.`,
  };
}

function applyCaching(line: WorkloadLine, config: LineConfig, a: EngineAssumptions): Step {
  let segments = config.segments;
  const applied: string[] = [];
  let firstBlocker: string | null = null;
  for (const [i, seg] of config.segments.entries()) {
    const blocker = cachingBlocker(line, seg.model, a);
    if (blocker) {
      firstBlocker ??= blocker;
      continue;
    }
    const tried = segments.map((s, j) => (j === i ? { ...s, cached: true } : s));
    // Only keep caching if it actually lowers cost (sparse traffic can make write surcharges cost more).
    if (
      configCost(line, { ...config, segments: tried }, a) <
      configCost(line, { ...config, segments }, a)
    ) {
      segments = tried;
      applied.push(seg.model.displayName);
    } else {
      firstBlocker ??= `Caching on ${seg.model.displayName} would cost more than it saves at this volume, so it isn't applied.`;
    }
  }
  if (applied.length === 0) {
    return { config, reason: firstBlocker ?? "Prompt caching doesn't apply." };
  }
  const prefix = Math.round(line.avgInputTokens * line.repeatedPrefixShare);
  return {
    config: { ...config, segments },
    reason: `Cached the ~${prefix.toLocaleString("en-US")}-token repeated prefix on ${applied.join(" and ")}.`,
  };
}

function applyBatch(line: WorkloadLine, config: LineConfig, a: EngineAssumptions): Step {
  if (line.deferrableShare <= 0) {
    return { config, reason: "No requests can wait, so batch pricing doesn't apply." };
  }
  let segments = config.segments;
  const applied: ModelPrice[] = [];
  let firstBlocker: string | null = null;
  for (const [i, seg] of config.segments.entries()) {
    if (seg.model.batchDiscount === null) {
      firstBlocker ??= `${seg.model.displayName} has no batch discount listed, so batch savings aren't counted.`;
      continue;
    }
    const tried = segments.map((s, j) => (j === i ? { ...s, batched: true } : s));
    // Where batch doesn't stack with caching, batching can cost more than staying cached.
    if (
      configCost(line, { ...config, segments: tried }, a) <
      configCost(line, { ...config, segments }, a)
    ) {
      segments = tried;
      applied.push(seg.model);
    } else {
      firstBlocker ??= `Batching on ${seg.model.displayName} would lose the caching discount and cost more, so it isn't applied.`;
    }
  }
  if (applied.length === 0) {
    return { config, reason: firstBlocker ?? "Batch pricing doesn't apply." };
  }
  const lead = applied[0];
  const discount = lead.batchDiscount ?? 0;
  const noStack = applied.some(
    (m) =>
      m.batchStacksWithCache === false && config.segments.some((s) => s.model === m && s.cached),
  );
  return {
    config: { ...config, segments },
    reason: `Moved the ${pct(line.deferrableShare)} of requests that can wait to the batch API at ${pct(discount)} off${noStack ? " (batched requests lose the caching discount on this provider)" : ""}.`,
  };
}

function applyCommitted(config: LineConfig, a: EngineAssumptions): Step {
  return {
    config: { ...config, committed: true },
    reason: `Applied Meterline's flat ${pct(a.committedDiscount)} committed-capacity discount to the remaining cost.`,
  };
}

// ---------------------------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------------------------

function calculateLine(line: WorkloadLine, ctx: EngineContext): LineReport {
  const a = ctx.assumptions;
  const current = ctx.catalog.find((m) => m.id === line.modelId && m.provider === line.provider);
  if (!current) {
    // Lines are validated with workloadLineSchemaFor(catalog) before they reach the engine.
    throw new Error(`Unknown model "${line.modelId}" for provider "${line.provider}"`);
  }

  const options = resolve(ctx.eligibleModels(line.taskType, line.quality), ctx.catalog)
    .map((model) => ({ model, cost: baseMonthlyCost(line, model, a) }))
    .sort(byPreference(current, line.taskType, ctx));

  const levers: LeverResult[] = [];
  let config: LineConfig = {
    segments: [{ model: current, requests: line.requestsPerMonth, cached: false, batched: false }],
    committed: false,
  };
  const currentMonthly = configCost(line, config, a);
  const record = (lever: LeverName, step: Step) => {
    const costBefore = configCost(line, config, a);
    const costAfter = configCost(line, step.config, a);
    levers.push({
      lever,
      costBefore,
      costAfter,
      savings: costBefore - costAfter,
      reason: step.reason,
    });
    config = step.config;
  };

  const downgrade = applyDowngrade(line, config, current, ctx, options);
  record("downgrade", downgrade);
  const routing = applyRouting(line, config, current, downgrade.downgraded, ctx);
  record("routing", routing);
  record("caching", applyCaching(line, config, a));
  record("batch", applyBatch(line, config, a));
  record("committed", applyCommitted(config, a));

  const optimisedMonthly = configCost(line, config, a);
  const biggest = levers
    .filter((l) => l.lever !== "committed" && l.savings > 0)
    .sort((x, y) => y.savings - x.savings)[0];
  const committedLever = levers[levers.length - 1];
  const recommended = downgrade.downgraded ? (config.segments[0]?.model ?? current) : current;

  return {
    lineId: line.id,
    currentModel: ref(current),
    currentMonthly,
    recommendedModel: ref(recommended),
    providerSwitch: recommended.provider !== current.provider,
    ...(routing.routedTo ? { routedTo: routing.routedTo } : {}),
    levers,
    optimisedMonthly,
    options: options.slice(0, 3).map(({ model, cost }): ModelOption => ({
      ...ref(model),
      tierLevel: model.tierLevel,
      ...withTier(ctx.tierInfo?.(model.id, line.taskType)?.tier),
      monthlyCost: cost,
      providerSwitch: model.provider !== current.provider,
      tradeOff: tradeOffFor(model, current, line.taskType, ctx),
    })),
    headline: (biggest ?? committedLever)?.reason ?? "No changes recommended.",
  };
}

/** Prices a workload and applies the five levers to every line, in order. */
export function calculateReport(lines: readonly WorkloadLine[], ctx: EngineContext): Report {
  const lineReports = lines.map((line) => calculateLine(line, ctx));
  const sumLever = (lever: LeverName) =>
    lineReports.reduce(
      (sum, l) =>
        sum + l.levers.filter((r) => r.lever === lever).reduce((s, r) => s + r.savings, 0),
      0,
    );
  const savingsByLever: Record<LeverName, number> = {
    downgrade: sumLever("downgrade"),
    routing: sumLever("routing"),
    caching: sumLever("caching"),
    batch: sumLever("batch"),
    committed: sumLever("committed"),
  };
  const currentMonthly = lineReports.reduce((s, l) => s + l.currentMonthly, 0);
  const optimisedMonthly = lineReports.reduce((s, l) => s + l.optimisedMonthly, 0);
  const monthlySavings = currentMonthly - optimisedMonthly;
  const committedMonthlySavings = savingsByLever.committed;
  const selfServeMonthlySavings =
    savingsByLever.downgrade +
    savingsByLever.routing +
    savingsByLever.caching +
    savingsByLever.batch;
  return {
    lines: lineReports,
    totals: {
      currentMonthly,
      optimisedMonthly,
      selfServeMonthlySavings,
      committedMonthlySavings,
      monthlySavings,
      annualSavings: monthlySavings * 12,
      savingsByLever,
    },
    // Flags use self-serve savings only. The brief says not to invent savings: the 20% committed
    // discount is Meterline's offer, not an optimisation the user can make alone, so the UI shows it
    // separately ("+ $X more with Meterline"). Counting it here would mark almost every workload
    // over $250/month as worth optimising even when the user's setup is already efficient.
    flags: {
      alreadyEfficient: selfServeMonthlySavings < ctx.assumptions.minMeaningfulSavingsUsd,
      highSavings: selfServeMonthlySavings > ctx.assumptions.highSavingsUsd,
    },
    assumptions: ctx.assumptions,
  };
}
