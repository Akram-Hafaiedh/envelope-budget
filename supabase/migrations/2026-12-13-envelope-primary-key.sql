-- Fix for databases created with the first version of schema.sql.
-- Problem: envelopes.id alone was the primary key, so two users could not both have an envelope called "rent".
-- New databases already get the right keys from schema.sql. Run this only on one created before 2026-12-13.
-- Existing rows are kept.

alter table public.expenses drop constraint expenses_envelope_fk;
alter table public.envelopes drop constraint envelopes_user_id_id_key;
alter table public.envelopes drop constraint envelopes_pkey;
alter table public.envelopes add primary key (user_id, id);
alter table public.expenses add constraint expenses_envelope_fk
  foreign key (user_id, envelope_id) references public.envelopes (user_id, id) on delete cascade;
