
-- ========= Spaces =========
CREATE TABLE public.wiki_spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'BookOpen',
  color TEXT DEFAULT '#6366f1',
  sort_order INT NOT NULL DEFAULT 0,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wiki_spaces TO authenticated;
GRANT ALL ON public.wiki_spaces TO service_role;

ALTER TABLE public.wiki_spaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wiki_spaces_read_authenticated"
  ON public.wiki_spaces FOR SELECT TO authenticated USING (true);

CREATE POLICY "wiki_spaces_admin_hr_manage"
  ON public.wiki_spaces FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE TRIGGER trg_wiki_spaces_updated_at
  BEFORE UPDATE ON public.wiki_spaces
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========= Pages =========
CREATE TABLE public.wiki_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id UUID NOT NULL REFERENCES public.wiki_spaces(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.wiki_pages(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  excerpt TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  view_count INT NOT NULL DEFAULT 0,
  created_by UUID,
  updated_by UUID,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (space_id, slug)
);

CREATE INDEX idx_wiki_pages_space ON public.wiki_pages(space_id);
CREATE INDEX idx_wiki_pages_parent ON public.wiki_pages(parent_id);
CREATE INDEX idx_wiki_pages_status ON public.wiki_pages(status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wiki_pages TO authenticated;
GRANT ALL ON public.wiki_pages TO service_role;

ALTER TABLE public.wiki_pages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wiki_pages_read_published"
  ON public.wiki_pages FOR SELECT TO authenticated
  USING (
    status = 'published'
    OR created_by = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'hr_manager'::app_role)
  );

CREATE POLICY "wiki_pages_admin_hr_manage"
  ON public.wiki_pages FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

CREATE TRIGGER trg_wiki_pages_updated_at
  BEFORE UPDATE ON public.wiki_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========= Versions =========
CREATE TABLE public.wiki_page_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.wiki_pages(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  change_summary TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (page_id, version_number)
);

CREATE INDEX idx_wiki_versions_page ON public.wiki_page_versions(page_id);

GRANT SELECT, INSERT ON public.wiki_page_versions TO authenticated;
GRANT ALL ON public.wiki_page_versions TO service_role;

ALTER TABLE public.wiki_page_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wiki_versions_read"
  ON public.wiki_page_versions FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.wiki_pages p WHERE p.id = page_id
      AND (p.status = 'published'
        OR has_role(auth.uid(), 'admin'::app_role)
        OR has_role(auth.uid(), 'hr_manager'::app_role)))
  );

CREATE POLICY "wiki_versions_admin_hr_insert"
  ON public.wiki_page_versions FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'hr_manager'::app_role));

-- ========= Comments =========
CREATE TABLE public.wiki_page_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id UUID NOT NULL REFERENCES public.wiki_pages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES public.wiki_page_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_wiki_comments_page ON public.wiki_page_comments(page_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wiki_page_comments TO authenticated;
GRANT ALL ON public.wiki_page_comments TO service_role;

ALTER TABLE public.wiki_page_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wiki_comments_read"
  ON public.wiki_page_comments FOR SELECT TO authenticated USING (true);

CREATE POLICY "wiki_comments_insert_self"
  ON public.wiki_page_comments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "wiki_comments_update_own"
  ON public.wiki_page_comments FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "wiki_comments_delete_own_or_admin"
  ON public.wiki_page_comments FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER trg_wiki_comments_updated_at
  BEFORE UPDATE ON public.wiki_page_comments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ========= knowledge_base link =========
ALTER TABLE public.knowledge_base
  ADD COLUMN IF NOT EXISTS source_wiki_page_id UUID UNIQUE REFERENCES public.wiki_pages(id) ON DELETE SET NULL;

-- ========= Versioning trigger =========
CREATE OR REPLACE FUNCTION public.wiki_pages_create_version()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next INT;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.content IS NOT DISTINCT FROM NEW.content AND OLD.title IS NOT DISTINCT FROM NEW.title THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next
  FROM public.wiki_page_versions WHERE page_id = NEW.id;

  INSERT INTO public.wiki_page_versions (page_id, version_number, title, content, created_by)
  VALUES (NEW.id, v_next, NEW.title, NEW.content, COALESCE(NEW.updated_by, NEW.created_by));

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_wiki_pages_versioning
  AFTER INSERT OR UPDATE OF title, content ON public.wiki_pages
  FOR EACH ROW EXECUTE FUNCTION public.wiki_pages_create_version();

-- ========= AI sync trigger =========
CREATE OR REPLACE FUNCTION public.wiki_pages_sync_knowledge_base()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_space_key TEXT;
  v_space_name TEXT;
BEGIN
  SELECT key, name INTO v_space_key, v_space_name
  FROM public.wiki_spaces WHERE id = NEW.space_id;

  IF NEW.status = 'published' THEN
    -- upsert into knowledge_base linked via source_wiki_page_id
    IF EXISTS (SELECT 1 FROM public.knowledge_base WHERE source_wiki_page_id = NEW.id) THEN
      UPDATE public.knowledge_base
        SET title = NEW.title,
            content = NEW.content,
            category = COALESCE(v_space_key, 'general'),
            subcategory = v_space_name,
            tags = NEW.tags,
            is_active = true,
            source = 'wiki',
            updated_at = now()
        WHERE source_wiki_page_id = NEW.id;
    ELSE
      INSERT INTO public.knowledge_base
        (category, subcategory, title, content, tags, language, is_active, source, source_wiki_page_id, created_by)
      VALUES
        (COALESCE(v_space_key, 'general'), v_space_name, NEW.title, NEW.content,
         NEW.tags, 'ka', true, 'wiki', NEW.id, NEW.created_by);
    END IF;
  ELSE
    -- draft or archived: deactivate any linked entry
    UPDATE public.knowledge_base SET is_active = false, updated_at = now()
      WHERE source_wiki_page_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_wiki_pages_sync_kb
  AFTER INSERT OR UPDATE OF status, title, content, tags ON public.wiki_pages
  FOR EACH ROW EXECUTE FUNCTION public.wiki_pages_sync_knowledge_base();

-- Soft cleanup when wiki page deleted
CREATE OR REPLACE FUNCTION public.wiki_pages_kb_on_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.knowledge_base SET is_active = false, source_wiki_page_id = NULL, updated_at = now()
    WHERE source_wiki_page_id = OLD.id;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_wiki_pages_kb_delete
  BEFORE DELETE ON public.wiki_pages
  FOR EACH ROW EXECUTE FUNCTION public.wiki_pages_kb_on_delete();

-- ========= Seed default Spaces =========
INSERT INTO public.wiki_spaces (key, name, description, icon, color, sort_order) VALUES
  ('hr',         'HR',                 'ადამიანური რესურსების პოლიტიკები და პროცედურები', 'Users',       '#6366f1', 10),
  ('finance',    'ფინანსები',          'ფინანსური სახელმძღვანელოები და რეგულაციები',     'Wallet',      '#10b981', 20),
  ('it',         'IT',                 'IT ინსტრუქციები და უსაფრთხოება',                  'Settings',    '#0ea5e9', 30),
  ('operations', 'საოპერაციო',         'საოპერაციო პროცესები და სტანდარტები',             'BookOpen',    '#f59e0b', 40),
  ('legal',      'სამართლებრივი',      'სამართლებრივი დოკუმენტები და კომპლაიანსი',        'FileText',    '#8b5cf6', 50)
ON CONFLICT (key) DO NOTHING;
