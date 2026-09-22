GRANT EXECUTE ON FUNCTION public.default_branch_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_default_branch_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_primary_branch(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_branches(uuid) TO authenticated;