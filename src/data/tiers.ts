import type { QualityRequirement, QualityTier, TaskType } from "@/engine/types";

export type { QualityTier } from "@/engine/types";

/*
 * Quality tiers per model per task type. MODEL_TIERS.md mirrors this file.
 *
 * Every placement cites what was actually read on the page, with the exact score or rank, on
 * TIERS_CHECKED_ON. Nothing comes from memory. Where no task-specific public evidence was found,
 * the placement is marked `judgment: true` with the reason. Placements are deliberately
 * conservative: over-promoting a cheap model makes the engine recommend a harmful downgrade.
 *
 * Main sources and the thresholds used:
 * - LMArena Text Arena (arena.ai), ranking dated 2026-12-15, 430 models. Category ranks used per
 *   task: overall (chat), Instruction Following (classification/extraction), Longer Query
 *   (summarisation, RAG). Frontier = top 10 overall; strong = rank ≤ 100 in the relevant category.
 * - Provider launch posts, model cards and docs (benchmarks the provider published, intended use,
 *   documented limits, and structured-output / function-calling support).
 * - Artificial Analysis Intelligence Index (general capability; supporting evidence only).
 * Not usable on the check date: SWE-bench, LiveCodeBench, BFCL, Terminal-Bench, LiveBench and
 * Fiction.LiveBench boards render their tables with JavaScript, so no rows could be read; the Aider
 * board was last updated 2025-11-20 and lists none of these models except gpt-oss-120b.
 *
 * Benchmark versions differ between providers (e.g. Anthropic reports Terminal-Bench 4.0, OpenAI
 * and Google 4.1), so scores are only compared within one published table or one version.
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

// --- Sources ----------------------------------------------------------------------------------

const ARENA = "LMArena Text Arena";
const arena = (slug: string, detail: string) =>
  src(ARENA, `https://arena.ai/leaderboard/chat/text/models/${slug}`, detail);
const ARENA_BOARD = "https://arena.ai/leaderboard/chat/text";

const aaIndex = (detail: string) =>
  src(
    "Artificial Analysis Intelligence Index",
    "https://artificialanalysis.ai/leaderboards/models",
    detail,
  );

const ASTRA_POST = "https://openai.com/index/introducing-gpt-6-3-astra/";
const ASTRA_DOCS = "https://developers.openai.com/api/docs/models/gpt-6.3-astra";
const SOL_POST = "https://openai.com/index/introducing-gpt-6-2-astra-sol";
const SOL_DOCS = "https://developers.openai.com/api/docs/models/gpt-6.2-sol";
const LUNA_DOCS = "https://developers.openai.com/api/docs/models/gpt-6-luna";
const FABLE_POST = "https://www.anthropic.com/claude-fable-and-mythos-5-2";
const FABLE_DOCS = "https://platform.claude.com/docs/en/models/fable-5-2/overview";
const SONNET_POST = "https://www.anthropic.com/claude-sonnet-5-5";
const HAIKU_POST = "https://www.anthropic.com/claude-haiku-5-5";
const HAIKU_DOCS = "https://platform.claude.com/docs/en/models/haiku-5-5/overview";
const CARBON_CARD = "https://deepmind.google/models/model-cards/gemini-4-carbon/";
const CARBON_DOCS = "https://aistudio.google.com/docs/models/gemini-4-carbon";
const HYDROGEN_POST =
  "https://blog.google/innovation-and-ai/models-and-research/gemini-models/introducing-gemini-4-hydrogen/";
const HYDROGEN_DOCS = "https://aistudio.google.com/docs/models/gemini-4-hydrogen";
const FLASH_LITE_CARD = "https://deepmind.google/models/model-cards/gemini-3-5-flash-lite/";
const FLASH_LITE_DOCS = "https://aistudio.google.com/docs/models/gemini-3.5-flash-lite";
const LARGE4_POST = "https://mistral.ai/news/mistral-large-4/";
const LARGE4_DOCS = "https://docs.mistral.ai/models/mistral-large-4-0";
const SMALL4_POST = "https://mistral.ai/news/mistral-small-4/";
const SMALL4_DOCS = "https://docs.mistral.ai/models/mistral-small-4-0-26-03";
const MINISTRAL_DOCS = "https://docs.mistral.ai/models/ministral-3-3b-25-12";
const DS_PRO_CARD = "https://huggingface.co/deepseek-ai/DeepSeek-V4-Pro-0813";
const DS_FLASH_CARD = "https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214";
const GPT_OSS_POST = "https://openai.com/index/introducing-gpt-oss/";
const GPT_OSS_120_CARD = "https://huggingface.co/openai/gpt-oss-120b";
const GPT_OSS_20_CARD = "https://huggingface.co/openai/gpt-oss-20b";
const AIDER = "https://aider.chat/docs/leaderboards/";

const ASTRA_ARENA = arena(
  "gpt-6.3-astra-max-uaqj",
  "GPT-6.3 Astra (Max): overall #1 of 430, 1,549",
);
const SOL_ARENA = "gpt-6.2-sol-max-i7fj";
const LUNA_ARENA = "gpt-6-luna-max-u6w1";
const SONNET_ARENA = "claude-sonnet-5.5-xhigh-2uqu";
const HAIKU_ARENA = "claude-haiku-5.5-high-ffz5";
const FLASH_LITE_ARENA = "gemini-3.5-flash-lite-4n6d";
const LARGE4_ARENA = "mistral-large-4-rfrl";
const FABLE_ARENA = arena(
  "claude-fable-5.2-max-n8f7",
  "Claude Fable 5.2 (Max): overall #6 of 430, 1,507",
);
const CARBON_ARENA = arena(
  "gemini-4-carbon-high-pzpi",
  "Gemini 4 Carbon (High): overall #2 of 430, 1,528",
);
const HYDROGEN_ARENA = arena(
  "gemini-4-hydrogen-xhigh-wwg2",
  "Gemini 4 Hydrogen (xHigh): overall #15 of 430, 1,495",
);
const CARBON_GRAPHWALKS = src(
  "Gemini 4 Carbon model card",
  CARBON_CARD,
  "GraphWalks 256k–1M BFS (F1): 96.2% (GPT-6 Astra 71.8%, Gemini 4 Argon 84.2%)",
);
const FLASH_LITE_MRCR = src(
  "Gemini 3.5 Flash-Lite model card",
  FLASH_LITE_CARD,
  "GDM-MRCR v2 (8-needle) 128k average: 72.2% (GPT-5.4 mini 42.7%); 1M pointwise: 21.3%",
);
const SMALL4_LCR = src(
  "Mistral Small 4 launch post",
  SMALL4_POST,
  "AA-LCR: 0.72 with reasoning (provider-reported)",
);

// --- Placements -------------------------------------------------------------------------------

export const TIERS: Record<string, Record<TaskType, TierPlacement>> = {
  // ---------------------------------------------------------------------------- OpenAI
  "gpt-6.3-astra": {
    chat: evidence("frontier", "Ranked #1 of 430 on the Text Arena.", ASTRA_ARENA),
    classification_extraction: evidence(
      "frontier",
      "Top-ranked general model with native structured outputs; no instruction-following category score read.",
      src(
        "OpenAI model docs",
        ASTRA_DOCS,
        "Supported features: structured_outputs, function_calling",
      ),
      ASTRA_ARENA,
      aaIndex("GPT-6.3 Astra Max: 64 (2nd of the 16 models we price)"),
    ),
    summarisation: judged(
      "frontier",
      "No long-context score found for 6.3; placed on Arena #1 overall and its 1.05M context window.",
      ASTRA_ARENA,
      src("OpenAI model docs", ASTRA_DOCS, "Context window 1,050,000 tokens"),
    ),
    code_generation: evidence(
      "frontier",
      "Highest Terminal-Bench 4.1 score in its launch table.",
      src(
        "GPT-6.3 Astra launch post",
        ASTRA_POST,
        "Terminal-Bench 4.1: 67.3% (Claude Fable 5.2 65.8%); FrontierCode-AA 2.0: 48.4%",
      ),
    ),
    rag_qa: judged(
      "frontier",
      "No long-context retrieval score found for 6.3; placed on Arena #1 overall, 1.05M context and file_search support.",
      ASTRA_ARENA,
      src("OpenAI model docs", ASTRA_DOCS, "Context 1,050,000; tools include file_search"),
    ),
    agentic: evidence(
      "frontier",
      "Leads its launch table on Terminal-Bench 4.1 and Vals Index.",
      src(
        "GPT-6.3 Astra launch post",
        ASTRA_POST,
        "Terminal-Bench 4.1: 67.3%; Vals Index v2.3: 71.7% (Claude Fable 5.2 70.4%)",
      ),
    ),
  },
  "gpt-6.2-sol": {
    chat: evidence(
      "strong",
      "Text Arena #58 of 430.",
      arena(SOL_ARENA, "GPT-6.2 Sol (Max): overall #58, 1,466"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #60 of 429, with native structured outputs.",
      arena(SOL_ARENA, "Instruction Following: #60 of 429, 1,459"),
      src("OpenAI model docs", SOL_DOCS, "Supported: structured_outputs, function_calling"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #68 of 408.",
      arena(SOL_ARENA, "Longer Query: #68 of 408, 1,472"),
    ),
    code_generation: evidence(
      "strong",
      "Terminal-Bench 4.1 61.5% in DeepSeek's comparison; OpenAI says Sol is within 0.5 points of 6.2 Astra on FrontierCode 2.0.",
      src("DeepSeek V4.1 Flash model card", DS_FLASH_CARD, "Terminal-Bench 4.1: GPT 6.2 Sol 61.5"),
      src(
        "GPT-6.2 launch post",
        SOL_POST,
        "FrontierCode 2.0: Sol within 0.5 points of GPT-6.2 Astra (both at max)",
      ),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #68 of 408; file_search supported.",
      arena(SOL_ARENA, "Longer Query: #68 of 408, 1,472"),
      src("OpenAI model docs", SOL_DOCS, "Tools include file_search"),
    ),
    agentic: evidence(
      "strong",
      "Positioned by OpenAI for agents at scale; OSWorld 2.1 75.5% in DeepSeek's comparison.",
      src(
        "OpenAI model docs",
        SOL_DOCS,
        '"Our go-to model for everyday work, from coding to powering agents at scale."',
      ),
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "OSWorld V2.1 (offline subset): GPT 6.2 Sol 75.5",
      ),
    ),
  },
  "gpt-6-luna": {
    chat: evidence(
      "basic",
      "Text Arena #106 of 430.",
      arena(LUNA_ARENA, "GPT-6 Luna (Max): overall #106, 1,441"),
    ),
    classification_extraction: evidence(
      "strong",
      "OpenAI positions it for focused, high-volume tasks; Instruction Following #99 of 429; structured outputs.",
      src(
        "OpenAI model docs",
        LUNA_DOCS,
        '"Our most efficient model for focused, high-volume tasks." structured_outputs supported',
      ),
      arena(LUNA_ARENA, "Instruction Following: #99 of 429, 1,434"),
    ),
    summarisation: evidence(
      "basic",
      "Longer Query #105 of 408, just outside the strong threshold.",
      arena(LUNA_ARENA, "Longer Query: #105 of 408, 1,448"),
    ),
    code_generation: evidence(
      "basic",
      "Low Terminal-Bench 4.0 score in Anthropic's comparison table.",
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "GPT-6 Luna: Terminal-Bench 4.0 16.4%; FrontierCode 1.1 42.4%",
      ),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #105 of 408.",
      arena(LUNA_ARENA, "Longer Query: #105 of 408, 1,448"),
    ),
    agentic: evidence(
      "basic",
      "Weak computer-use and terminal scores in Anthropic's comparison table.",
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "GPT-6 Luna: OSWorld 2.1 48.9%; Terminal-Bench 4.0 16.4%",
      ),
    ),
  },

  // ---------------------------------------------------------------------------- Anthropic
  "claude-fable-5-2": {
    chat: evidence("frontier", "Text Arena #6 of 430.", FABLE_ARENA),
    classification_extraction: evidence(
      "strong",
      "Highest general-capability index, but forced tool use returns an error, a documented limit for tool-based extraction.",
      src(
        "Claude Fable 5.2 docs",
        FABLE_DOCS,
        '"Forced tool use (tool_choice types any and tool) returns a 400 error."',
      ),
      aaIndex("Claude Fable 5.2 Max: 65 (highest of the 16 models we price)"),
    ),
    summarisation: evidence(
      "frontier",
      "Anthropic's documented use includes analysis carried through to a finished document; Text Arena #6.",
      src(
        "Claude Fable 5.2 docs",
        FABLE_DOCS,
        "Typical uses: multistep deep research, and analysis carried through to a finished document",
      ),
      FABLE_ARENA,
    ),
    code_generation: evidence(
      "frontier",
      "Leads Anthropic's launch table on FrontierCode 2.0 and FrontierSWE v2.",
      src(
        "Claude Fable 5.2 launch post",
        FABLE_POST,
        "FrontierCode 2.0: 49.1% (Xhigh); FrontierSWE v2: 69.9% (GPT-6 Astra 65.5%)",
      ),
    ),
    rag_qa: evidence(
      "frontier",
      "Highest Humanity's Last Exam (with tools) in its launch table; documented for multistep deep research.",
      src(
        "Claude Fable 5.2 launch post",
        FABLE_POST,
        "Humanity's Last Exam (with tools): 74.2% (Opus 5.5 67.7%)",
      ),
    ),
    agentic: evidence(
      "frontier",
      "Highest OSWorld 2.1 and Remote Labor Index in its launch table.",
      src(
        "Claude Fable 5.2 launch post",
        FABLE_POST,
        "OSWorld 2.1 (offline, partial): 89.3%; Remote Labor Index: 41.3%",
      ),
    ),
  },
  "claude-sonnet-5-5": {
    chat: evidence(
      "strong",
      "Text Arena #51 of 430.",
      arena(SONNET_ARENA, "Claude Sonnet 5.5 (xHigh): overall #51, 1,473"),
    ),
    classification_extraction: evidence(
      "strong",
      "Instruction Following #31 of 429.",
      arena(SONNET_ARENA, "Instruction Following: #31 of 429, 1,477"),
    ),
    summarisation: evidence(
      "strong",
      "Longer Query #35 of 408.",
      arena(SONNET_ARENA, "Longer Query: #35 of 408, 1,488"),
    ),
    code_generation: evidence(
      "frontier",
      "Beats Opus 5.5 on Terminal-Bench 4.0 in Anthropic's table.",
      src(
        "Claude Sonnet 5.5 launch post",
        SONNET_POST,
        "Terminal-Bench 4.0: 70.6% (Opus 5.5 66.4%); FrontierCode 1.1: 52.1% (Xhigh)",
      ),
    ),
    rag_qa: evidence(
      "strong",
      "Longer Query #35 of 408; HLE with tools 64.5%.",
      arena(SONNET_ARENA, "Longer Query: #35 of 408, 1,488"),
      src("Claude Sonnet 5.5 launch post", SONNET_POST, "Humanity's Last Exam (with tools): 64.5%"),
    ),
    agentic: evidence(
      "strong",
      "Strong OSWorld score, but Anthropic says Opus 5.5 remains clearly stronger at complex, open-ended work.",
      src(
        "Claude Sonnet 5.5 launch post",
        SONNET_POST,
        'OSWorld 2.1 (partial): 80.1%; "Opus 5.5 remains clearly stronger at complex, open-ended work requiring sustained judgment."',
      ),
    ),
  },
  "claude-haiku-5-5": {
    chat: evidence(
      "basic",
      "Text Arena #139 of 430.",
      arena(HAIKU_ARENA, "Claude Haiku 5.5 (High): overall #139, 1,422"),
    ),
    classification_extraction: evidence(
      "strong",
      "Anthropic documents classification and extraction as its intended use.",
      src(
        "Claude Haiku 5.5 docs",
        HAIKU_DOCS,
        '"For high-volume, latency-sensitive tasks such as classification, extraction, and routing"',
      ),
      arena(HAIKU_ARENA, "Instruction Following: #120 of 429, 1,422"),
    ),
    summarisation: evidence(
      "strong",
      "Anthropic names summarisation among its best-suited narrowly scoped tasks.",
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "Best suited to narrowly scoped tasks such as compaction, summarization, or subagent work",
      ),
      arena(HAIKU_ARENA, "Longer Query: #151 of 408, 1,421"),
    ),
    code_generation: evidence(
      "basic",
      "Terminal-Bench 4.0 well below Sonnet; Anthropic says Sonnet and Opus remain better for complex agentic coding.",
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "Terminal-Bench 4.0: 39.2% (Sonnet 5.5 70.6%)",
      ),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #151 of 408; no provider long-context score.",
      arena(HAIKU_ARENA, "Longer Query: #151 of 408, 1,421"),
    ),
    agentic: evidence(
      "basic",
      "Anthropic positions it for narrowly scoped subagent work rather than complex agents.",
      src(
        "Claude Haiku 5.5 launch post",
        HAIKU_POST,
        "OSWorld 2.1 offline: 72.4% (Sonnet 5.5 83.9%); Terminal-Bench 4.0: 39.2%",
      ),
    ),
  },

  // ---------------------------------------------------------------------------- Google
  "gemini-4-carbon": {
    chat: evidence("frontier", "Text Arena #2 of 430.", CARBON_ARENA),
    classification_extraction: evidence(
      "frontier",
      "Text Arena #2 overall with native structured outputs.",
      src(
        "Gemini 4 Carbon docs",
        CARBON_DOCS,
        "Function calling supported; structured outputs supported",
      ),
      CARBON_ARENA,
    ),
    summarisation: evidence(
      "frontier",
      "Best long-context score found (GraphWalks to 1M).",
      CARBON_GRAPHWALKS,
    ),
    code_generation: evidence(
      "frontier",
      "Terminal-Bench 4.0 65.2%, ahead of GPT-6 Astra and Opus 5.5 in its card.",
      src(
        "Gemini 4 Carbon model card",
        CARBON_CARD,
        "Terminal-Bench 4.0: 65.2% (GPT-6 Astra 59.1%, Opus 5.5 59.6%); FrontierSWE 2: 61.2%",
      ),
    ),
    rag_qa: evidence(
      "frontier",
      "Best long-context retrieval score found (GraphWalks to 1M).",
      CARBON_GRAPHWALKS,
    ),
    agentic: evidence(
      "frontier",
      "Leads its card on Agents' Last Exam and AutomationBench.",
      src(
        "Gemini 4 Carbon model card",
        CARBON_CARD,
        "Agents' Last Exam v1.1: 77.4% (GPT-6 Astra 73.1%); AutomationBench: 53.9%; OSWorld-2.1: 81.5%",
      ),
    ),
  },
  "gemini-4-hydrogen": {
    chat: evidence(
      "strong",
      "Text Arena #15 of 430; frontier is reserved for the top 10.",
      HYDROGEN_ARENA,
    ),
    classification_extraction: evidence(
      "strong",
      "Native structured outputs; Google says it follows tone, format and rules closely (internal claim).",
      src(
        "Gemini 4 Hydrogen docs",
        HYDROGEN_DOCS,
        "Function calling supported; structured outputs supported",
      ),
      src(
        "Gemini 4 Hydrogen launch post",
        HYDROGEN_POST,
        "Follows tone, format and specific rules closely (Google's claim)",
      ),
    ),
    summarisation: judged(
      "strong",
      "No long-context score published; placed strong on Arena #15 overall and a 1M context window.",
      HYDROGEN_ARENA,
      src("Gemini 4 Hydrogen docs", HYDROGEN_DOCS, "Context window 1,048,576 tokens"),
    ),
    code_generation: evidence(
      "strong",
      "Terminal-Bench 4.1 57.0%, below Sonnet 5.5 in Google's table.",
      src(
        "Gemini 4 Hydrogen launch post",
        HYDROGEN_POST,
        "Terminal-Bench 4.1 (cheating-adjusted): 57.0% (Sonnet 5.5 63.9%)",
      ),
    ),
    rag_qa: judged(
      "strong",
      "No long-context retrieval score published; placed strong on Arena #15 overall and a 1M context window.",
      HYDROGEN_ARENA,
      src("Gemini 4 Hydrogen docs", HYDROGEN_DOCS, "Context window 1,048,576 tokens"),
    ),
    agentic: evidence(
      "strong",
      "Strong agent scores, but below Carbon's.",
      src(
        "Gemini 4 Hydrogen launch post",
        HYDROGEN_POST,
        "Agents' Last Exam v1.1: 71.6%; AutomationBench-AA: 76.1%; OSWorld-2.1: 77.6%",
      ),
    ),
  },
  "gemini-3.5-flash-lite": {
    chat: evidence(
      "strong",
      "Text Arena #81 of 430.",
      arena(FLASH_LITE_ARENA, "Gemini 3.5 Flash-Lite: overall #81, 1,455"),
    ),
    classification_extraction: evidence(
      "strong",
      "Google documents simple data extraction as an intended use; Instruction Following #85 of 429.",
      src(
        "Gemini 3.5 Flash-Lite docs",
        FLASH_LITE_DOCS,
        "Built for high-volume agentic workflows, simple data extraction; structured outputs supported",
      ),
      arena(FLASH_LITE_ARENA, "Instruction Following: #85 of 429, 1,444"),
    ),
    summarisation: evidence(
      "strong",
      "Good MRCR at 128k and Longer Query #83; long-context recall drops sharply at 1M.",
      FLASH_LITE_MRCR,
      arena(FLASH_LITE_ARENA, "Longer Query: #83 of 408, 1,463"),
    ),
    code_generation: evidence(
      "basic",
      "Terminal-bench 2.1 54.0%, far below DeepSeek V4 Pro's 87.9 on the same version.",
      src(
        "Gemini 3.5 Flash-Lite model card",
        FLASH_LITE_CARD,
        "Terminal-bench 2.1: 54.0%; SWE-Bench Pro (Public): 54.2%",
      ),
    ),
    rag_qa: evidence(
      "strong",
      "MRCR 72.2% at 128k; keep retrieved context well under 1M (21.3% at 1M).",
      FLASH_LITE_MRCR,
    ),
    agentic: evidence(
      "basic",
      "Small-model agent scores (compared with GPT-5.4 mini and Haiku 4.5), not frontier-class.",
      src(
        "Gemini 3.5 Flash-Lite model card",
        FLASH_LITE_CARD,
        "OSWorld-Verified: 74.0%; Terminal-bench 2.1: 54.0%",
      ),
    ),
  },

  // ---------------------------------------------------------------------------- Mistral
  "mistral-large-4-0": {
    chat: evidence(
      "basic",
      "Text Arena #135 of 430.",
      arena(LARGE4_ARENA, "Mistral Large 4: overall #135, 1,425"),
    ),
    classification_extraction: evidence(
      "basic",
      "Instruction Following #111 of 429, outside the strong threshold, though structured outputs are supported.",
      arena(LARGE4_ARENA, "Instruction Following: #111 of 429, 1,427"),
      src("Mistral Large 4 docs", LARGE4_DOCS, "Features: structured outputs, function calling"),
    ),
    summarisation: evidence(
      "basic",
      "Longer Query #144 of 408.",
      arena(LARGE4_ARENA, "Longer Query: #144 of 408, 1,426"),
    ),
    code_generation: evidence(
      "basic",
      "Terminal Bench 4.0 28.3%, far below Sonnet 5.5's 70.6% on the same version; still a public preview.",
      src(
        "Mistral Large 4 launch post",
        LARGE4_POST,
        "Terminal Bench 4.0: 28.3%; DeepSWE v1.1: 61.7%",
      ),
    ),
    rag_qa: evidence(
      "basic",
      "Longer Query #144 of 408; document QnA is supported.",
      arena(LARGE4_ARENA, "Longer Query: #144 of 408, 1,426"),
    ),
    agentic: evidence(
      "basic",
      "Low Terminal Bench 4.0 score; public preview.",
      src(
        "Mistral Large 4 launch post",
        LARGE4_POST,
        "Terminal Bench 4.0: 28.3%; AutomationBench (657 workflows): 59.9%",
      ),
    ),
  },
  "mistral-small-4-0-26-03": {
    chat: judged(
      "basic",
      "Not on the Text Arena; Mistral lists general chat as an intended use, but its general index score is low.",
      src("Mistral Small 4 launch post", SMALL4_POST, "Intended uses include general chat"),
      aaIndex("Mistral Small 4 Reasoning: 4"),
    ),
    classification_extraction: judged(
      "basic",
      "Supports structured outputs and function calling, but no instruction-following score was found.",
      src("Mistral Small 4 docs", SMALL4_DOCS, "Features: structured outputs, function calling"),
    ),
    summarisation: evidence(
      "basic",
      "Only score is provider-reported AA-LCR 0.72 with reasoning; held at basic until independently confirmed.",
      SMALL4_LCR,
    ),
    code_generation: judged(
      "basic",
      "Mistral claims it beats gpt-oss-120b on LiveCodeBench, but publishes no number.",
      src(
        "Mistral Small 4 launch post",
        SMALL4_POST,
        "LiveCodeBench: claimed above GPT-OSS 120B; no score in text",
      ),
    ),
    rag_qa: evidence(
      "basic",
      "Provider-reported AA-LCR 0.72; document QnA supported; 256K context.",
      SMALL4_LCR,
    ),
    agentic: judged(
      "not_recommended",
      "No tool-use or multi-step score found, and a low general index score.",
      aaIndex("Mistral Small 4 Reasoning: 4"),
    ),
  },
  "ministral-3-3b-25-12": {
    chat: judged(
      "not_recommended",
      "Edge-oriented 3B instruct model with no public chat score (no Arena row, no index value); not recommended until evidence exists.",
      src(
        "Ministral 3 3B docs",
        MINISTRAL_DOCS,
        "3B parameters; instruct variant; aimed at edge and local use",
      ),
    ),
    classification_extraction: judged(
      "not_recommended",
      "Supports structured outputs, but no score of any kind was found for the 3B model; not recommended until evidence exists.",
      src("Ministral 3 3B docs", MINISTRAL_DOCS, "Features: structured outputs, function calling"),
    ),
    summarisation: judged(
      "not_recommended",
      "No public long-context or summarisation evidence for a 3B model.",
      src("Ministral 3 3B docs", MINISTRAL_DOCS, "No benchmark published for the 3B model"),
    ),
    code_generation: judged(
      "not_recommended",
      "No public coding evidence for the 3B model.",
      src("Ministral 3 3B docs", MINISTRAL_DOCS, "No benchmark published for the 3B model"),
    ),
    rag_qa: judged(
      "not_recommended",
      "No public retrieval or QA evidence for the 3B model.",
      src("Ministral 3 3B docs", MINISTRAL_DOCS, "No benchmark published for the 3B model"),
    ),
    agentic: judged(
      "not_recommended",
      "No public tool-use evidence for the 3B model.",
      src("Ministral 3 3B docs", MINISTRAL_DOCS, "No benchmark published for the 3B model"),
    ),
  },

  // ---------------------------------------------------------------------------- DeepSeek
  "deepseek-v4-pro": {
    chat: evidence(
      "strong",
      "Text Arena #65 of 430 (the 0813 release).",
      arena(SOL_ARENA, "Neighbour list on this page: DeepSeek-V4-Pro High, 20260813: #65, 1,464"),
    ),
    classification_extraction: judged(
      "basic",
      "No instruction-following score, and structured-output support isn't stated in the model card.",
      src(
        "DeepSeek V4 Pro model card",
        DS_PRO_CARD,
        "No instruction-following or structured-output information",
      ),
    ),
    summarisation: judged(
      "basic",
      "No long-context score, and the context window isn't stated in the model card.",
      src("DeepSeek V4 Pro model card", DS_PRO_CARD, "No long-context benchmark published"),
    ),
    code_generation: evidence(
      "strong",
      "DeepSWE close to Opus 4.8-class models in its own table.",
      src(
        "DeepSeek V4 Pro model card",
        DS_PRO_CARD,
        "DeepSWE: 62.7 (Fable-5 70.0, Opus-4.8 58.0); Terminal Bench 2.1: 87.9",
      ),
    ),
    rag_qa: judged(
      "basic",
      "No long-context retrieval score in the model card.",
      src("DeepSeek V4 Pro model card", DS_PRO_CARD, "No long-context benchmark published"),
    ),
    agentic: evidence(
      "strong",
      "Toolathlon-Verified close to the leaders in its own table.",
      src(
        "DeepSeek V4 Pro model card",
        DS_PRO_CARD,
        "Toolathlon-Verified: 74.1 (Fable-5 77.9, Opus-4.8 76.2)",
      ),
    ),
  },
  "deepseek-flash": {
    chat: judged(
      "basic",
      "No Text Arena row found; general index score is between Haiku 5.5 and Sonnet 5.5.",
      aaIndex("DeepSeek V4.1 Flash 1214 Max: 41 (Claude Haiku 5.5: 37)"),
      src(ARENA, ARENA_BOARD, "DeepSeek V4.1 Flash not shown in the readable ranking"),
    ),
    classification_extraction: judged(
      "basic",
      "Tool calling supported; structured-output support and instruction-following scores not stated.",
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "Supports tool calling and thinking mode; structured outputs not stated",
      ),
    ),
    summarisation: judged(
      "basic",
      "1M context window, but no long-context score.",
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "Context window 1M tokens; no long-context benchmark",
      ),
    ),
    code_generation: evidence(
      "strong",
      "Terminal-Bench 4.1 within 0.4 points of GPT-6.2 Sol in DeepSeek's own table.",
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "Terminal-Bench 4.1: 61.1 (GPT 6.2 Sol 61.5, Claude Opus 5.5 66.4); Claude Code harness",
      ),
    ),
    rag_qa: judged(
      "basic",
      "1M context window, but no retrieval score.",
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "Context window 1M tokens; no retrieval benchmark",
      ),
    ),
    agentic: evidence(
      "strong",
      "High OSWorld in DeepSeek's table; the card says it still trails leading proprietary models.",
      src(
        "DeepSeek V4.1 Flash model card",
        DS_FLASH_CARD,
        "OSWorld V2.1 (offline subset): 83.3 (GPT 6.2 Sol 75.5, Opus 5.5 87.2)",
      ),
    ),
  },

  // ---------------------------------------------------------------------------- Groq (open weights)
  "openai/gpt-oss-120b": {
    chat: judged(
      "basic",
      "Not on the readable Text Arena ranking; OpenAI's comparisons are to o4-mini, with numbers only in charts.",
      src(
        "gpt-oss launch post",
        GPT_OSS_POST,
        "Matches or exceeds o4-mini on MMLU, HLE, TauBench (chart values not in text)",
      ),
      aaIndex("gpt-oss-120b High: 4"),
    ),
    classification_extraction: judged(
      "basic",
      "Supports Structured Outputs; no instruction-following score found.",
      src(
        "gpt-oss-120b model card",
        GPT_OSS_120_CARD,
        "Tool use: function calling, Structured Outputs",
      ),
    ),
    summarisation: judged(
      "basic",
      "128k context; no long-context score found.",
      src("gpt-oss launch post", GPT_OSS_POST, "Context 128k"),
    ),
    code_generation: evidence(
      "basic",
      "Aider polyglot 41.8%, against a top score of 88.0% on that (2025) board.",
      src(
        "Aider polyglot leaderboard",
        AIDER,
        "gpt-oss-120b (high): 41.8% (top: gpt-5 (high) 88.0%); board last updated 2025-11-20",
      ),
    ),
    rag_qa: judged(
      "basic",
      "128k context; no retrieval score found.",
      src("gpt-oss launch post", GPT_OSS_POST, "Context 128k"),
    ),
    agentic: judged(
      "basic",
      "OpenAI says it matches or exceeds o4-mini on TauBench, but gives no number in text.",
      src("gpt-oss launch post", GPT_OSS_POST, "TauBench: matches or exceeds o4-mini (chart only)"),
    ),
  },
  "openai/gpt-oss-20b": {
    chat: judged(
      "basic",
      "No chat score found; OpenAI compares it to o3-mini.",
      src(
        "gpt-oss launch post",
        GPT_OSS_POST,
        "Matches or exceeds o3-mini on the same evals (chart values not in text)",
      ),
    ),
    classification_extraction: judged(
      "basic",
      "Supports Structured Outputs; no instruction-following score found.",
      src(
        "gpt-oss-20b model card",
        GPT_OSS_20_CARD,
        "Intended for lower latency, local or specialized use cases",
      ),
      src("gpt-oss launch post", GPT_OSS_POST, "Function calling and Structured Outputs supported"),
    ),
    summarisation: judged(
      "not_recommended",
      "No long-context evidence; 3.6B active parameters and 128k context.",
      src("gpt-oss launch post", GPT_OSS_POST, "21B total, 3.6B active; context 128k"),
    ),
    code_generation: judged(
      "not_recommended",
      "Only an o3-mini comparison without numbers; not on the Aider board.",
      src(
        "gpt-oss launch post",
        GPT_OSS_POST,
        "Codeforces: matches or exceeds o3-mini (chart only)",
      ),
    ),
    rag_qa: judged(
      "not_recommended",
      "No retrieval evidence; 3.6B active parameters.",
      src("gpt-oss launch post", GPT_OSS_POST, "21B total, 3.6B active; context 128k"),
    ),
    agentic: judged(
      "not_recommended",
      "Only an o3-mini TauBench comparison without numbers.",
      src("gpt-oss launch post", GPT_OSS_POST, "TauBench: matches or exceeds o3-mini (chart only)"),
    ),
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
