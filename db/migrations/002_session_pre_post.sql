-- Additive migration: 2-phase Pre/Post dialysis session columns and default persistent schedules.
-- Strictly non-destructive: preserves all existing rows and data.

alter table public.dialysis_sessions
  add column if not exists status text not null default 'completed'
    check (status in ('in_progress', 'completed')),
  add column if not exists end_time text,
  add column if not exists pulse_pre integer,
  add column if not exists pulse_post integer,
  add column if not exists access_check_pre text not null default '',
  add column if not exists access_check_post text not null default '',
  add column if not exists pre_symptoms text not null default '',
  add column if not exists interventions text not null default '';

update public.dialysis_sessions
   set status = 'in_progress'
 where post_weight_kg is null
   and status = 'completed';

update public.patients
   set schedule = 'Isnin, Rabu, Jumaat'
 where btrim(coalesce(schedule, '')) = '';

update public.accounts
   set schedule = 'Isnin, Rabu, Jumaat'
 where role = 'pesakit'
   and btrim(coalesce(schedule, '')) = '';
