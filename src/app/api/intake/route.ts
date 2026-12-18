import { intakeDepsFromEnv } from "@/intake/deps";
import { describeError } from "@/intake/debug";
import { handleIntake } from "@/intake/handle";

/**
 * POST /api/intake: plain-English text in, validated workload lines out. The LLM only extracts;
 * all cost math stays in the deterministic engine in the browser. Logic lives in handleIntake so it
 * can be tested with fakes; this file only wires in the real services from the environment.
 * POST route handlers are never cached, so this always runs per request.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    return await handleIntake(request, intakeDepsFromEnv());
  } catch (error) {
    // Unexpected wiring error: still answer in the documented shape, without details.
    console.warn("intake: unexpected error");
    if (process.env.NODE_ENV === "development") {
      const key = process.env.LLM_API_KEY;
      console.warn(`intake [dev]: ${describeError(error, key ? [key] : [])}`);
    }
    return Response.json({ ok: false, reason: "disabled" }, { status: 503 });
  }
}
