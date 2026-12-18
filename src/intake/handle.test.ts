import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/pricing";
import type { ModelPrice } from "@/engine/types";
import { handleIntake, type IntakeDeps } from "./handle";
import { memorySpendCounter, type RateLimiter } from "./limits";
import type { IntakeLlm, LlmResult } from "./llm";
import { EXAMPLE_INPUT, EXAMPLE_OUTPUT, PROMPT_VERSION } from "./prompt";
import { spendKey, type SpendCounter } from "./spend";

/*
 * Route behaviour with fakes only: no network, no real LLM, no Redis.
 */

const NOW = new Date("2026-12-18T12:00:00Z");
function intakeModel(): ModelPrice {
  const model = MODELS.find((m) => m.id === "gemini-3.5-flash-lite");
  if (!model) throw new Error("test needs gemini-3.5-flash-lite in pricing data");
  return model;
}
const MODEL = intakeModel();

const fakeLlm = (respond: (signal: AbortSignal) => Promise<LlmResult>) => {
  const calls: string[] = [];
  const llm: IntakeLlm = {
    extract: (text, { signal }) => {
      calls.push(text);
      return respond(signal);
    },
  };
  return { llm, calls };
};

const answer = (output: unknown, usage?: LlmResult["usage"]) => async (): Promise<LlmResult> => ({
  output,
  ...(usage ? { usage } : {}),
});

const allowAll: RateLimiter = { allow: async () => true };

