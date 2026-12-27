create table public.pulse_users (email text primary key);
create table public.pulse_days (day date primary key, at bigint not null, saved bigint not null, q jsonb, deleted boolean not null default false);
create table public.pulse_kv (k text primary key, v jsonb not null);
alter table public.pulse_users enable row level security;
alter table public.pulse_days enable row level security;
alter table public.pulse_kv enable row level security;
create function public.pulse_allowed() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.pulse_users where email = lower(auth.jwt() ->> 'email')) $$;
create policy pulse_days_rw on public.pulse_days for all to authenticated using (public.pulse_allowed()) with check (public.pulse_allowed());
create policy pulse_kv_rw on public.pulse_kv for all to authenticated using (public.pulse_allowed()) with check (public.pulse_allowed());
grant select, insert, update, delete on public.pulse_days, public.pulse_kv to authenticated;
-- change these two emails, keep them in lowercase
insert into public.pulse_users values ('you@example.com'), ('bhai@example.com');
