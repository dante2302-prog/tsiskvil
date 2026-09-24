create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name_ka text not null,
  name_en text not null,
  category text not null,
  target_level integer not null default 3 check (target_level between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employee_skills (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  level integer not null check (level between 1 and 5),
  notes text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, skill_id)
);

create index idx_employee_skills_employee on public.employee_skills(employee_id);
create index idx_employee_skills_skill on public.employee_skills(skill_id);

grant select, insert, update, delete on public.skills to authenticated;
grant all on public.skills to service_role;
grant select, insert, update, delete on public.employee_skills to authenticated;
grant all on public.employee_skills to service_role;

alter table public.skills enable row level security;
alter table public.employee_skills enable row level security;

create policy "Authenticated can read skill catalog"
  on public.skills for select to authenticated using (true);
create policy "Admin/HR manage skill catalog"
  on public.skills for all to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'hr_manager'))
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'hr_manager'));

create policy "Users read skills per data-access policy"
  on public.employee_skills for select to authenticated
  using (
    exists (
      select 1 from public.employees e
      where e.id = employee_skills.employee_id
        and (
          e.user_id = auth.uid()
          or public.can_view_employee(e.id)
        )
    )
  );
create policy "Admin/HR manage employee skills"
  on public.employee_skills for all to authenticated
  using (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'hr_manager'))
  with check (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'hr_manager'));

create or replace function public.update_skills_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger update_skills_updated_at before update on public.skills
  for each row execute procedure public.update_skills_updated_at();

create trigger update_employee_skills_updated_at before update on public.employee_skills
  for each row execute procedure public.update_skills_updated_at();

insert into public.skills (name_ka, name_en, category, target_level) values
  ('Excel', 'Excel', 'ტექნიკური', 3),
  ('SQL', 'SQL', 'ტექნიკური', 2),
  ('Power BI', 'Power BI', 'ტექნიკური', 2),
  ('ERP სისტემა', 'ERP system', 'ტექნიკური', 3),
  ('CRM', 'CRM', 'ტექნიკური', 3),
  ('პრეზენტაცია', 'Presentation', 'კომუნიკაცია', 3),
  ('მოლაპარაკება', 'Negotiation', 'კომუნიკაცია', 3),
  ('ანგარიშგება', 'Reporting', 'კომუნიკაცია', 3),
  ('გუნდური მუშაობა', 'Teamwork', 'კომუნიკაცია', 4),
  ('გადაწყვეტილების მიღება', 'Decision making', 'ლიდერშიპი', 3),
  ('დელეგირება', 'Delegation', 'ლიდერშიპი', 2),
  ('მენტორინგი', 'Mentoring', 'ლიდერშიპი', 2),
  ('სტრატეგიული აზროვნება', 'Strategic thinking', 'ლიდერშიპი', 2),
  ('შრომის კოდექსი', 'Labor code', 'სფეროს ცოდნა', 3),
  ('HR პროცესები', 'HR processes', 'სფეროს ცოდნა', 3),
  ('ფინანსური ანგარიშგება', 'Financial reporting', 'სფეროს ცოდნა', 2),
  ('პროექტის მართვა', 'Project management', 'სფეროს ცოდნა', 2)
on conflict do nothing;