GRANT EXECUTE ON FUNCTION public.is_manager_of_employee(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_department_manager_of(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_leave_request_details(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_sensitive_employee_data(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_employee_sensitive(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_task(uuid, public.tasks) TO authenticated;
GRANT EXECUTE ON FUNCTION public.user_has_branch_access(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_employee_protected_fields(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_employee_payroll_admin(uuid, integer) TO authenticated;