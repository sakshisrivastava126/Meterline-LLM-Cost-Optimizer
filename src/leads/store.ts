import type { LeadKind, SpendBand } from "./schema";

/**
 * A lead: contact details someone gave us after seeing their results. Stored in the `leads` table
 * only, which the server reads with the secret key. Lead data is NEVER exposed on /r/[id] or any
 * other public page: the public report page reads the `reports` table only, which holds no email,
 * company or role.
 */
export type NewLead = {
  email: string;
  company: string | null;
  role: string | null;
  spendBand: SpendBand | null;
  reportId: string | null;
  kind: LeadKind;
};

export interface LeadStore {
  /** Throws on failure. */
  insert(lead: NewLead): Promise<void>;
}

export type EmailMessage = { to: string; subject: string; html: string; text: string };

export interface Mailer {
  /** Throws if the provider refuses or can't be reached. */
  send(message: EmailMessage): Promise<void>;
}
