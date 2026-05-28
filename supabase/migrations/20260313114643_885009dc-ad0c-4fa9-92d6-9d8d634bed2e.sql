
-- Enable pg_trgm for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Knowledge base table for RAG
CREATE TABLE public.knowledge_base (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL DEFAULT 'general',
  subcategory TEXT,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  source TEXT,
  language TEXT NOT NULL DEFAULT 'ka',
  is_active BOOLEAN NOT NULL DEFAULT true,
  search_vector tsvector,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID
);

-- Create GIN index for full-text search
CREATE INDEX idx_knowledge_base_search_vector ON public.knowledge_base USING GIN(search_vector);

-- Create GIN index for trigram similarity search
CREATE INDEX idx_knowledge_base_content_trgm ON public.knowledge_base USING GIN(content gin_trgm_ops);
CREATE INDEX idx_knowledge_base_title_trgm ON public.knowledge_base USING GIN(title gin_trgm_ops);

-- Create index for category filtering
CREATE INDEX idx_knowledge_base_category ON public.knowledge_base(category);
CREATE INDEX idx_knowledge_base_tags ON public.knowledge_base USING GIN(tags);

-- Auto-update search_vector on insert/update
CREATE OR REPLACE FUNCTION public.update_knowledge_base_search_vector()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.search_vector := 
    setweight(to_tsvector('simple', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', COALESCE(NEW.content, '')), 'B') ||
    setweight(to_tsvector('simple', COALESCE(array_to_string(NEW.tags, ' '), '')), 'C');
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_knowledge_base_search_vector
BEFORE INSERT OR UPDATE ON public.knowledge_base
FOR EACH ROW EXECUTE FUNCTION public.update_knowledge_base_search_vector();

-- RAG search function: combines full-text search + trigram similarity
CREATE OR REPLACE FUNCTION public.search_knowledge_base(
  search_query TEXT,
  search_category TEXT DEFAULT NULL,
  search_language TEXT DEFAULT 'ka',
  max_results INTEGER DEFAULT 5
)
RETURNS TABLE(
  id UUID,
  category TEXT,
  title TEXT,
  content TEXT,
  tags TEXT[],
  relevance FLOAT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  tsquery_val tsquery;
BEGIN
  -- Build tsquery from search terms
  tsquery_val := plainto_tsquery('simple', search_query);
  
  RETURN QUERY
  SELECT 
    kb.id,
    kb.category,
    kb.title,
    kb.content,
    kb.tags,
    (
      COALESCE(ts_rank(kb.search_vector, tsquery_val), 0) * 2.0 +
      COALESCE(similarity(kb.title, search_query), 0) * 1.5 +
      COALESCE(similarity(kb.content, search_query), 0) * 0.5
    )::FLOAT AS relevance
  FROM public.knowledge_base kb
  WHERE kb.is_active = true
    AND kb.language = search_language
    AND (search_category IS NULL OR kb.category = search_category)
    AND (
      kb.search_vector @@ tsquery_val
      OR similarity(kb.title, search_query) > 0.1
      OR similarity(kb.content, search_query) > 0.05
    )
  ORDER BY relevance DESC
  LIMIT max_results;
END;
$$;

-- RLS policies
ALTER TABLE public.knowledge_base ENABLE ROW LEVEL SECURITY;

-- Everyone can read active knowledge base entries
CREATE POLICY "Anyone can read active knowledge base"
ON public.knowledge_base FOR SELECT
USING (is_active = true);

-- Only admins can manage knowledge base
CREATE POLICY "Admins can manage knowledge base"
ON public.knowledge_base FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
