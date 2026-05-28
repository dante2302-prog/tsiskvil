
-- Changelog releases table
CREATE TABLE public.changelog_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text NOT NULL,
  title text NOT NULL,
  highlights text,
  release_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now(),
  created_by uuid
);

-- Changelog items table
CREATE TABLE public.changelog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  release_id uuid REFERENCES public.changelog_releases(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL DEFAULT 'feature',
  text text NOT NULL,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE public.changelog_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.changelog_items ENABLE ROW LEVEL SECURITY;

-- Everyone can read changelog
CREATE POLICY "Anyone can view changelog releases"
ON public.changelog_releases FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Anyone can view changelog items"
ON public.changelog_items FOR SELECT TO authenticated
USING (true);

-- Only admin can manage
CREATE POLICY "Admin can insert changelog releases"
ON public.changelog_releases FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin can update changelog releases"
ON public.changelog_releases FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin can delete changelog releases"
ON public.changelog_releases FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin can insert changelog items"
ON public.changelog_items FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin can update changelog items"
ON public.changelog_items FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));

CREATE POLICY "Admin can delete changelog items"
ON public.changelog_items FOR DELETE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'hr_manager'::app_role));
