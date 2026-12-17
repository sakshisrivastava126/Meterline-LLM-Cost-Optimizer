import type { QualityRequirement, QualityTier, TaskType, TierInfo } from "@/engine/types";

export type { QualityTier } from "@/engine/types";

/*
 * Quality tiers per model per task type. MODEL_TIERS.md mirrors this file.
 *
 * Every placement cites what was actually read on the page, with the exact score or rank, on
 * TIERS_CHECKED_ON. Nothing comes from memory. Where no task-specific public evidence was found,
 * the placement is marked `judgment: true` with the reason.
 *
 * Evidence rule: "strong" or "frontier" needs at least one INDEPENDENT source, i.e. a
 * leaderboard or benchmark site, not a provider's own model card, launch post or docs. A model
 * with only provider evidence is capped at "basic". Independent, task-specific sources are listed
 * first in each placement; provider pages follow as context.
 *
 * Thresholds (independent boards, all checked 2026-12-17; LMArena rankings dated 2026-12-15):
 * - LMArena Text Arena, 430 models; category ranks used per task: overall (chat), Instruction
 *   Following (classification/extraction), Longer Query (summarisation, RAG), Coding (code).
 *   Frontier = top 10; strong = top 100.
 * - LMArena WebDev (code, 172 models) and Agent Arena (agentic, 79 models): frontier = top 5;
 *   strong = top quarter (WebDev ≤ 43, Agent ≤ 19).
 * - Artificial Analysis Terminal-Bench 4.1 (run independently): strong ≥ 50%. The measured scores
 *   split cleanly: 53–66% for the strong group, 33% and below for the rest.
 * - Other Artificial Analysis evals (AA-LCR, IFBench, τ²-Bench, LiveCodeBench) are used for
 *   models that aren't on the arenas; on their own they don't lift a model above "basic".
 * Conservative by design: where evidence conflicts, the lower reading wins, and a provider's small
 * model is never frontier.
 */

export const TIERS_CHECKED_ON = "2026-12-17";

export type TierSource = { label: string; url: string; checkedOn: string; detail: string };

export type TierPlacement = {
  tier: QualityTier;
  sources: TierSource[];
  /** true = no task-specific public evidence; placed by stated reasoning. */
  judgment: boolean;
  reason: string;
};

/**
 * URL prefixes of model makers' own sites. A source on one of these is provider evidence; anything
 * else (leaderboards, benchmark sites) is independent.
 */
const FIRST_PARTY = [
  "openai.com",
  "anthropic.com",
  "claude.com",
  "deepmind.google",
  "blog.google",
  "aistudio.google.com",
  "ai.google.dev",
  "mistral.ai",
  "deepseek.com",
  "huggingface.co/openai",
  "huggingface.co/mistralai",
  "huggingface.co/deepseek-ai",
] as const;

/** true if the URL is not on any model maker's own site (a leaderboard or benchmark site). */
export function isIndependentSource(url: string): boolean {
  const { hostname, pathname } = new URL(url);
  const where = hostname + pathname;
  return !FIRST_PARTY.some((p) =>
    p.includes("/")
      ? where === p || where.startsWith(`${p}/`)
      : hostname === p || hostname.endsWith(`.${p}`),
  );
}

const src = (label: string, url: string, detail: string): TierSource => ({
  label,
  url,
  checkedOn: TIERS_CHECKED_ON,
  detail,
});

const evidence = (tier: QualityTier, reason: string, ...sources: TierSource[]): TierPlacement => ({
  tier,
  sources,
  judgment: false,
  reason,
});

const judged = (tier: QualityTier, reason: string, ...sources: TierSource[]): TierPlacement => ({
  tier,
  sources,
  judgment: true,
  reason,
});

// --- Independent sources ------------------------------------------------------------------------

const text = (slug: string, detail: string) =>
  src("LMArena Text Arena", `https://arena.ai/leaderboard/chat/text/models/${slug}`, detail);
const webdev = (slug: string, detail: string) =>
  src("LMArena WebDev", `https://arena.ai/leaderboard/code/webdev/models/${slug}`, detail);
const agent = (slug: string, detail: string) =>
  src("LMArena Agent Arena", `https://arena.ai/leaderboard/agent/models/${slug}`, detail);
