-- Leads: email addresses people give after seeing their results.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run (after 001_reports.sql).
--
-- Personal data lives ONLY here, never in `reports`. Nothing public reads this table: /r/[id] shows
-- the report only, never who saved it or asked about it.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (char_length(email) <= 254),
  company text null check (char_length(company) <= 100),
  role text null check (char_length(role) <= 100),
  spend_band text null check (spend_band in ('<$100', '$100–1k', '$1k–10k', '$10k+', 'Not sure')),
  report_id text null references public.reports (id),
  kind text not null check (kind in ('save_report', 'meterline_call', 'price_alert'))
);

-- Row Level Security on, with no policies: the publishable key can neither read nor write.
alter table public.leads enable row level security;
revoke all on table public.leads from anon, authenticated;

-- The server's secret key acts as service_role; this project doesn't grant table privileges by
-- default (see 001_reports.sql), so grant exactly what the app uses.
grant select, insert on table public.leads to service_role;

-- Ask the Data API (PostgREST) to reload its schema cache so the new table is reachable right away.
notify pgrst, 'reload schema';
