-- Fix company_features policy: add WITH CHECK for admin
DROP POLICY IF EXISTS "Admins can manage company features" ON public.company_features;
CREATE POLICY "Admins can manage company features" ON public.company_features
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Fix company_packages policy: add WITH CHECK for admin
DROP POLICY IF EXISTS "Admins can manage company packages" ON public.company_packages;
CREATE POLICY "Admins can manage company packages" ON public.company_packages
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));