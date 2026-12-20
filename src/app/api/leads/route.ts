import { handleLead } from "@/leads/handle";
import { leadDepsFromEnv } from "@/server/leadDeps";
import { SupabaseNotConfiguredError } from "@/server/supabase";

/**
 * POST /api/leads: email capture after results (save report, Meterline call, price-drop alert).
 * Logic and order of checks live in handleLead; this file wires in the real services.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    return await handleLead(request, leadDepsFromEnv());
  } catch (error) {
    console.warn(
      error instanceof SupabaseNotConfiguredError ? error.message : "leads: unexpected error",
    );
    return Response.json({ ok: false, reason: "disabled" }, { status: 503 });
  }
}
