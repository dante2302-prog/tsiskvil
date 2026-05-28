-- Add match_score column to candidates table
ALTER TABLE public.candidates ADD COLUMN IF NOT EXISTS match_score INTEGER DEFAULT NULL;
ALTER TABLE public.candidates ADD COLUMN IF NOT EXISTS ai_analysis TEXT DEFAULT NULL;

-- Add index for better performance when sorting by match_score
CREATE INDEX IF NOT EXISTS idx_candidates_match_score ON public.candidates(match_score DESC NULLS LAST);