revoke execute on function public.run_workflow(uuid) from public;
revoke execute on function public.run_workflows() from public;
revoke execute on function public.run_workflow_impl(uuid) from public;
revoke execute on function public.run_workflows_impl() from public;
revoke execute on function public.workflow_tpl(text, jsonb) from public, anon;
grant execute on function public.run_workflow(uuid) to authenticated;
grant execute on function public.run_workflows() to authenticated;