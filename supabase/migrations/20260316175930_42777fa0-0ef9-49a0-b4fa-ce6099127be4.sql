
-- Table to store per-user Signify OAuth tokens
CREATE TABLE public.signify_user_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    signify_user_id TEXT,
    signify_email TEXT,
    signify_name TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(user_id)
);

-- Enable RLS
ALTER TABLE public.signify_user_tokens ENABLE ROW LEVEL SECURITY;

-- Users can view their own token record
CREATE POLICY "Users can view own signify token"
ON public.signify_user_tokens FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Users can insert their own token
CREATE POLICY "Users can insert own signify token"
ON public.signify_user_tokens FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Users can update their own token
CREATE POLICY "Users can update own signify token"
ON public.signify_user_tokens FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Users can delete their own token (disconnect)
CREATE POLICY "Users can delete own signify token"
ON public.signify_user_tokens FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Admins can view all (for admin panel)
CREATE POLICY "Admins can view all signify tokens"
ON public.signify_user_tokens FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER update_signify_user_tokens_updated_at
BEFORE UPDATE ON public.signify_user_tokens
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
