-- Pengurusan Pesakit Dialisis
-- Skema PostgreSQL 16 tulen (self-hosted di Coolify VPS)

create extension if not exists pgcrypto;

create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  password_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists users_email_lower_idx
  on public.users (lower(email));

create table if not exists public.user_sessions (
  token_hash text primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists user_sessions_user_idx
  on public.user_sessions (user_id);
create index if not exists user_sessions_expires_idx
  on public.user_sessions (expires_at);

create table if not exists public.centres (
  id text primary key,
  name text not null,
  city text not null,
  state text not null,
  phone text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id text primary key,
  full_name text not null,
  mrn text not null unique,
  sex text not null check (sex in ('lelaki', 'perempuan')),
  date_of_birth date not null,
  phone text not null default '',
  centre_id text not null references public.centres (id),
  dry_weight_kg numeric not null check (dry_weight_kg > 0),
  access_type text not null check (access_type in ('fistula', 'graft', 'kateter')),
  access_site text not null default '',
  schedule text not null default '',
  diagnosis text not null default '',
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists patients_centre_idx
  on public.patients (centre_id);

create table if not exists public.accounts (
  user_id uuid primary key references public.users (id) on delete cascade,
  role text not null check (role in ('super_admin', 'pesakit')),
  status text not null check (status in ('menunggu', 'lulus', 'tolak')),
  full_name text not null,
  email text not null,
  phone text not null default '',
  sex text check (sex is null or sex in ('lelaki', 'perempuan')),
  date_of_birth date,
  centre_id text references public.centres (id),
  dry_weight_kg numeric check (dry_weight_kg is null or dry_weight_kg > 0),
  access_type text check (access_type is null or access_type in ('fistula', 'graft', 'kateter')),
  access_site text not null default '',
  schedule text not null default '',
  diagnosis text not null default '',
  patient_id text references public.patients (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists accounts_single_super_admin_idx
  on public.accounts ((true))
  where role = 'super_admin';

create unique index if not exists accounts_unique_patient_idx
  on public.accounts (patient_id)
  where patient_id is not null;

create index if not exists accounts_status_idx
  on public.accounts (status, role);

create table if not exists public.admin_audits (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.users (id) on delete cascade,
  action text not null,
  target_user uuid,
  created_at timestamptz not null default now()
);

create index if not exists admin_audits_actor_idx
  on public.admin_audits (actor_id, created_at desc);

create table if not exists public.dialysis_sessions (
  id text primary key,
  patient_id text not null references public.patients (id) on delete cascade,
  centre_id text not null references public.centres (id),
  session_date date not null,
  arrival_weight_kg numeric not null check (arrival_weight_kg > 0),
  post_weight_kg numeric check (post_weight_kg is null or post_weight_kg > 0),
  dry_weight_kg numeric not null check (dry_weight_kg > 0),
  duration_min integer not null check (duration_min > 0),
  systolic_pre integer,
  diastolic_pre integer,
  systolic_post integer,
  diastolic_post integer,
  notes text not null default '',
  session_time text,
  prescribed_duration_min integer,
  machine_uf_ml numeric,
  uf_target_l numeric,
  symptoms text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (patient_id, session_date)
);

create index if not exists sessions_patient_date_idx
  on public.dialysis_sessions (patient_id, session_date desc);

create table if not exists public.blood_records (
  id text primary key,
  patient_id text not null references public.patients (id) on delete cascade,
  taken_on date not null,
  hemoglobin numeric,
  urea_pre numeric,
  urea_post numeric,
  creatinine numeric,
  potassium numeric,
  phosphate numeric,
  calcium numeric,
  sodium numeric,
  albumin numeric,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists labs_patient_date_idx
  on public.blood_records (patient_id, taken_on desc);

create table if not exists public.health_documents (
  id text primary key,
  patient_id text not null references public.patients (id) on delete cascade,
  report_date date,
  uploaded_at timestamptz not null default now(),
  file_name text not null,
  mime text not null,
  byte_size integer not null,
  sha256 text not null,
  storage_path text,
  processing_status text not null,
  extraction_status text not null,
  review_status text not null,
  note text not null default '',
  diagnostic jsonb
);

create index if not exists health_documents_patient_uploaded_idx
  on public.health_documents (patient_id, uploaded_at desc);

create index if not exists health_documents_patient_sha_idx
  on public.health_documents (patient_id, sha256);

create table if not exists public.lab_observations (
  id text primary key,
  patient_id text not null references public.patients (id) on delete cascade,
  document_id text references public.health_documents (id) on delete set null,
  taken_on date,
  original_name text not null,
  standard_key text,
  value_numeric double precision,
  unit text,
  ref_text text,
  abnormal_flag text,
  specimen text,
  uncertain boolean not null default false,
  snippet text not null default '',
  status text not null,
  source text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lab_observations_patient_date_idx
  on public.lab_observations (patient_id, taken_on desc);

create index if not exists lab_observations_document_idx
  on public.lab_observations (document_id);

create table if not exists public.lab_observation_audits (
  id text primary key,
  observation_id text not null,
  patient_id text not null references public.patients (id) on delete cascade,
  previous_value text,
  previous_unit text,
  next_value text,
  next_unit text,
  changed_at timestamptz not null default now()
);

create index if not exists lab_observation_audits_patient_idx
  on public.lab_observation_audits (patient_id, changed_at desc);

create index if not exists lab_observation_audits_obs_idx
  on public.lab_observation_audits (observation_id);

create table if not exists public.lab_analyses (
  id text primary key,
  patient_id text not null references public.patients (id) on delete cascade,
  document_id text,
  created_at timestamptz not null default now(),
  version text not null,
  summary text not null,
  safety jsonb not null default '[]'::jsonb,
  parameter_keys jsonb not null default '[]'::jsonb,
  body jsonb not null
);

create index if not exists lab_analyses_patient_created_idx
  on public.lab_analyses (patient_id, created_at desc);
