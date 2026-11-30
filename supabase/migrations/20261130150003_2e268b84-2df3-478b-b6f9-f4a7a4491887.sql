create table public.fix_1a_logs (
  id uuid primary key default gen_random_uuid(),
  event_type text not null check (event_type in ('check','fix')),
  pnr text,
  status text not null check (status in ('ok','error','started','failed')),
  http_status integer,
  message text,
  response jsonb,
  triggered_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index idx_fix_1a_logs_type_created on public.fix_1a_logs (event_type, created_at desc);

revoke all on public.fix_1a_logs from anon, public;
grant select, insert on public.fix_1a_logs to authenticated;
grant update (status, http_status, message, response) on public.fix_1a_logs to authenticated;
grant all on public.fix_1a_logs to service_role;

alter table public.fix_1a_logs enable row level security;

create policy "Admins read fix 1a logs" on public.fix_1a_logs
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'));

create policy "Admins insert own check logs" on public.fix_1a_logs
  for insert to authenticated
  with check (event_type = 'check' and triggered_by = auth.uid() and public.has_role(auth.uid(), 'admin'));

create policy "Admins update own fix logs" on public.fix_1a_logs
  for update to authenticated
  using (event_type = 'fix' and triggered_by = auth.uid() and public.has_role(auth.uid(), 'admin'))
  with check (event_type = 'fix' and triggered_by = auth.uid() and public.has_role(auth.uid(), 'admin'));

create or replace function public.start_fix_1a()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_last timestamptz;
  v_remaining numeric;
  v_id uuid;
begin
  if v_uid is null or not public.has_role(v_uid, 'admin') then
    raise exception 'forbidden';
  end if;

  perform pg_advisory_xact_lock(hashtext('fix_1a'));

  select max(created_at) into v_last
  from public.fix_1a_logs
  where event_type = 'fix' and status = 'started';

  if v_last is not null and v_last > now() - interval '5 minutes' then
    v_remaining := ceil(300 - extract(epoch from (now() - v_last)));
    return jsonb_build_object('allowed', false, 'remaining_seconds', greatest(1, v_remaining)::int);
  end if;

  insert into public.fix_1a_logs (event_type, status, triggered_by)
  values ('fix', 'started', v_uid)
  returning id into v_id;

  return jsonb_build_object('allowed', true, 'log_id', v_id);
end;
$$;

create or replace function public.get_fix_1a_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_check record;
  v_fix timestamptz;
  v_remaining int := 0;
begin
  if v_uid is null or not public.has_role(v_uid, 'admin') then
    raise exception 'forbidden';
  end if;

  select created_at, status into v_check
  from public.fix_1a_logs
  where event_type = 'check'
  order by created_at desc
  limit 1;

  select max(created_at) into v_fix
  from public.fix_1a_logs
  where event_type = 'fix' and status = 'started';

  if v_fix is not null and v_fix > now() - interval '5 minutes' then
    v_remaining := greatest(0, ceil(300 - extract(epoch from (now() - v_fix))))::int;
  end if;

  return jsonb_build_object(
    'last_check_at', v_check.created_at,
    'last_check_status', v_check.status,
    'last_fix_at', v_fix,
    'cooldown_remaining_seconds', v_remaining
  );
end;
$$;

revoke all on function public.start_fix_1a() from public, anon;
revoke all on function public.get_fix_1a_state() from public, anon;
grant execute on function public.start_fix_1a() to authenticated, service_role;
grant execute on function public.get_fix_1a_state() to authenticated, service_role;