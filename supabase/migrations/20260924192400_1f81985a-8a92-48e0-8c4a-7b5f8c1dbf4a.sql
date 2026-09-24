-- ==========================================================
-- Workflow Engine: If → Then → Action
-- Config on existing tables (workflows.trigger_config / workflows.graph):
--   trigger_type = 'date_offset'
--   trigger_config = {
--     "source_table": "contracts",  -- contracts | employees | job_vacancies | leave_requests
--     "date_field": "end_date",      -- contracts | job_vacancies.opened_date | employees.hire_date | leave_requests.start_date
--     "direction": "before",         -- before | after
--     "periods": [60, 30, 15, 7],
--     "match_status": "active",
--     "mode": "contract_expiry" | "probation" | null
--   }
--   graph.actions = [
--     {"type":"notify_role","role":"hr_manager","title_ka":"…","message_ka":"…","link":"/employees"},
--     {"type":"notify_employee","title_ka":"…","message_ka":"…","link":"/documents"},
--     {"type":"create_task","title_ka":"…","description_ka":"…","priority":"high","due_in_days":14,"task_type":"renewal"}
--   ]
-- Placeholders: {{name}}, {{date}}, {{days}}
-- ==========================================================

create or replace function public.workflow_tpl(_tpl text, _data jsonb)
returns text
language sql
stable
set search_path = public
as $$
  select coalesce(
    (select string_agg(
      case when m.arr[1] = 'name' then coalesce(_data->>'name','')
           when m.arr[1] = 'date' then coalesce(_data->>'date','')
           when m.arr[1] = 'days' then coalesce(_data->>'days','')
           when m.arr[1] = 'id' then coalesce(_data->>'id','')
           else m.arr[1] end,
      '' order by m.ord)
     from regexp_matches(_tpl, '\{\{(name|date|days|id)\}\}', 'g') with ordinality as m(arr, ord)),
    _tpl)
$$;

create or replace function public.run_workflow(p_workflow_id uuid)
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
  src_date text;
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
  src_date := coalesce(rule->>'date_field', 'end_date');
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

    -- Same-day dedupe per (workflow, period)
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
            'department_id', v.department_id
          )), '[]'::jsonb)
          into rows_json
          from contracts c
          join employees e on e.id = c.employee_id
          left join job_vacancies v on false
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
        title := coalesce(action->>'title_ka', action->>'title', wf.name);
        msg := coalesce(action->>'message_ka', action->>'message', '');
        title := public.workflow_tpl(title, tpl_data);
        msg := public.workflow_tpl(msg, tpl_data);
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

create or replace function public.run_workflows()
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
    res := public.run_workflow(wf.id);
    if (res->>'ok')::boolean then
      total := total + coalesce((res->>'actions_created')::int, 0);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'actions_created', total);
end;
$$;

grant execute on function public.run_workflow(uuid) to authenticated;
grant execute on function public.run_workflows() to authenticated;
revoke execute on function public.run_workflow(uuid) from anon;
revoke execute on function public.run_workflows() from anon;

select cron.unschedule('workflow-engine-daily')
where exists (select 1 from cron.job where jobname = 'workflow-engine-daily');

select cron.schedule(
  'workflow-engine-daily',
  '0 7 * * *',
  $$ SELECT public.run_workflows(); $$
);

insert into workflows (name, description, trigger_type, trigger_config, graph, is_active)
select 'ხელშეკრულების ვადის შეხსენება', 'აქტიური ხელშეკრულებების ვადის დასრულებამდე 60/30/15/7 დღით ადრე შეტყობინება HR-სა და თანამშრომელს', 'date_offset',
  jsonb_build_object('source_table','contracts','date_field','end_date','direction','before','periods', to_jsonb(array[60,30,15,7]),'match_status','active'),
  jsonb_build_object('actions', jsonb_build_array(
    jsonb_build_object('type','notify_role','role','hr_manager',
      'title_ka','ხელშეკრულების ვადა იწურება',
      'message_ka','{{name}} — ხელშეკრულების ვადა იწურება {{days}} დღეში ({{date}}). შექმენი განახლების დავალება.',
      'link','/employees'),
    jsonb_build_object('type','notify_employee',
      'title_ka','ხელშეკრულების განახლება',
      'message_ka','თქვენი ხელშეკრულების ვადა იწურება {{days}} დღეში ({{date}}).',
      'link','/documents'),
    jsonb_build_object('type','create_task',
      'title_ka','განახლება: {{name}}',
      'description_ka','ხელშეკრულების განახლება — ვადა {{date}}',
      'priority','high','due_in_days',14,'task_type','renewal')
  )), true
where not exists (select 1 from workflows where name = 'ხელშეკრულების ვადის შეხსენება');

insert into workflows (name, description, trigger_type, trigger_config, graph, is_active)
select 'პრობაციის დასრულების შეხსენება', 'პრობაციული პერიოდის დასრულებამდე 30 დღით ადრე შეტყობინება HR-ს', 'date_offset',
  jsonb_build_object('source_table','contracts','date_field','start_date','direction','before','periods', to_jsonb(array[30]),'match_status','active','mode','probation'),
  jsonb_build_object('actions', jsonb_build_array(
    jsonb_build_object('type','notify_role','role','hr_manager',
      'title_ka','პრობაცია სრულდება',
      'message_ka','{{name}} — პრობაციული პერიოდი სრულდება {{days}} დღეში ({{date}}).',
      'link','/employees'),
    jsonb_build_object('type','create_task',
      'title_ka','პრობაციის შეფასება: {{name}}',
      'description_ka','პრობაციის შეფასება — დასრულება {{date}}',
      'priority','medium','due_in_days',21,'task_type','probation_review')
  )), true
where not exists (select 1 from workflows where name = 'პრობაციის დასრულების შეხსენება');

insert into workflows (name, description, trigger_type, trigger_config, graph, is_active)
select 'ვაკანსიის გაყინული კანდიდატები', 'ღია ვაკანსია, რომელზეც 7 დღეა კანდიდატი არ დარეგისტრირებულა — შეტყობინება HR-ს', 'date_offset',
  jsonb_build_object('source_table','job_vacancies','date_field','opened_date','direction','after','periods', to_jsonb(array[7]),'match_status','open'),
  jsonb_build_object('actions', jsonb_build_array(
    jsonb_build_object('type','notify_role','role','hr_manager',
      'title_ka','ვაკანსიაზე აქტივობა არ არის',
      'message_ka','ვაკანსია „{{name}}" 7 დღეა ღიაა კანდიდატების გარეშე.',
      'link','/vacancies')
  )), true
where not exists (select 1 from workflows where name = 'ვაკანსიის გაყინული კანდიდატები');