function deps(overrides: Partial<IntakeDeps> = {}): IntakeDeps {
  return {
    enabled: true,
    llm: fakeLlm(answer(JSON.stringify(EXAMPLE_OUTPUT))).llm,
    limiter: allowAll,
    spend: memorySpendCounter(),
    capUsd: 2,
    model: MODEL,
    catalog: MODELS,
    maxOutputTokens: 1000,
    promptChars: 8000,
    timeoutMs: 50,
    now: () => NOW,
    log: () => {},
    debug: false,
    secrets: [],
    ...overrides,
  };
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/api/intake", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

async function call(request: Request, d: IntakeDeps) {
  const res = await handleIntake(request, d);
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe("POST /api/intake", () => {
  it("returns validated lines and the prompt version on success", async () => {
    const { status, body } = await call(post({ text: EXAMPLE_INPUT }), deps());
    expect(status).toBe(200);
    expect(body).toEqual({ ok: true, lines: EXAMPLE_OUTPUT.lines, promptVersion: PROMPT_VERSION });
  });

  it("is disabled unless AI_INTAKE_ENABLED is on and its services exist", async () => {
    const llm = fakeLlm(answer("{}"));
    for (const d of [
      deps({ enabled: false, llm: llm.llm }),
      deps({ limiter: null, llm: llm.llm }),
      deps({ spend: null, llm: llm.llm }),
      deps({ llm: null }),
    ]) {
      expect(await call(post({ text: EXAMPLE_INPUT }), d)).toEqual({
        status: 503,
        body: { ok: false, reason: "disabled" },
      });
    }
    expect(llm.calls).toHaveLength(0);
  });

  it("rejects text that is too long, too short, missing or not JSON", async () => {
    const llm = fakeLlm(answer("{}"));
    const d = deps({ llm: llm.llm });
    for (const body of [
      { text: "x".repeat(2001) },
      { text: "   too short   " },
      { text: 42 },
      {},
      "not json",
    ]) {
      expect(await call(post(body), d)).toEqual({
        status: 400,
        body: { ok: false, reason: "invalid_input" },
      });
    }
    expect(llm.calls).toHaveLength(0);
  });

  it("trims the text before checking its length and sending it", async () => {
    const llm = fakeLlm(answer(JSON.stringify(EXAMPLE_OUTPUT)));
    await call(post({ text: `   ${EXAMPLE_INPUT}   ` }), deps({ llm: llm.llm }));
    expect(llm.calls).toEqual([EXAMPLE_INPUT]);
  });

  it("returns rate_limited, per client IP, without calling the LLM", async () => {
    const seen: string[] = [];
    const limiter: RateLimiter = {
      allow: async (ip) => {
        seen.push(ip);
        return false;
      },
    };
    const llm = fakeLlm(answer("{}"));
    const result = await call(
      post({ text: EXAMPLE_INPUT }, { "x-forwarded-for": "203.0.113.7, 10.0.0.1" }),
      deps({ limiter, llm: llm.llm }),
    );
    expect(result).toEqual({ status: 429, body: { ok: false, reason: "rate_limited" } });
    expect(seen).toEqual(["203.0.113.7"]);
    expect(llm.calls).toHaveLength(0);
  });

  it("returns cap_reached when today's counter plus the estimate would pass the cap", async () => {
    const spend = memorySpendCounter();
    await spend.add(spendKey(NOW), 1.9999);
    const llm = fakeLlm(answer("{}"));
    const result = await call(post({ text: EXAMPLE_INPUT }), deps({ spend, llm: llm.llm }));
    expect(result).toEqual({ status: 503, body: { ok: false, reason: "cap_reached" } });
    expect(llm.calls).toHaveLength(0);
    expect(await spend.add(spendKey(NOW), 0)).toBeCloseTo(1.9999, 10); // reservation given back
  });

  it("returns timeout when the LLM doesn't answer in time, and keeps the estimate counted", async () => {
    const spend = memorySpendCounter();
    let aborted = false;
    const llm = fakeLlm(
      (signal) =>
        new Promise<LlmResult>(() => {
          signal.addEventListener("abort", () => (aborted = true));
        }),
    );
    const result = await call(post({ text: EXAMPLE_INPUT }), deps({ spend, llm: llm.llm }));
    expect(result).toEqual({ status: 504, body: { ok: false, reason: "timeout" } });
    expect(aborted).toBe(true);
    expect(await spend.add(spendKey(NOW), 0)).toBeGreaterThan(0);
  });

  it("returns llm_error when the provider throws, without leaking its message", async () => {
    const llm = fakeLlm(async () => {
      throw new Error("401 API key invalid: AIza-secret");
    });
    const { status, body } = await call(post({ text: EXAMPLE_INPUT }), deps({ llm: llm.llm }));
    expect(status).toBe(502);
    expect(body).toEqual({ ok: false, reason: "llm_error" });
  });

  it("returns invalid_output for output that fails the schema", async () => {
    for (const output of [
      "not json at all",
      JSON.stringify({ lines: [{ ...EXAMPLE_OUTPUT.lines[0], modelId: "gpt-4" }] }),
      JSON.stringify({ lines: [] }),
    ]) {
      const llm = fakeLlm(answer(output));
      expect(await call(post({ text: EXAMPLE_INPUT }), deps({ llm: llm.llm }))).toEqual({
        status: 502,
        body: { ok: false, reason: "invalid_output" },
      });
    }
  });

  it("records the actual cost from usage after a successful call", async () => {
    const spend = memorySpendCounter();
    const llm = fakeLlm(
      answer(JSON.stringify(EXAMPLE_OUTPUT), { inputTokens: 3000, outputTokens: 400 }),
    );
    await call(post({ text: EXAMPLE_INPUT }), deps({ spend, llm: llm.llm }));
    expect(await spend.add(spendKey(NOW), 0)).toBeCloseTo((3000 * 0.3 + 400 * 2.5) / 1e6, 12);
  });

  it("in development, logs the provider's status and message with the key redacted; the browser gets only the reason", async () => {
    const key = "AIzaSyTESTKEY-not-a-real-key-123456789";
    const failing = fakeLlm(async () => {
      throw Object.assign(new Error(`API key ${key} rejected: model not found`), { status: 404 });
    });
    const logs: string[] = [];
    const { status, body } = await call(
      post({ text: EXAMPLE_INPUT }),
      deps({ llm: failing.llm, debug: true, secrets: [key], log: (m) => logs.push(m) }),
    );
    expect(status).toBe(502);
    expect(body).toEqual({ ok: false, reason: "llm_error" });
    const detail = logs.find((m) => m.startsWith("intake [dev]:"));
    expect(detail).toContain("status 404: API key [redacted] rejected: model not found");
    expect(logs.join("\n")).not.toContain(key);
  });

  it("outside development, logs no provider details", async () => {
    const failing = fakeLlm(async () => {
      throw Object.assign(new Error("quota exceeded"), { status: 429 });
    });
    const logs: string[] = [];
    await call(post({ text: EXAMPLE_INPUT }), deps({ llm: failing.llm, log: (m) => logs.push(m) }));
    expect(logs).toEqual(["intake: provider error"]);
  });

  it("in development, logs why output was invalid (finish reason and issues, not the output)", async () => {
    const llm = fakeLlm(async () => ({
      output: '{"lines": [{"provider": "openai", "modelId": "gpt-6.2',
      finishReason: "MAX_TOKENS",
    }));
    const logs: string[] = [];
    await call(
      post({ text: EXAMPLE_INPUT }),
      deps({ llm: llm.llm, debug: true, log: (m) => logs.push(m) }),
    );
    expect(logs).toContain("intake [dev]: finishReason=MAX_TOKENS; Output is not valid JSON");
  });

  it("fails closed when the limiter or counter is unreachable", async () => {
    const broken: SpendCounter = {
      add: async () => {
        throw new Error("redis down");
      },
    };
    const llm = fakeLlm(answer("{}"));
    expect(
      await call(post({ text: EXAMPLE_INPUT }), deps({ spend: broken, llm: llm.llm })),
    ).toEqual({ status: 503, body: { ok: false, reason: "disabled" } });
    expect(llm.calls).toHaveLength(0);
  });
});
