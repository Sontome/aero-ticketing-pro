create index if not exists idx_fix_1a_logs_triggered_by on public.fix_1a_logs (triggered_by);

drop policy "Admins read fix 1a logs" on public.fix_1a_logs;
drop policy "Admins insert own check logs" on public.fix_1a_logs;
drop policy "Admins update own fix logs" on public.fix_1a_logs;

create policy "Admins read fix 1a logs" on public.fix_1a_logs
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Admins insert own check logs" on public.fix_1a_logs
  for insert to authenticated
  with check (event_type = 'check' and triggered_by = (select auth.uid()) and (select public.has_role((select auth.uid()), 'admin')));

create policy "Admins update own fix logs" on public.fix_1a_logs
  for update to authenticated
  using (event_type = 'fix' and triggered_by = (select auth.uid()) and (select public.has_role((select auth.uid()), 'admin')))
  with check (event_type = 'fix' and triggered_by = (select auth.uid()) and (select public.has_role((select auth.uid()), 'admin')));