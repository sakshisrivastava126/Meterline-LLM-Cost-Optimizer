import { describe, expect, it } from "vitest";
import { MODELS } from "@/data/pricing";
import { DEFAULT_ASSUMPTIONS } from "@/engine/assumptions";
import { defaultContext } from "@/engine/defaultContext";
import { calculateReport } from "@/engine/engine";
import type { Report, WorkloadLine } from "@/engine/types";
import type { RateLimiter } from "@/intake/limits";
import { REPORT_COLUMNS } from "@/reports/row";
import type { NewReport, ReportStore, StoredReport } from "@/reports/store";
import { buildLeadEmail } from "./email";
import { handleLead, type LeadDeps } from "./handle";
import { LEAD_KINDS } from "./schema";
import type { EmailMessage, Mailer, NewLead } from "./store";

const sol = MODELS.find((m) => m.id === "gpt-6.2-sol");
if (!sol) throw new Error("fixture model missing from pricing data");

const line: WorkloadLine = {
  id: "client-id",
  provider: sol.provider,
  modelId: sol.id,
  requestsPerMonth: 150_000,
  avgInputTokens: 1200,
  avgOutputTokens: 40,
  taskType: "classification_extraction",
  quality: "cheapest",
  repeatedPrefixShare: 0.5,
  deferrableShare: 1,
};

function fakes(mailerFails = false) {
  const reports: NewReport[] = [];
  const leads: NewLead[] = [];
  const sent: EmailMessage[] = [];
  const reportStore: ReportStore = {
    async insert(r) {
      reports.push(r);
      return "ok";
    },
  };
  const mailer: Mailer = {
    async send(m) {
      if (mailerFails) throw new Error("resend validation_error (422)");
      sent.push(m);
    },
  };
  const deps: LeadDeps = {
    leads: { insert: async (l) => void leads.push(l) },
    reports: reportStore,
    limiter: { allow: async () => true },
    mailer,
    loadReport: async (id) => {
      const r = reports.find((x) => x.id === id);
      return r ? ({ ...r, createdAt: "2026-12-20T00:00:00Z" } satisfies StoredReport) : null;
    },
    ctx: defaultContext,
    newId: () => "reportid0001",
    engineVersion: "engine-test",
    pricingCheckedOn: "2026-12-16",
    siteUrl: "https://example.test",
    emailTimeoutMs: 1000,
    log: () => {},
  };
  return { deps, reports, leads, sent };
}

const post = (body: unknown) =>
  new Request("https://example.test/api/leads", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
    body: JSON.stringify(body),
  });

const valid = {
  email: "  ada@example.com ",
  company: "Example Ltd",
  role: "CTO",
  spendBand: "$1k–10k",
  kind: "save_report",
  lines: [line],
};

