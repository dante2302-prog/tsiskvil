
-- Move pg_trgm to extensions schema (cascade and recreate indexes)
DROP EXTENSION IF EXISTS pg_trgm CASCADE;
CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA extensions;

-- Recreate the dependent indexes using extensions schema operator class
CREATE INDEX IF NOT EXISTS idx_knowledge_base_title_trgm ON public.knowledge_base USING gin (title extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_content_trgm ON public.knowledge_base USING gin (content extensions.gin_trgm_ops);
