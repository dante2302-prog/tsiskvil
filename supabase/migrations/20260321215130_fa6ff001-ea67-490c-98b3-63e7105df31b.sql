
CREATE TABLE public.signify_signing_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE NOT NULL,
  signify_document_id INTEGER NOT NULL,
  initiated_by UUID NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_email TEXT,
  recipient_code TEXT NOT NULL,
  signify_recipient_id INTEGER,
  signing_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.signify_signing_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own signing requests"
  ON public.signify_signing_requests FOR SELECT
  TO authenticated
  USING (
    initiated_by = auth.uid()
    OR recipient_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  );

CREATE POLICY "Authenticated users can insert signing requests"
  ON public.signify_signing_requests FOR INSERT
  TO authenticated
  WITH CHECK (initiated_by = auth.uid());

CREATE POLICY "Users can update their signing requests"
  ON public.signify_signing_requests FOR UPDATE
  TO authenticated
  USING (
    initiated_by = auth.uid()
    OR recipient_email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'hr_manager'::public.app_role)
  );