const toolUse = (slug: string, detail: string) =>
  src(
    "LMArena Tool Use Index",
    `https://arena.ai/leaderboard/agent/tool-efficiency/models/${slug}`,
    detail,
  );
const aa = (slug: string, detail: string) =>
  src("Artificial Analysis", `https://artificialanalysis.ai/models/${slug}`, detail);

// Text Arena page slugs (ranked variant in brackets on each page).
const T = {
  astra: "gpt-6.3-astra-max-uaqj",
  sol: "gpt-6.2-sol-max-i7fj",
  luna: "gpt-6-luna-max-u6w1",
  fable: "claude-fable-5.2-max-n8f7",
  sonnet: "claude-sonnet-5.5-xhigh-2uqu",
  haiku: "claude-haiku-5.5-high-ffz5",
  carbon: "gemini-4-carbon-high-pzpi",
  hydrogen: "gemini-4-hydrogen-xhigh-wwg2",
  flashLite: "gemini-3.5-flash-lite-4n6d",
  large4: "mistral-large-4-rfrl",
  dsPro: "deepseek-v4-pro-high-20260813-ml34",
} as const;

// --- Provider sources (context only; never enough on their own for strong/frontier) -------------

const ASTRA_POST = "https://openai.com/index/introducing-gpt-6-3-astra/";
const ASTRA_DOCS = "https://developers.openai.com/api/docs/models/gpt-6.3-astra";
const SOL_DOCS = "https://developers.openai.com/api/docs/models/gpt-6.2-sol";
const LUNA_DOCS = "https://developers.openai.com/api/docs/models/gpt-6-luna";
const FABLE_DOCS = "https://platform.claude.com/docs/en/models/fable-5-2/overview";
const SONNET_POST = "https://www.anthropic.com/claude-sonnet-5-5";
const HAIKU_POST = "https://www.anthropic.com/claude-haiku-5-5";
const HAIKU_DOCS = "https://platform.claude.com/docs/en/models/haiku-5-5/overview";
const CARBON_CARD = "https://deepmind.google/models/model-cards/gemini-4-carbon/";
const FLASH_LITE_DOCS = "https://aistudio.google.com/docs/models/gemini-3.5-flash-lite";
const SMALL4_POST = "https://mistral.ai/news/mistral-small-4/";
const MINISTRAL_DOCS = "https://docs.mistral.ai/models/ministral-3-3b-25-12";
const DS_PRO_CARD = "https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813";
const DS_FLASH_CARD = "https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214";
const GPT_OSS_POST = "https://openai.com/index/introducing-gpt-oss/";
const GPT_OSS_120_CARD = "https://huggingface.co/openai/gpt-oss-120b";

const NO_3B_BENCHMARK = src(
  "Ministral 3 3B docs",
  MINISTRAL_DOCS,
  "3B edge model; no benchmark published for the 3B size, and not on LMArena or Artificial Analysis",
);
const GPT_OSS_20B = src(
  "gpt-oss launch post",
  GPT_OSS_POST,
  "gpt-oss-20b: 21B total / 3.6B active, 128k context; compared only to o3-mini, in charts without numbers in text",
);

// --- Placements -------------------------------------------------------------------------------

