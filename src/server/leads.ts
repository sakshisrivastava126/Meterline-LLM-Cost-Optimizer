import "server-only";
import { Resend } from "resend";
import type { LeadStore, Mailer } from "@/leads/store";
import { getSupabase } from "./supabase";

/**
 * Writes to the `leads` table with the secret key. Lead data is NEVER exposed on /r/[id] or any
 * public page: nothing that renders a page reads this table.
 */
export function supabaseLeadStore(): LeadStore {
  const db = getSupabase();
  return {
    async insert(lead) {
      const { error } = await db.from("leads").insert({
        email: lead.email,
        company: lead.company,
        role: lead.role,
        spend_band: lead.spendBand,
        report_id: lead.reportId,
        kind: lead.kind,
      });
      // The code only: Postgres messages can echo the values (the email address).
      if (error) throw new Error(`leads insert failed (${error.code})`);
    },
  };
}

/** Resend's shared test sender; set RESEND_FROM once a domain is verified in Resend. */
export const DEFAULT_FROM = "onboarding@resend.dev";

/** null without RESEND_API_KEY: leads are still stored, the response says emailSent false. */
export function resendMailer(env: NodeJS.ProcessEnv = process.env): Mailer | null {
  const key = env.RESEND_API_KEY;
  if (!key) return null;
  const resend = new Resend(key);
  const from = env.RESEND_FROM?.trim() || DEFAULT_FROM;
  return {
    async send(message) {
      // The SDK returns errors rather than throwing them.
      const { error } = await resend.emails.send({ from, ...message });
      // Name and status only: Resend's messages can contain email addresses.
      if (error) throw new Error(`resend ${error.name} (${error.statusCode ?? "no status"})`);
    },
  };
}
