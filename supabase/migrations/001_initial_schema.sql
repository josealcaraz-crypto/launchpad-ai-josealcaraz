-- LaunchPad AI — Initial Schema
-- Run this in both launchpad-dev and launchpad-prod

create table if not exists audit_logs (
  id              uuid primary key default gen_random_uuid(),
  timestamp       timestamptz not null default now(),
  actor_type      text not null,
  actor_name      text not null,
  action          text not null,
  entity_type     text,
  entity_id       text,
  payroll_run_id  uuid,
  employee_id     text,
  field_name      text,
  before_value    text,
  after_value     text,
  reason          text,
  status          text
);

create table if not exists plans (
  id                    uuid primary key default gen_random_uuid(),
  company_name          text,
  ein                   text,
  plan_name             text,
  plan_effective_date   date,
  eligibility_age       int,
  eligibility_service   text,
  entry_dates           text,
  auto_enrollment       boolean,
  auto_enrollment_rate  numeric,
  auto_escalation       boolean,
  auto_escalation_cap   numeric,
  employer_match        text,
  max_match_pct         numeric,
  vesting_schedule      text,
  safe_harbor           boolean,
  roth_available        boolean,
  loans_allowed         boolean,
  loan_max_outstanding  int,
  loan_max_amount       numeric,
  payroll_provider      text,
  pay_frequency         text,
  raw_extracted         jsonb,
  created_at            timestamptz default now(),
  updated_at            timestamptz default now()
);

create table if not exists participants (
  id                uuid primary key default gen_random_uuid(),
  employee_id       text unique not null,
  first_name        text,
  last_name         text,
  email             text,
  date_of_birth     date,
  hire_date         date,
  termination_date  date,
  employment_status text,
  eligible          boolean,
  enrollment_status text,
  deferral_pct      numeric,
  deferral_type     text,
  ytd_contributions numeric,
  created_at        timestamptz default now(),
  updated_at        timestamptz default now()
);

create table if not exists payroll_runs (
  id            uuid primary key default gen_random_uuid(),
  run_number    int not null,
  pay_date      date,
  file_name     text,
  status        text default 'uploaded',
  record_count  int,
  error_count   int,
  created_at    timestamptz default now()
);

create table if not exists payroll_mappings (
  id            uuid primary key default gen_random_uuid(),
  source_column text not null,
  mapped_to     text not null,
  confidence    text,
  approved      boolean default false,
  approved_by   text,
  approved_at   timestamptz,
  created_at    timestamptz default now()
);

create table if not exists payroll_records (
  id                  uuid primary key default gen_random_uuid(),
  payroll_run_id      uuid references payroll_runs(id) not null,
  employee_id         text,
  employee_name       text,
  gross_compensation  numeric,
  pre_tax_contrib     numeric,
  roth_contrib        numeric,
  employer_match      numeric,
  loan_repayment      numeric,
  pay_date            date,
  employment_status   text,
  raw_row             jsonb,
  created_at          timestamptz default now()
);

create table if not exists reconciliation_issues (
  id              uuid primary key default gen_random_uuid(),
  payroll_run_id  uuid references payroll_runs(id),
  employee_id     text,
  issue_type      text,
  severity        text default 'error',
  field_name      text,
  detected_value  text,
  expected_value  text,
  explanation     text,
  status          text default 'open',
  created_at      timestamptz default now()
);

create table if not exists suggested_fixes (
  id                  uuid primary key default gen_random_uuid(),
  issue_id            uuid references reconciliation_issues(id),
  fix_description     text,
  field_name          text,
  current_value       text,
  proposed_value      text,
  requires_approval   boolean default true,
  approved            boolean,
  approved_by         text,
  approved_at         timestamptz,
  applied_at          timestamptz,
  created_at          timestamptz default now()
);

create table if not exists chat_messages (
  id          uuid primary key default gen_random_uuid(),
  role        text not null,
  content     text not null,
  tools_used  jsonb,
  created_at  timestamptz default now()
);
