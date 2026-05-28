-- Add missing tables for gamification system

-- Table for point transactions (earning and spending)
CREATE TABLE IF NOT EXISTS public.point_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('earned', 'spent', 'bonus', 'adjustment')),
  reason TEXT NOT NULL,
  reason_type TEXT NOT NULL CHECK (reason_type IN ('perfect_attendance', 'training_completed', 'peer_recognition', 'goal_achieved', 'anniversary', 'team_challenge', 'reward_redemption', 'admin_adjustment', 'other')),
  reference_id UUID,
  reference_type TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table for available badges/achievements
CREATE TABLE IF NOT EXISTS public.badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT,
  description TEXT,
  description_en TEXT,
  icon TEXT NOT NULL DEFAULT 'Award',
  color TEXT NOT NULL DEFAULT 'gold',
  points_required INTEGER DEFAULT 0,
  criteria_type TEXT NOT NULL CHECK (criteria_type IN ('attendance', 'training', 'recognition', 'anniversary', 'points', 'custom')),
  criteria_value INTEGER DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table for earned badges
CREATE TABLE IF NOT EXISTS public.employee_badges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  badge_id UUID NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  earned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(employee_id, badge_id)
);

-- Table for team challenges
CREATE TABLE IF NOT EXISTS public.team_challenges (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  challenge_type TEXT NOT NULL CHECK (challenge_type IN ('attendance', 'training', 'recognition', 'custom')),
  target_value INTEGER NOT NULL DEFAULT 0,
  points_reward INTEGER NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table for challenge participants progress
CREATE TABLE IF NOT EXISTS public.challenge_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  challenge_id UUID NOT NULL REFERENCES public.team_challenges(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  current_progress INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(challenge_id, employee_id)
);

-- Table for available rewards in catalog
CREATE TABLE IF NOT EXISTS public.reward_catalog (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT,
  description TEXT,
  description_en TEXT,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('gift_card', 'extra_leave', 'cash_bonus', 'privilege', 'other')),
  points_cost INTEGER NOT NULL,
  quantity_available INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT true,
  image_url TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table for reward redemptions
CREATE TABLE IF NOT EXISTS public.reward_redemptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  reward_id UUID NOT NULL REFERENCES public.reward_catalog(id) ON DELETE CASCADE,
  points_spent INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'delivered', 'rejected')),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  delivered_at TIMESTAMP WITH TIME ZONE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add missing columns to employee_points if needed
ALTER TABLE public.employee_points ADD COLUMN IF NOT EXISTS total_earned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.employee_points ADD COLUMN IF NOT EXISTS total_spent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.employee_points ADD COLUMN IF NOT EXISTS level INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.employee_points ADD COLUMN IF NOT EXISTS current_points INTEGER NOT NULL DEFAULT 0;

-- Enable RLS on new tables
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employee_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_redemptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "point_transactions_view" ON public.point_transactions FOR SELECT USING (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "point_transactions_manage" ON public.point_transactions FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "badges_view" ON public.badges FOR SELECT TO authenticated USING (true);

CREATE POLICY "badges_manage" ON public.badges FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "employee_badges_view" ON public.employee_badges FOR SELECT USING (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "employee_badges_manage" ON public.employee_badges FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "team_challenges_view" ON public.team_challenges FOR SELECT TO authenticated USING (true);

CREATE POLICY "team_challenges_manage" ON public.team_challenges FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "challenge_participants_view" ON public.challenge_participants FOR SELECT USING (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "challenge_participants_manage" ON public.challenge_participants FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "reward_catalog_view" ON public.reward_catalog FOR SELECT TO authenticated USING (is_active = true);

CREATE POLICY "reward_catalog_manage" ON public.reward_catalog FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "reward_redemptions_view" ON public.reward_redemptions FOR SELECT USING (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'hr_manager')
);

CREATE POLICY "reward_redemptions_create" ON public.reward_redemptions FOR INSERT WITH CHECK (
  employee_id IN (SELECT id FROM employees WHERE user_id = auth.uid())
);

CREATE POLICY "reward_redemptions_manage" ON public.reward_redemptions FOR UPDATE USING (
  public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'hr_manager')
);

-- Insert default badges
INSERT INTO public.badges (name, name_en, description, icon, color, criteria_type, criteria_value) VALUES
('პუნქტუალური', 'Punctual', 'თვის იდეალური დასწრება', 'Clock', 'emerald', 'attendance', 30),
('ლეგენდა', 'Legend', '3 თვის იდეალური დასწრება', 'Trophy', 'gold', 'attendance', 90),
('გუნდის მოთამაშე', 'Team Player', '5 კოლეგის აღიარება', 'Users', 'blue', 'recognition', 5),
('სწავლობელი', 'Learner', '3 ტრენინგის დასრულება', 'GraduationCap', 'purple', 'training', 3),
('ვეტერანი', 'Veteran', '1 წლის სტაჟი', 'Star', 'amber', 'anniversary', 365)
ON CONFLICT DO NOTHING;

-- Insert sample rewards
INSERT INTO public.reward_catalog (name, name_en, description, reward_type, points_cost) VALUES
('სასაჩუქრე ბარათი 50₾', 'Gift Card 50₾', 'მაღაზიის სასაჩუქრე ბარათი', 'gift_card', 500),
('სასაჩუქრე ბარათი 100₾', 'Gift Card 100₾', 'მაღაზიის სასაჩუქრე ბარათი', 'gift_card', 1000),
('დამატებითი შვებულების დღე', 'Extra Leave Day', '+1 დღე შვებულება', 'extra_leave', 750),
('ფულადი პრემია 100₾', 'Cash Bonus 100₾', 'ფულადი პრემია', 'cash_bonus', 1200),
('მოქნილი სამუშაო საათები', 'Flexible Hours', '1 კვირა მოქნილი გრაფიკი', 'privilege', 400)
ON CONFLICT DO NOTHING;