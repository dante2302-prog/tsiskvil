
-- ============================================
-- 1. BRANCHES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT,
  code TEXT NOT NULL UNIQUE,
  city TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  manager_id UUID,
  timezone TEXT NOT NULL DEFAULT 'Asia/Tbilisi',
  currency TEXT NOT NULL DEFAULT 'GEL',
  logo_url TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS branches_only_one_primary 
  ON public.branches (is_primary) WHERE is_primary = true;

GRANT SELECT ON public.branches TO authenticated;
GRANT ALL ON public.branches TO service_role;

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active branches"
  ON public.branches FOR SELECT
  TO authenticated
  USING (is_active = true OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins can insert branches"
  ON public.branches FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update branches"
  ON public.branches FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete branches"
  ON public.branches FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_branches_updated_at
  BEFORE UPDATE ON public.branches
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 2. USER_BRANCH_ACCESS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.user_branch_access (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  access_level TEXT NOT NULL DEFAULT 'view' CHECK (access_level IN ('view', 'manage')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, branch_id)
);

CREATE INDEX IF NOT EXISTS idx_user_branch_access_user ON public.user_branch_access(user_id);
CREATE INDEX IF NOT EXISTS idx_user_branch_access_branch ON public.user_branch_access(branch_id);

GRANT SELECT ON public.user_branch_access TO authenticated;
GRANT ALL ON public.user_branch_access TO service_role;

ALTER TABLE public.user_branch_access ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own branch access"
  ON public.user_branch_access FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admins manage branch access"
  ON public.user_branch_access FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- ============================================
-- 3. HELPER FUNCTIONS (Security Definer)
-- ============================================
CREATE OR REPLACE FUNCTION public.get_user_branches(_user_id UUID)
RETURNS UUID[]
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(branch_id), ARRAY[]::UUID[])
  FROM public.user_branch_access
  WHERE user_id = _user_id;
$$;

CREATE OR REPLACE FUNCTION public.get_user_primary_branch(_user_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT branch_id FROM public.user_branch_access
  WHERE user_id = _user_id AND is_primary = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.user_has_branch_access(_user_id UUID, _branch_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    has_role(_user_id, 'admin'::app_role)
    OR EXISTS (
      SELECT 1 FROM public.user_branch_access
      WHERE user_id = _user_id AND branch_id = _branch_id
    );
$$;

CREATE OR REPLACE FUNCTION public.get_default_branch_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.branches
  WHERE is_primary = true AND is_active = true
  LIMIT 1;
$$;

-- ============================================
-- 4. BOOTSTRAP — Create default "Main Office" branch
-- ============================================
INSERT INTO public.branches (name, name_en, code, city, is_primary, is_active, description)
SELECT 'მთავარი ოფისი', 'Head Office', 'HQ', 'თბილისი', true, true, 'მთავარი ფილიალი'
WHERE NOT EXISTS (SELECT 1 FROM public.branches WHERE is_primary = true);

-- ============================================
-- 5. BOOTSTRAP — Assign all existing users to primary branch
-- ============================================
INSERT INTO public.user_branch_access (user_id, branch_id, is_primary, access_level)
SELECT DISTINCT e.user_id, public.get_default_branch_id(), true, 'manage'
FROM public.employees e
WHERE e.user_id IS NOT NULL
ON CONFLICT (user_id, branch_id) DO NOTHING;
