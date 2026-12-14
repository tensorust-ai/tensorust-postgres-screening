-- Vendors (or customers, counterparties) with their restricted-party screening result.
-- Works on any Postgres: Supabase, Neon, RDS, local.
create table if not exists vendors (
  id              bigint generated always as identity primary key,
  name            text not null,
  country         text,                      -- ISO 3166-1 alpha-2, optional
  screen_decision text check (screen_decision in ('hit', 'review', 'clear')),
  screen_reasons  jsonb,
  screened_at     timestamptz,
  created_at      timestamptz not null default now()
);

-- Rows that still need screening (new, or not rescreened in 30 days).
create index if not exists vendors_unscreened on vendors (screened_at nulls first);

-- Vendors a person needs to look at.
create or replace view vendors_needing_review as
  select id, name, country, screen_decision, screen_reasons, screened_at
  from vendors
  where screen_decision in ('hit', 'review');
