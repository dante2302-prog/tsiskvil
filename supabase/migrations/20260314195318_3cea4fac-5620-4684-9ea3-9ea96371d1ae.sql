
-- Backup schedules configuration table
CREATE TABLE public.backup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  frequency TEXT NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  selected_tables TEXT[] NOT NULL DEFAULT '{}',
  send_email BOOLEAN NOT NULL DEFAULT true,
  email_recipients TEXT[] DEFAULT '{}',
  last_backup_at TIMESTAMPTZ,
  next_backup_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Backup history table
CREATE TABLE public.backup_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id UUID REFERENCES public.backup_schedules(id),
  backup_type TEXT NOT NULL DEFAULT 'manual' CHECK (backup_type IN ('manual', 'scheduled')),
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'failed', 'in_progress')),
  file_path TEXT,
  file_size_bytes BIGINT,
  tables_included TEXT[] NOT NULL DEFAULT '{}',
  total_rows INTEGER DEFAULT 0,
  error_message TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.backup_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backup_history ENABLE ROW LEVEL SECURITY;

-- Only admins can access backup schedules
CREATE POLICY "Admins can manage backup schedules" ON public.backup_schedules
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can view backup history" ON public.backup_history
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Storage bucket for backups
INSERT INTO storage.buckets (id, name, public) VALUES ('database-backups', 'database-backups', false);

-- Storage RLS - only admins
CREATE POLICY "Admins can manage backups" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'database-backups' AND public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (bucket_id = 'database-backups' AND public.has_role(auth.uid(), 'admin'::app_role));
