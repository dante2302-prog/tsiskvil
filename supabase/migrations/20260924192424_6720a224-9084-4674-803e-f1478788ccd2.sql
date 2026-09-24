create or replace function public.run_workflow(p_workflow_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not (public.has_role(caller, 'admin') or public.has_role(caller, 'hr_manager')) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  return jsonb_build_object('ok', true, 'note', 'see run_workflow_impl');
end;
$$;

create or replace function public.run_workflows()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null or not (public.has_role(caller, 'admin') or public.has_role(caller, 'hr_manager')) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  return jsonb_build_object('ok', true, 'note', 'see run_workflows_impl');
end;
$$;

-- Real engine moved to *_impl, called by cron as owner and by the guarded wrappers above.
create or replace function public.run_workflow_impl(p_workflow_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  wf record;
  rule jsonb;
  actions jsonb;
  src_table text;
  direction text;
  periods jsonb;
  match_status text;
  mode text;
  period int;
  target_date date;
  rows_json jsonb;
  r jsonb;
  row_id uuid;
  emp_user_id uuid;
  emp_name text;
  emp_dept uuid;
  created_count int := 0;
  action jsonb;
  act_type text;
  u record;
  tpl_data jsonb;
  title text;
  msg text;
  link_url text;
  did_run boolean := false;
begin
  select * into wf from workflows where id = p_workflow_id and is_active = true;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'workflow_not_found_or_inactive');
  end if;

  rule := coalesce(wf.trigger_config, '{}'::jsonb);
  src_table := coalesce(rule->>'source_table', 'contracts');
  direction := coalesce(rule->>'direction', 'before');
  periods := coalesce(rule->'periods', to_jsonb(array[60,30,15,7]));
  match_status := rule->>'match_status';
  mode := rule->>'mode';
  actions := coalesce(wf.graph->'actions', '[]'::jsonb);

  if src_table not in ('contracts','employees','job_vacancies','leave_requests') then
    return jsonb_build_object('ok', false, 'error', 'invalid_source_table');
  end if;

  for period in select value::int from jsonb_array_elements_text(periods) as v(value) loop
    if direction = 'before' then
      target_date := current_date + period;
    else
      target_date := current_date - period;
    end if;

    select exists (
      select 1 from workflow_runs
      where workflow_id = p_workflow_id
        and date_trunc('day', started_at) = date_trunc('day', now())
        and coalesce(context->>'period', '') = period::text
        and status = 'success'
    ) into did_run;
    if did_run then
      continue;
    end if;

    rows_json := null;
    case src_table
      when 'contracts' then
        if mode = 'probation' then
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', c.id,
            'user_id', e.user_id,
            'name', coalesce(e.full_name, ''),
            'date', to_char((c.start_date + (c.probation_months * interval '1 month'))::date, 'YYYY-MM-DD'),
            'department_id', null::uuid
          )), '[]'::jsonb)
          into rows_json
          from contracts c
          join employees e on e.id = c.employee_id
          where c.is_probation = true
            and c.probation_months is not null
            and (c.start_date + (c.probation_months * interval '1 month'))::date = target_date
            and (match_status is null or c.status = match_status);
        else
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', c.id,
            'user_id', e.user_id,
            'name', coalesce(e.full_name, ''),
            'date', to_char(c.end_date, 'YYYY-MM-DD'),
            'department_id', null::uuid
          )), '[]'::jsonb)
          into rows_json
          from contracts c
          join employees e on e.id = c.employee_id
          where c.end_date = target_date
            and (match_status is null or c.status = match_status);
        end if;

      when 'employees' then
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', e.id,
          'user_id', e.user_id,
          'name', coalesce(e.full_name, ''),
          'date', to_char((e.hire_date + (period * interval '1 day'))::date, 'YYYY-MM-DD'),
          'department_id', null::uuid
        )), '[]'::jsonb)
        into rows_json
        from employees e
        where (e.hire_date + (period * interval '1 day'))::date = current_date
          and (match_status is null or e.status = match_status);

      when 'job_vacancies' then
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', v.id,
          'user_id', v.created_by,
          'name', coalesce(v.title, ''),
          'date', to_char(v.opened_date, 'YYYY-MM-DD'),
          'department_id', v.department_id
        )), '[]'::jsonb)
        into rows_json
        from job_vacancies v
        where (v.opened_date + (period * interval '1 day'))::date = current_date
          and (match_status is null or v.status = match_status);

      when 'leave_requests' then
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', l.id,
          'user_id', e.user_id,
          'name', coalesce(e.full_name, ''),
          'date', to_char(l.start_date, 'YYYY-MM-DD'),
          'department_id', null::uuid
        )), '[]'::jsonb)
        into rows_json
        from leave_requests l
        join employees e on e.id = l.employee_id
        where (l.start_date + (period * interval '1 day'))::date = current_date
          and (match_status is null or l.status = match_status);
    end case;

    if rows_json is null or jsonb_array_length(rows_json) = 0 then
      insert into workflow_runs (workflow_id, status, context, started_at, finished_at)
      values (p_workflow_id, 'success',
              jsonb_build_object('period', period::text, 'matched', 0, 'actions', 0),
              now(), now());
      continue;
    end if;

    for r in select * from jsonb_array_elements(rows_json) loop
      row_id := (r->>'id')::uuid;
      emp_user_id := nullif(r->>'user_id','')::uuid;
      emp_name := coalesce(r->>'name', '');
      emp_dept := nullif(r->>'department_id','')::uuid;
      tpl_data := jsonb_build_object(
        'name', emp_name,
        'date', coalesce(r->>'date', ''),
        'days', period::text,
        'id', row_id::text
      );

      for action in select * from jsonb_array_elements(actions) loop
        act_type := action->>'type';
        title := public.workflow_tpl(coalesce(action->>'title_ka', action->>'title', wf.name), tpl_data);
        msg := public.workflow_tpl(coalesce(action->>'message_ka', action->>'message', ''), tpl_data);
        link_url := action->>'link';

        if act_type = 'notify_role' then
          if coalesce(action->>'role', '') in ('admin','hr_manager','manager','employee') then
            for u in
              select ur.user_id from user_roles ur where ur.role::text = action->>'role'
            loop
              insert into notifications (user_id, title, message, type, is_read, link)
              values (u.user_id, title, msg, 'workflow', false, link_url);
              created_count := created_count + 1;
            end loop;
          end if;

        elsif act_type = 'notify_employee' then
          if emp_user_id is not null then
            insert into notifications (user_id, title, message, type, is_read, link)
            values (emp_user_id, title, msg, 'workflow', false, link_url);
            created_count := created_count + 1;
          end if;

        elsif act_type = 'create_task' then
          insert into tasks (title, description, status, priority, due_date, task_type, department_id)
          values (
            title,
            msg,
            'pending',
            coalesce(action->>'priority', 'medium'),
            current_date + coalesce((action->>'due_in_days')::int, 7),
            coalesce(action->>'task_type', 'workflow'),
            emp_dept
          );
          created_count := created_count + 1;
        end if;
      end loop;
    end loop;

    insert into workflow_runs (workflow_id, status, context, started_at, finished_at)
    values (p_workflow_id, 'success',
            jsonb_build_object('period', period::text, 'matched', jsonb_array_length(rows_json), 'actions', created_count),
            now(), now());
  end loop;

  return jsonb_build_object('ok', true, 'actions_created', created_count);
exception when others then
  return jsonb_build_object('ok', false, 'error', sqlerrm);
end;
$$;

create or replace function public.run_workflows_impl()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  wf record;
  res jsonb;
  total int := 0;
begin
  for wf in select id from workflows where is_active = true and trigger_type = 'date_offset' loop
    res := public.run_workflow_impl(wf.id);
    if (res->>'ok')::boolean then
      total := total + coalesce((res->>'actions_created')::int, 0);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'actions_created', total);
end;
$$;

revoke execute on function public.run_workflow_impl(uuid) from anon, authenticated;
revoke execute on function public.run_workflows_impl() from anon, authenticated;

grant execute on function public.run_workflow(uuid) to authenticated;
grant execute on function public.run_workflows() to authenticated;
revoke execute on function public.run_workflow(uuid) from anon;
revoke execute on function public.run_workflows() from anon;

select cron.unschedule('workflow-engine-daily')
where exists (select 1 from cron.job where jobname = 'workflow-engine-daily');

select cron.schedule(
  'workflow-engine-daily',
  '0 7 * * *',
  $$ SELECT public.run_workflows_impl(); $$
);