describe("POST /api/leads", () => {
  it("saves the report, stores the lead and sends the email", async () => {
    const { deps, reports, leads, sent } = fakes();
    const res = await handleLead(post(valid), deps);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      ok: true,
      emailSent: true,
      url: "https://example.test/r/reportid0001",
    });
    expect(reports).toHaveLength(1);
    expect(leads).toEqual([
      {
        email: "ada@example.com",
        company: "Example Ltd",
        role: "CTO",
        spendBand: "$1k–10k",
        reportId: "reportid0001",
        kind: "save_report",
      },
    ]);
    expect(sent[0]?.to).toBe("ada@example.com");
    expect(sent[0]?.text).toContain("https://example.test/r/reportid0001");
  });

  it("reuses a report the visitor already saved instead of saving another", async () => {
    const { deps, reports, leads } = fakes();
    await handleLead(post({ lines: [line], email: "a@example.com", kind: "save_report" }), deps);
    const res = await handleLead(
      post({ email: "a@example.com", kind: "price_alert", reportId: "reportid0001" }),
      deps,
    );
    expect(await res.json()).toMatchObject({
      ok: true,
      url: "https://example.test/r/reportid0001",
    });
    expect(reports).toHaveLength(1);
    expect(leads.map((l) => l.reportId)).toEqual(["reportid0001", "reportid0001"]);
  });

  it("rejects an invalid email or other bad input, storing nothing", async () => {
    const { deps, leads, reports } = fakes();
    for (const body of [
      { ...valid, email: "not-an-email" },
      { ...valid, email: `${"a".repeat(250)}@example.com` },
      { ...valid, company: "x".repeat(101) },
      { ...valid, spendBand: "lots" },
      { ...valid, kind: "newsletter" },
      { ...valid, reportId: "../etc" },
      { ...valid, reportId: "unknownid001" },
    ]) {
      const res = await handleLead(post(body), deps);
      expect(await res.json()).toEqual({ ok: false, reason: "invalid_input" });
    }
    expect(leads).toHaveLength(0);
    expect(reports).toHaveLength(0);
  });

  it("treats a filled honeypot as success but stores and sends nothing", async () => {
    const { deps, leads, reports, sent } = fakes();
    const res = await handleLead(post({ ...valid, website: "https://spam.example" }), deps);
    expect(await res.json()).toMatchObject({ ok: true });
    expect(leads).toHaveLength(0);
    expect(reports).toHaveLength(0);
    expect(sent).toHaveLength(0);
  });

  it("answers rate_limited when the per-IP limit is used up", async () => {
    const { deps, leads } = fakes();
    const limiter: RateLimiter = { allow: async () => false };
    const res = await handleLead(post(valid), { ...deps, limiter });
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, reason: "rate_limited" });
    expect(leads).toHaveLength(0);
  });

  it("keeps the lead and report when the email fails, and still returns the link", async () => {
    const { deps, leads, reports } = fakes(true);
    const res = await handleLead(post(valid), deps);
    expect(await res.json()).toEqual({
      ok: true,
      emailSent: false,
      url: "https://example.test/r/reportid0001",
    });
    expect(leads).toHaveLength(1);
    expect(reports).toHaveLength(1);
  });

  it("never puts the email, company or role into the public report data", async () => {
    const { deps, reports } = fakes();
    await handleLead(post(valid), deps);
    const stored = JSON.stringify(reports);
    for (const secret of ["ada@example.com", "Example Ltd", "CTO"]) {
      expect(stored).not.toContain(secret);
    }
    expect(reports[0]?.report).toEqual(
      calculateReport([{ ...line, id: "line-1" }], defaultContext),
    );
    // The public page selects these columns from `reports`; none is contact data.
    expect(REPORT_COLUMNS).not.toMatch(/email|company|role/);
  });
});

describe("buildLeadEmail", () => {
  const report: Report = {
    lines: [],
    totals: {
      currentMonthly: 2820,
      optimisedMonthly: 368.4,
      selfServeMonthlySavings: 2359.5,
      committedMonthlySavings: 92.1,
      monthlySavings: 2451.6,
      annualSavings: 29419.2,
      selfServeAnnualSavings: 28314,
      savingsByLever: { downgrade: 2349, routing: 0, caching: 0, batch: 10.5, committed: 92.1 },
    },
    flags: { alreadyEfficient: false, highSavings: true },
    assumptions: DEFAULT_ASSUMPTIONS,
  };
  const url = "https://example.test/r/reportid0001";
  const expected = {
    save_report: "Your LLM cost report",
    meterline_call: "Thanks — Meterline will be in touch",
    price_alert: "You're on the list",
  } as const;

  for (const kind of LEAD_KINDS) {
    it(`${kind}: subject, report link in both bodies, no tracking`, () => {
      const email = buildLeadEmail({
        kind,
        reportUrl: url,
        report,
        siteUrl: "https://example.test/",
      });
      expect(email.subject).toBe(expected[kind]);
      expect(email.text).toContain(url);
      expect(email.html).toContain(`href="${url}"`);
      expect(email.html).not.toMatch(/<img/i);
    });
  }

  it("save_report includes the self-serve savings sentence; price_alert the promise", () => {
    const save = buildLeadEmail({ kind: "save_report", reportUrl: url, report, siteUrl: "x" });
    expect(save.text).toContain("You could save $2,359.50 a month ($28,314.00 a year)");
    const alert = buildLeadEmail({ kind: "price_alert", reportUrl: url, report, siteUrl: "x" });
    expect(alert.text).toContain("We'll email you if prices change for your stack.");
  });
});
