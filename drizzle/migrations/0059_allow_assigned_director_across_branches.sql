DROP POLICY IF EXISTS branch_isolation ON public.contracts;
CREATE POLICY branch_isolation ON public.contracts
FOR ALL TO authenticated
USING (
  (SELECT public.has_role(auth.uid(), 'hr_manager'))
  OR (SELECT public.has_role(auth.uid(), 'admin'))
  OR branch_id = ANY (ARRAY(SELECT unnest(public.get_user_branches((SELECT auth.uid())))))
  OR employer_signer_employee_id = (SELECT public.get_current_employee_id())
)
WITH CHECK (
  (SELECT public.has_role(auth.uid(), 'hr_manager'))
  OR (SELECT public.has_role(auth.uid(), 'admin'))
  OR branch_id = ANY (ARRAY(SELECT unnest(public.get_user_branches((SELECT auth.uid())))))
  OR employer_signer_employee_id = (SELECT public.get_current_employee_id())
);