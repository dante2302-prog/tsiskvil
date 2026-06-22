GRANT SELECT ON public.feature_definitions TO authenticated, anon;
GRANT ALL ON public.feature_definitions TO service_role;
GRANT SELECT ON public.feature_packages TO authenticated, anon;
GRANT ALL ON public.feature_packages TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_features TO authenticated;
GRANT ALL ON public.company_features TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_packages TO authenticated;
GRANT ALL ON public.company_packages TO service_role;