export const TIERS: Record<string, Record<TaskType, TierPlacement>> = {
  // ---------------------------------------------------------------------------- OpenAI
  "gpt-6.3-astra": {
    chat: evidence(
      "frontier",
      "Ranked #1 of 430 on the Text Arena.",
      text(T.astra, "Overall #1 of 430, 1,549"),
    ),
    classification_extraction: evidence(
      "frontier",
      "Instruction Following #3 of 429, with native structured outputs.",
      text(T.astra, "Instruction Following #3 of 429, 1,523"),
      src(
        "OpenAI model docs",
        ASTRA_DOCS,
        "Supported features: structured_outputs, function_calling",
      ),
    ),
    summarisation: evidence(
      "frontier",
      "Longer Query #3 of 408.",
      text(T.astra, "Longer Query #3 of 408, 1,531"),
    ),
    code_generation: evidence(
      "frontier",
      "#1 on both WebDev and the Text Arena Coding category.",
      webdev("gpt-6.3-astra-max-4tlc", "#1 of 172, 1,949"),
      text(T.astra, "Coding #1 of 424, 1,581"),
      src("GPT-6.3 Astra launch post", ASTRA_POST, "Terminal-Bench 4.1: 67.3% (provider-run)"),
    ),
    rag_qa: evidence(
      "frontier",
      "Longer Query #3 of 408; file_search supported.",
      text(T.astra, "Longer Query #3 of 408, 1,531"),
      src("OpenAI model docs", ASTRA_DOCS, "Context 1,050,000; tools include file_search"),
    ),
    agentic: evidence(
      "frontier",
      "Agent Arena #3 of 79.",
      agent("gpt-6.3-astra-max-uaqj", "#3 of 79, 1,340"),
      aa("gpt-6-3-astra", "Terminal-Bench 4.1: 63.6% (Persistent)"),
    ),
  },
  "gpt-6.2-sol": {
    chat: evidence("strong", "Text Arena #58 of 430.", text(T.sol, "Overall #58 of 430, 1,466")),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #60 of 429, with native structured outputs.",
      text(T.sol, "Instruction Following #60 of 429, 1,459"),
      src("OpenAI model docs", SOL_DOCS, "Supported: structured_outputs, function_calling"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #68 of 408.",
      text(T.sol, "Longer Query #68 of 408, 1,472"),
    ),
    code_generation: evidence(
      "strong",
      "WebDev #9 of 172, just outside the frontier cut-off (top 5).",
      webdev("gpt-6.2-sol-max-wxno", "#9 of 172, 1,755"),
      aa("gpt-6-2-sol", "Terminal-Bench 4.1: 60.1% (Max)"),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #68 of 408; file_search supported.",
      text(T.sol, "Longer Query #68 of 408, 1,472"),
    ),
    agentic: evidence(
      "strong",
      "Terminal-Bench 4.1 60.1% (independently run); Agent Arena #22 of 79 is just outside the top quarter.",
      aa("gpt-6-2-sol", "Terminal-Bench 4.1: 60.1% (Max)"),
      agent("gpt-6.2-sol-max-i7fj", "#22 of 79, 1,177"),
    ),
  },
  "gpt-6-luna": {
    chat: evidence(
      "basic",
      "Text Arena #106 of 430, outside the top 100.",
      text(T.luna, "Overall #106 of 430, 1,441"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #99 of 429; OpenAI positions it for focused, high-volume tasks.",
      text(T.luna, "Instruction Following #99 of 429, 1,434"),
      src(
        "OpenAI model docs",
        LUNA_DOCS,
        '"Our most efficient model for focused, high-volume tasks." structured_outputs supported',
      ),
    ),
    summarisation: evidence(
      "basic",
      "Longer Query #105 of 408; AA-LCR 83.3% disagrees, so held at basic (lower reading wins).",
      text(T.luna, "Longer Query #105 of 408, 1,448"),
      aa("gpt-6-luna", "AA-LCR v1.1: 83.3% (Max)"),
    ),
    code_generation: evidence(
      "basic",
      "WebDev #59 of 172; Terminal-Bench 4.1 12.6%.",
      webdev("gpt-6-luna-max-frhk", "#59 of 172, 1,580"),
      aa("gpt-6-luna", "Terminal-Bench 4.1: 12.6% (Max)"),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #105 of 408.",
      text(T.luna, "Longer Query #105 of 408, 1,448"),
    ),
    agentic: evidence(
      "basic",
      "Agent Arena #42 of 79; Terminal-Bench 4.1 12.6%.",
      agent("gpt-6-luna-max-yjhb", "#42 of 79, 1,096"),
      aa("gpt-6-luna", "Terminal-Bench 4.1: 12.6% (Max)"),
    ),
  },

  // ---------------------------------------------------------------------------- Anthropic
  "claude-fable-5-2": {
    chat: evidence("frontier", "Text Arena #6 of 430.", text(T.fable, "Overall #6 of 430, 1,507")),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #9 of 429, but forced tool use returns an error: a documented limit for tool-based extraction.",
      text(T.fable, "Instruction Following #9 of 429, 1,501"),
      src(
        "Claude Fable 5.2 docs",
        FABLE_DOCS,
        '"Forced tool use (tool_choice types any and tool) returns a 400 error."',
      ),
    ),
    summarisation: evidence(
      "frontier",
      "Longer Query #8 of 408; AA-LCR 83.3%.",
      text(T.fable, "Longer Query #8 of 408, 1,517"),
      aa("claude-fable-5-2", "AA-LCR v1.1: 83.3% (Max)"),
    ),
    code_generation: evidence(
      "frontier",
      "WebDev #3 of 172.",
      webdev("claude-fable-5.2-xhigh-dum1", "#3 of 172, 1,817 (xHigh)"),
      aa("claude-fable-5-2", "Terminal-Bench 4.1: 61.6% (Max)"),
    ),
    rag_qa: evidence(
      "frontier",
      "Longer Query #8 of 408; AA-LCR 83.3%.",
      text(T.fable, "Longer Query #8 of 408, 1,517"),
      aa("claude-fable-5-2", "AA-LCR v1.1: 83.3% (Max)"),
    ),
    agentic: evidence(
      "frontier",
      "Agent Arena #1 of 79.",
      agent("claude-fable-5.2-max-n8f7", "#1 of 79, 1,433"),
    ),
  },
  "claude-sonnet-5-5": {
    chat: evidence("strong", "Text Arena #51 of 430.", text(T.sonnet, "Overall #51 of 430, 1,473")),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #31 of 429.",
      text(T.sonnet, "Instruction Following #31 of 429, 1,477"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #35 of 408; AA-LCR 82.7%.",
      text(T.sonnet, "Longer Query #35 of 408, 1,488"),
      aa("claude-sonnet-5-5", "AA-LCR v1.1: 82.7% (Max)"),
    ),
    code_generation: evidence(
      "frontier",
      "WebDev #5 of 172; Terminal-Bench 4.1 65.2%.",
      webdev(T.sonnet, "#5 of 172, 1,771 (xHigh)"),
      aa("claude-sonnet-5-5", "Terminal-Bench 4.1: 65.2% (Max)"),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #35 of 408; AA-LCR 82.7%.",
      text(T.sonnet, "Longer Query #35 of 408, 1,488"),
      aa("claude-sonnet-5-5", "AA-LCR v1.1: 82.7% (Max)"),
    ),
    agentic: evidence(
      "strong",
      "Agent Arena #7 of 79 (Max), outside the top 5; Anthropic says Opus 5.5 is clearly stronger at complex, open-ended work.",
      agent("claude-sonnet-5.5-max-xauo", "#7 of 79, 1,277 (Max)"),
      src(
        "Claude Sonnet 5.5 launch post",
        SONNET_POST,
        '"Opus 5.5 remains clearly stronger at complex, open-ended work requiring sustained judgment."',
      ),
    ),
  },
  "claude-haiku-5-5": {
    chat: evidence("basic", "Text Arena #139 of 430.", text(T.haiku, "Overall #139 of 430, 1,422")),
    classification_extraction: evidence(
      "basic",
      "Anthropic documents classification as its intended use, but the only independent signal (Instruction Following #120 of 429) is outside the strong cut-off; provider-only evidence caps it at basic.",
      text(T.haiku, "Instruction Following #120 of 429, 1,422"),
      src(
        "Claude Haiku 5.5 docs",
        HAIKU_DOCS,
        '"For high-volume, latency-sensitive tasks such as classification, extraction, and routing"',
      ),
    ),
    summarisation: judged(
      "basic",
      "Longer Query #151 of 408 is below GPT-6 Luna's #105 (basic), so placed basic for consistency, even though AA-LCR (82.7%) and Anthropic's stated intended use point higher.",
      text(T.haiku, "Longer Query #151 of 408, 1,421"),
      aa("claude-haiku-5-5", "AA-LCR v1.1: 82.7% (Max)"),
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "Best suited to narrowly scoped tasks such as compaction, summarization, or subagent work",
      ),
    ),
    code_generation: evidence(
      "basic",
      "WebDev #51 of 172; Terminal-Bench 4.1 33.3%.",
      webdev(T.haiku, "#51 of 172, 1,595"),
      aa("claude-haiku-5-5", "Terminal-Bench 4.1: 33.3% (Max)"),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #151 of 408.",
      text(T.haiku, "Longer Query #151 of 408, 1,421"),
    ),
    agentic: evidence(
      "basic",
      "Agent Arena #44 of 79; Terminal-Bench 4.1 33.3%.",
      agent("claude-haiku-5.5-high-p4jh", "#44 of 79, 1,092"),
      aa("claude-haiku-5-5", "Terminal-Bench 4.1: 33.3% (Max)"),
    ),
  },

  // ---------------------------------------------------------------------------- Google
  "gemini-4-carbon": {
    chat: evidence("frontier", "Text Arena #2 of 430.", text(T.carbon, "Overall #2 of 430, 1,528")),
    classification_extraction: evidence(
      "frontier",
      "Instruction Following #1 of 429.",
      text(T.carbon, "Instruction Following #1 of 429, 1,535"),
    ),
    summarisation: evidence(
      "frontier",
      "Longer Query #1 of 408; best long-context score in its card.",
      text(T.carbon, "Longer Query #1 of 408, 1,550"),
      src(
        "Gemini 4 Carbon model card",
        CARBON_CARD,
        "GraphWalks 256k–1M BFS (F1): 96.2% (provider-run)",
      ),
    ),
    code_generation: evidence(
      "frontier",
      "Text Arena Coding #3 of 424; Terminal-Bench 4.1 66.2%.",
      text(T.carbon, "Coding #3 of 424, 1,557"),
      webdev(T.carbon, "#7 of 172, 1,758"),
      aa("gemini-4-carbon", "Terminal-Bench 4.1: 66.2% (High)"),
    ),
    rag_qa: evidence(
      "frontier",
      "Longer Query #1 of 408.",
      text(T.carbon, "Longer Query #1 of 408, 1,550"),
    ),
    agentic: evidence(
      "frontier",
      "Agent Arena #5 of 79; Terminal-Bench 4.1 66.2%.",
      agent(T.carbon, "#5 of 79, 1,310"),
      aa("gemini-4-carbon", "Terminal-Bench 4.1: 66.2% (High)"),
    ),
  },
  "gemini-4-hydrogen": {
    chat: evidence(
      "strong",
      "Text Arena #15 of 430, outside the top 10.",
      text(T.hydrogen, "Overall #15 of 430, 1,495"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #12 of 429.",
      text(T.hydrogen, "Instruction Following #12 of 429, 1,498"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #11 of 408.",
      text(T.hydrogen, "Longer Query #11 of 408, 1,514"),
    ),
    code_generation: evidence(
      "strong",
      "WebDev #18 of 172; Terminal-Bench 4.1 55.1%.",
      webdev(T.hydrogen, "#18 of 172, 1,701"),
      aa("gemini-4-hydrogen", "Terminal-Bench 4.1: 55.1% (Xhigh)"),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #11 of 408.",
      text(T.hydrogen, "Longer Query #11 of 408, 1,514"),
    ),
    agentic: evidence(
      "strong",
      "Agent Arena #10 of 79; Terminal-Bench 4.1 55.1%.",
      agent(T.hydrogen, "#10 of 79, 1,267"),
      aa("gemini-4-hydrogen", "Terminal-Bench 4.1: 55.1% (Xhigh)"),
    ),
  },
  "gemini-3.5-flash-lite": {
    chat: evidence(
      "strong",
      "Text Arena #81 of 430.",
      text(T.flashLite, "Overall #81 of 430, 1,455"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #85 of 429; Google documents simple data extraction as an intended use.",
      text(T.flashLite, "Instruction Following #85 of 429, 1,444"),
      src(
        "Gemini 3.5 Flash-Lite docs",
        FLASH_LITE_DOCS,
        "Built for high-volume agentic workflows and simple data extraction; structured outputs supported",
      ),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #83 of 408; AA-LCR 76.0%.",
      text(T.flashLite, "Longer Query #83 of 408, 1,463"),
      aa("gemini-3-5-flash-lite", "AA-LCR v1.1: 76.0%"),
    ),
    code_generation: evidence(
      "basic",
      "WebDev #110 of 172; Terminal-Bench 4.1 1.0%.",
      webdev(T.flashLite, "#110 of 172, 1,435"),
      aa("gemini-3-5-flash-lite", "Terminal-Bench 4.1: 1.0%; Terminal-Bench 2.1: 53.6%"),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #83 of 408; AA-LCR 76.0%.",
      text(T.flashLite, "Longer Query #83 of 408, 1,463"),
      aa("gemini-3-5-flash-lite", "AA-LCR v1.1: 76.0%"),
    ),
    agentic: evidence(
      "basic",
      "Not on the Agent Arena; Terminal-Bench 4.1 1.0% (2.1: 53.6%), so simple tool use at most.",
      aa("gemini-3-5-flash-lite", "Terminal-Bench 4.1: 1.0%; Terminal-Bench 2.1: 53.6%"),
    ),
  },

  // ---------------------------------------------------------------------------- Mistral
  "mistral-large-4-0": {
    chat: evidence(
      "basic",
      "Text Arena #135 of 430.",
      text(T.large4, "Overall #135 of 430, 1,425"),
    ),
    classification_extraction: evidence(
      "basic",
      "Instruction Following #111 of 429, outside the top 100.",
      text(T.large4, "Instruction Following #111 of 429, 1,427"),
    ),
    summarisation: evidence(
      "basic",
      "Longer Query #144 of 408.",
      text(T.large4, "Longer Query #144 of 408, 1,426"),
    ),
    code_generation: evidence(
      "basic",
      "WebDev #62 of 172; Terminal-Bench 4.1 24.7%.",
      webdev(T.large4, "#62 of 172, 1,572"),
      aa("mistral-large-4", "Terminal-Bench 4.1: 24.7% (High)"),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #144 of 408.",
      text(T.large4, "Longer Query #144 of 408, 1,426"),
    ),
    agentic: evidence(
      "basic",
      "Agent Arena #62 of 79; Terminal-Bench 4.1 24.7%.",
      agent(T.large4, "#62 of 79, 1,013"),
      aa("mistral-large-4", "Terminal-Bench 4.1: 24.7% (High)"),
    ),
  },
  "mistral-small-4-0-26-03": {
    chat: judged(
      "basic",
      "Not on the Text Arena and no chat eval found; Mistral lists general chat as an intended use.",
      aa("mistral-small-4", "Intelligence Index: 4 (Reasoning)"),
      src("Mistral Small 4 launch post", SMALL4_POST, "Intended uses include general chat"),
    ),
    classification_extraction: evidence(
      "basic",
      "IFBench 48.2%: usable for simple labels, not strong.",
      aa("mistral-small-4", "IFBench: 48.2% (Reasoning)"),
    ),
    summarisation: evidence(
      "basic",
      "Independent AA-LCR is 49.7% (Mistral reports 0.72).",
      aa("mistral-small-4", "AA-LCR v1.1: 49.7% (Reasoning)"),
      src(
        "Mistral Small 4 launch post",
        SMALL4_POST,
        "AA-LCR: 0.72 with reasoning (provider-reported)",
      ),
    ),
    code_generation: evidence(
      "basic",
      "Terminal-Bench Hard 17.4%.",
      aa("mistral-small-4", "Terminal-Bench Hard: 17.4%; Terminal-Bench 2.1: 21.0% (Reasoning)"),
    ),
    rag_qa: evidence(
      "basic",
      "AA-LCR 49.7%.",
      aa("mistral-small-4", "AA-LCR v1.1: 49.7% (Reasoning)"),
    ),
    agentic: evidence(
      "not_recommended",
      "τ²-Bench Telecom 41.2% and Terminal-Bench 4.1 0.0%: a documented weakness.",
      aa("mistral-small-4", "τ²-Bench Telecom: 41.2%; Terminal-Bench 4.1: 0.0% (Reasoning)"),
    ),
  },
  "ministral-3-3b-25-12": {
    chat: judged(
      "not_recommended",
      "No public chat evidence for the 3B model; not recommended until evidence exists.",
      NO_3B_BENCHMARK,
    ),
    classification_extraction: judged(
      "not_recommended",
      "Supports structured outputs, but no score of any kind was found for the 3B model.",
      NO_3B_BENCHMARK,
    ),
    summarisation: judged(
      "not_recommended",
      "No public long-context or summarisation evidence.",
      NO_3B_BENCHMARK,
    ),
    code_generation: judged("not_recommended", "No public coding evidence.", NO_3B_BENCHMARK),
    rag_qa: judged("not_recommended", "No public retrieval or QA evidence.", NO_3B_BENCHMARK),
    agentic: judged("not_recommended", "No public tool-use evidence.", NO_3B_BENCHMARK),
  },

  // ---------------------------------------------------------------------------- DeepSeek
  "deepseek-v4-pro": {
    chat: evidence(
      "strong",
      "Text Arena #65 of 430 (0813 release).",
      text(T.dsPro, "Overall #65 of 430, 1,464 (High, 20260813)"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #57 of 429.",
      text(T.dsPro, "Instruction Following #57 of 429, 1,461"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #63 of 408; AA-LCR 80.3%.",
      text(T.dsPro, "Longer Query #63 of 408, 1,474"),
      aa("deepseek-v4-pro", "AA-LCR v1.1: 80.3% (Max)"),
    ),
    code_generation: evidence(
      "basic",
      "WebDev #56 of 172 and Terminal-Bench 4.1 14.1%; DeepSeek's own card claims more, but provider evidence alone can't lift it.",
      webdev("deepseek-v4-pro-high-20260813-uzfa", "#56 of 172, 1,582"),
      aa("deepseek-v4-pro", "Terminal-Bench 4.1: 14.1% (Max)"),
      src("DeepSeek V4 Pro model card", DS_PRO_CARD, "DeepSWE: 62.7 (provider-run)"),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #63 of 408; AA-LCR 80.3%.",
      text(T.dsPro, "Longer Query #63 of 408, 1,474"),
      aa("deepseek-v4-pro", "AA-LCR v1.1: 80.3% (Max)"),
    ),
    agentic: evidence(
      "basic",
      "Agent Arena #50 of 79 and Terminal-Bench 4.1 14.1%.",
      agent("deepseek-v4-pro-high-20260813-1sgg", "#50 of 79, 1,072"),
      aa("deepseek-v4-pro", "Terminal-Bench 4.1: 14.1% (Max)"),
      src("DeepSeek V4 Pro model card", DS_PRO_CARD, "Toolathlon-Verified: 74.1 (provider-run)"),
    ),
  },
  "deepseek-flash": {
    chat: judged(
      "basic",
      "No Text Arena row found; general index score is between Haiku 5.5 and Sonnet 5.5.",
      aa("deepseek-v4-1-flash", "Intelligence Index: 41 (Max)"),
    ),
    classification_extraction: judged(
      "basic",
      "No instruction-following score found; structured-output support isn't stated in the model card.",
      aa("deepseek-v4-1-flash", "No IFBench score shown"),
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "Tool calling and thinking mode supported",
      ),
    ),
    summarisation: judged(
      "basic",
      "1M context window, but no long-context score found.",
      aa("deepseek-v4-1-flash", "No AA-LCR score shown"),
      src("DeepSeek V4.1 Flash model card", DS_FLASH_CARD, "Context window 1M tokens"),
    ),
    code_generation: evidence(
      "strong",
      "WebDev #17 of 172 and Terminal-Bench 4.1 53.0%, both independent.",
      webdev("deepseek-v4.1-flash-20261214-max-tp2u", "#17 of 172, 1,710 (Max)"),
      aa("deepseek-v4-1-flash", "Terminal-Bench 4.1: 53.0% (Max)"),
    ),
    rag_qa: judged(
      "basic",
      "1M context window, but no retrieval score found.",
      aa("deepseek-v4-1-flash", "No AA-LCR score shown"),
    ),
    agentic: evidence(
      "strong",
      "Terminal-Bench 4.1 53.0% (independently run); Agent Arena #28 of 79 is outside the top quarter.",
      aa("deepseek-v4-1-flash", "Terminal-Bench 4.1: 53.0% (Max)"),
      toolUse("deepseek-v4.1-flash-20261214-max-tp2u", "Tool Use Index #24 of 79, 1,154"),
      agent("deepseek-v4.1-flash-20261214-max-tp2u", "#28 of 79, 1,152"),
    ),
  },

  // ---------------------------------------------------------------------------- Groq (open weights)
  "openai/gpt-oss-120b": {
    chat: judged(
      "basic",
      "Not on the Text Arena and no chat eval found; OpenAI's comparisons are to o4-mini, with numbers only in charts.",
      aa("gpt-oss-120b", "Intelligence Index: 4 (High)"),
      src(
        "gpt-oss launch post",
        GPT_OSS_POST,
        "Matches or exceeds o4-mini on MMLU, HLE, TauBench (charts)",
      ),
    ),
    classification_extraction: evidence(
      "basic",
      "IFBench 69.0%; Structured Outputs supported.",
      aa("gpt-oss-120b", "IFBench: 69.0% (High)"),
      src(
        "gpt-oss-120b model card",
        GPT_OSS_120_CARD,
        "Tool use: function calling, Structured Outputs",
      ),
    ),
    summarisation: evidence(
      "basic",
      "AA-LCR 52.0%; 128k context.",
      aa("gpt-oss-120b", "AA-LCR v1.1: 52.0% (High)"),
    ),
    code_generation: evidence(
      "basic",
      "Mixed: LiveCodeBench 87.8% but Terminal-Bench 4.1 0.0%; held at basic.",
      aa("gpt-oss-120b", "LiveCodeBench: 87.8%; Terminal-Bench 4.1: 0.0% (High)"),
      src(
        "Aider polyglot leaderboard",
        "https://aider.chat/docs/leaderboards/",
        "gpt-oss-120b (high): 41.8% (top 88.0%); board last updated 2025-11-20",
      ),
    ),
    rag_qa: evidence(
      "basic",
      "AA-LCR 52.0%; 128k context.",
      aa("gpt-oss-120b", "AA-LCR v1.1: 52.0% (High)"),
    ),
    agentic: evidence(
      "basic",
      "τ²-Bench Telecom 65.8%, but Terminal-Bench 4.1 0.0%.",
      aa("gpt-oss-120b", "τ²-Bench Telecom: 65.8%; Terminal-Bench 4.1: 0.0% (High)"),
    ),
  },
  "openai/gpt-oss-20b": {
    chat: judged("basic", "No chat score found; OpenAI compares it to o3-mini.", GPT_OSS_20B),
    classification_extraction: judged(
      "basic",
      "Supports Structured Outputs; no instruction-following score found.",
      GPT_OSS_20B,
    ),
    summarisation: judged(
      "not_recommended",
      "No long-context evidence; 3.6B active parameters.",
      GPT_OSS_20B,
    ),
    code_generation: judged(
      "not_recommended",
      "No coding score found (not on WebDev or Aider).",
      GPT_OSS_20B,
    ),
    rag_qa: judged(
      "not_recommended",
      "No retrieval evidence; 3.6B active parameters.",
      GPT_OSS_20B,
    ),
    agentic: judged("not_recommended", "No tool-use score found.", GPT_OSS_20B),
  },
};

/** Which tiers each quality requirement accepts. not_recommended is never eligible. */
export const ELIGIBLE_TIERS: Record<QualityRequirement, readonly QualityTier[]> = {
  frontier: ["frontier"],
  good_enough: ["frontier", "strong"],
  cheapest: ["frontier", "strong", "basic"],
};

/** The placement of a model for a task type. Throws for a model with no placements. */
export function getTier(modelId: string, taskType: TaskType): TierPlacement {
  const placements = TIERS[modelId];
  if (!placements) throw new Error(`No quality tiers for model "${modelId}"`);
  return placements[taskType];
}

/** Ids of models whose tier for this task type meets the quality requirement. */
export function eligibleModels(taskType: TaskType, quality: QualityRequirement): string[] {
  const accepted = ELIGIBLE_TIERS[quality];
  return Object.entries(TIERS)
    .filter(([, placements]) => accepted.includes(placements[taskType].tier))
    .map(([id]) => id);
}

/** Tier plus the first independent source, in the shape the engine's tie-break and labels use. */
export function tierInfo(modelId: string, taskType: TaskType): TierInfo | undefined {
  const placement = TIERS[modelId]?.[taskType];
  if (!placement) return undefined;
  const first = placement.sources.find((s) => isIndependentSource(s.url));
  return first
    ? { tier: placement.tier, evidence: `${first.label}: ${first.detail}` }
    : { tier: placement.tier };
}
