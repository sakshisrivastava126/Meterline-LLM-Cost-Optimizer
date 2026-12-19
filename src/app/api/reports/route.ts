import { handleSaveReport } from "@/reports/handle";
import { saveDepsFromEnv } from "@/server/saveDeps";
import { SupabaseNotConfiguredError } from "@/server/supabase";

/**
 * POST /api/reports: `{ lines }` in, `{ ok, id, url }` out. The report is recomputed on the server
 * (see handleSaveReport). POST route handlers are never cached.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    return await handleSaveReport(request, saveDepsFromEnv());
  } catch (error) {
    // Wiring errors (e.g. Supabase env vars missing): fail closed, details in the server log only.
    console.warn(
      error instanceof SupabaseNotConfiguredError ? error.message : "reports: unexpected error",
    );
    return Response.json({ ok: false, reason: "disabled" }, { status: 503 });
  }
}
