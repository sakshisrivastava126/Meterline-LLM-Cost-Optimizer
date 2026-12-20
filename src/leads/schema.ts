import { z } from "zod";

/** What the visitor asked for. Matches the `kind` check constraint in 002_leads.sql. */
export const LEAD_KINDS = ["save_report", "meterline_call", "price_alert"] as const;
export type LeadKind = (typeof LEAD_KINDS)[number];

/** Monthly LLM spend bands offered in the form (optional). */
export const SPEND_BANDS = ["<$100", "$100–1k", "$1k–10k", "$10k+", "Not sure"] as const;
export type SpendBand = (typeof SPEND_BANDS)[number];

export const MAX_EMAIL = 254;
export const MAX_COMPANY = 100;
export const MAX_ROLE = 100;

/** Optional free text: trimmed, capped, and "" stored as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/** The contact fields, shared by the server and the form's client-side checks. */
export const leadFieldsSchema = z.object({
  email: z.string().trim().max(MAX_EMAIL).pipe(z.email()),
  company: optionalText(MAX_COMPANY),
  role: optionalText(MAX_ROLE),
  spendBand: z
    .enum(SPEND_BANDS)
    .or(z.literal(""))
    .optional()
    .transform((v) => (v ? v : null)),
});

export type LeadFields = z.output<typeof leadFieldsSchema>;
