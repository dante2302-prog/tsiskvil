DROP POLICY IF EXISTS "branch_isolation" ON public.employees;

CREATE POLICY "branch_isolation"
ON public.employees
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR branch_id = ANY(public.get_user_branches(auth.uid()))
)
WITH CHECK (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin'::public.app_role)
  OR branch_id = ANY(public.get_user_branches(auth.uid()))
);