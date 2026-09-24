grant execute on function public.run_workflow_impl(uuid) to service_role;
grant execute on function public.run_workflows_impl() to service_role;
grant execute on function public.workflow_tpl(text, jsonb) to service_role;