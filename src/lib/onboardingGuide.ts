type Text = { ka: string; en: string };
export type GuideStep = { id: string; path: string; phase: number; title: Text; description: Text; adminOnly: boolean };
const step = (path: string, phase: number, ka: string, en: string, descKa: string, descEn: string, adminOnly = false): GuideStep => ({ id: path.slice(1), path, phase, title: { ka, en }, description: { ka: descKa, en: descEn }, adminOnly });
export const guidePhases: Text[] = [
  { ka: 'კომპანია და წვდომა', en: 'Company & access' },
  { ka: 'პერსონალი და დოკუმენტები', en: 'People & documents' },
  { ka: 'გრაფიკები და მოთხოვნები', en: 'Schedules & requests' },
  { ka: 'თანამშრომლის ჩართვა', en: 'Employee onboarding' },
  { ka: 'თვიური ციკლის მზადყოფნა', en: 'Monthly cycle readiness' },
];
export const guideSteps: GuideStep[] = [
  step('/company-settings', 0, 'კომპანიის მონაცემები და რეკვიზიტები', 'Company details', 'შეამოწმეთ კომპანიის დასახელება და რეკვიზიტები.', 'Review the company name and details.', true),
  step('/branches', 0, 'ფილიალები და მისამართები', 'Branches & addresses', 'მოამზადეთ ფილიალები და მათი მისამართები.', 'Prepare branches and their addresses.'),
  step('/organizational-structure', 0, 'დეპარტამენტები და ხელმძღვანელები', 'Departments & managers', 'განსაზღვრეთ დეპარტამენტები და პასუხისმგებელი ხელმძღვანელები.', 'Define departments and responsible managers.'),
  step('/job-descriptions', 0, 'პოზიციები და სამუშაო აღწერილობები', 'Positions & job descriptions', 'გადახედეთ პოზიციებსა და სამუშაო აღწერილობებს.', 'Review positions and job descriptions.'),
  step('/role-management', 0, 'როლები და წვდომის უფლებები', 'Roles & permissions', 'შეამოწმეთ როლებისა და წვდომის განაწილება.', 'Review role and access assignments.', true),
  step('/integrations', 0, 'ინტეგრაციები და შეტყობინებები', 'Integrations & notifications', 'შეამოწმეთ საჭირო სერვისების კონფიგურაცია.', 'Review the required service configuration.', true),
  step('/employees', 1, 'თანამშრომელთა დამატება ან Excel იმპორტი', 'Add or import employees', 'შეამოწმეთ თანამშრომელთა მონაცემები და იმპორტის შესაბამისობა.', 'Review employee details and import mapping.'),
  step('/contract-templates', 1, 'ხელშეკრულებების შაბლონები', 'Contract templates', 'მოამზადეთ ორგანიზაციის ხელშეკრულებების შაბლონები.', 'Prepare the organization’s contract templates.', true),
  step('/documents', 1, 'თანამშრომელთა დოკუმენტები და ხელმოწერები', 'Documents & signatures', 'გადახედეთ თანამშრომელთა დოკუმენტებსა და ხელმოწერებს.', 'Review employee documents and signatures.'),
  step('/public-holidays', 2, 'ოფიციალური და კომპანიის უქმე დღეები', 'Public & company holidays', 'შეამოწმეთ უქმე დღეების კალენდარი.', 'Review the holiday calendar.'),
  step('/schedule-templates', 2, 'სამუშაო გრაფიკის შაბლონები', 'Schedule templates', 'მოამზადეთ სამუშაო გრაფიკის შაბლონები.', 'Prepare work schedule templates.', true),
  step('/work-schedules', 2, 'თანამშრომელთა სამუშაო გრაფიკები', 'Employee work schedules', 'შეამოწმეთ თანამშრომლებზე განაწილებული გრაფიკები.', 'Review assigned employee schedules.'),
  step('/shift-schedules', 2, 'ცვლების განაწილება', 'Shift assignments', 'გადახედეთ ცვლებსა და მათ განაწილებას.', 'Review shifts and assignments.'),
  step('/leave-types', 2, 'შვებულების ტიპები და წესები', 'Leave types & rules', 'შეამოწმეთ შვებულების ტიპების პარამეტრები.', 'Review leave type settings.', true),
  step('/leave-balances', 2, 'შვებულების საწყისი ნაშთები', 'Opening leave balances', 'შეამოწმეთ თანამშრომელთა საწყისი ნაშთები.', 'Review employee opening balances.'),
  step('/approval-chains', 2, 'დამტკიცების ჯაჭვები', 'Approval chains', 'გადახედეთ მოთხოვნების დამტკიცების თანმიმდევრობას.', 'Review request approval sequences.'),
  step('/onboarding-templates', 3, 'საკადრო ონბორდინგის შაბლონები', 'Employee onboarding templates', 'მოამზადეთ ახალი თანამშრომლის ჩართვის შაბლონები.', 'Prepare templates for new employee onboarding.'),
  step('/onboarding', 3, 'ახალი თანამშრომლის ონბორდინგი და დავალებები', 'New employee onboarding', 'გადახედეთ ჩართვის პროცესებსა და დავალებებს.', 'Review onboarding processes and tasks.'),
  step('/assets', 3, 'ინვენტარი და აღჭურვილობის გადაცემა', 'Assets & equipment handover', 'შეამოწმეთ ინვენტარი და მისი განაწილება.', 'Review assets and their assignments.'),
  step('/tasks', 3, 'მიმდინარე დავალებები და პასუხისმგებლები', 'Tasks & owners', 'გადახედეთ მიმდინარე დავალებებსა და პასუხისმგებლებს.', 'Review current tasks and owners.'),
  step('/attendance', 4, 'დასწრებისა და მოსვლა-წასვლის შემოწმება', 'Attendance review', 'შეამოწმეთ მოსვლა-წასვლის ჩანაწერები.', 'Review clock-in and clock-out records.'),
  step('/leave-requests', 4, 'შვებულების მოთხოვნები და დამტკიცება', 'Leave requests & approvals', 'გადახედეთ მოთხოვნებსა და მათ სტატუსებს.', 'Review requests and their statuses.'),
  step('/overtime-requests', 4, 'ზეგანაკვეთურის კონტროლი და მოძრაობა', 'Overtime & attendance', 'შეადარეთ ზეგანაკვეთურის მოთხოვნები რეალურ მოძრაობას.', 'Compare overtime requests with actual attendance.'),
  step('/payroll', 4, 'ფეიროლის დათვლა და მომზადება', 'Payroll preparation', 'გადახედეთ თვის ფეიროლის მონაცემებს.', 'Review the monthly payroll data.'),
  step('/reports', 4, 'პერსონალის, დასწრებისა და ფინანსური რეპორტები', 'People, attendance & finance reports', 'შეამოწმეთ საჭირო პერიოდის რეპორტები.', 'Review reports for the required period.'),
];
export const guideCopy = {
  ka: { launcher: 'ონბორდინგი', title: 'სისტემის გამართვის გზამკვლევი', summary: 'პირადი ჩეკლისტი', start: 'დაწყება', resume: 'გაგრძელება', pause: 'შეჩერება', reset: 'თავიდან დაწყება', resetTitle: 'წავშალოთ გზამკვლევის პროგრესი?', resetDescription: 'წაიშლება მხოლოდ თქვენი ჩეკლისტის პროგრესი. სისტემის მონაცემები უცვლელი დარჩება.', cancel: 'გაუქმება', open: 'ეტაპის გახსნა', next: 'მომზადებულია — შემდეგი', skip: 'გამოტოვება', admin: 'მოითხოვს მთავარ ადმინისტრატორს', done: 'მომზადებულია', skipped: 'გამოტოვებულია', current: 'მიმდინარე', pending: 'მოსამზადებელია', finished: 'გზამკვლევი დასრულებულია', minimize: 'ჩაკეცვა', expand: 'გაშლა', completed: 'მომზადებული', skippedCount: 'გამოტოვებული' },
  en: { launcher: 'Onboarding', title: 'System setup guide', summary: 'Personal checklist', start: 'Start', resume: 'Resume', pause: 'Pause', reset: 'Restart', resetTitle: 'Reset guide progress?', resetDescription: 'Only your checklist progress will be cleared. System data will remain unchanged.', cancel: 'Cancel', open: 'Open step', next: 'Ready — next', skip: 'Skip', admin: 'Requires the main administrator', done: 'Ready', skipped: 'Skipped', current: 'Current', pending: 'To prepare', finished: 'Guide completed', minimize: 'Minimize', expand: 'Expand', completed: 'Ready', skippedCount: 'Skipped' },
};
export type GuideProgress = { active: boolean; currentId: string | null; completed: string[]; skipped: string[]; minimized: boolean };
export const emptyGuideProgress = (): GuideProgress => ({ active: false, currentId: guideSteps[0]?.id ?? null, completed: [], skipped: [], minimized: false });
export const canUseGuide = (role: string | null) => role === 'admin' || role === 'hr_manager';
export const canOpenGuideStep = (role: string | null, item: GuideStep) => canUseGuide(role) && (!item.adminOnly || role === 'admin');
export const guideStorageKey = (userId: string) => `talentos:onboarding-guide:v1:${userId}`;
export function parseGuideProgress(raw: string | null): GuideProgress {
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || typeof value !== 'object') return emptyGuideProgress();
    const ids = new Set(guideSteps.map(s => s.id));
    const clean = (list: unknown): string[] => Array.isArray(list) ? [...new Set(list.filter((id): id is string => typeof id === 'string' && ids.has(id)))] : [];
    const completed = clean(value.completed);
    const skipped = clean(value.skipped).filter(id => !completed.includes(id));
    const currentId = typeof value.currentId === 'string' && ids.has(value.currentId) ? value.currentId : guideSteps.find(s => !completed.includes(s.id) && !skipped.includes(s.id))?.id ?? null;
    return { active: value.active === true && currentId !== null, currentId, completed, skipped, minimized: value.minimized === true };
  } catch { return emptyGuideProgress(); }
}
export function advanceGuide(state: GuideProgress, outcome: 'completed' | 'skipped'): GuideProgress {
  if (!state.currentId) return state;
  const id = state.currentId;
  const completed = state.completed.filter(x => x !== id);
  const skipped = state.skipped.filter(x => x !== id);
  (outcome === 'completed' ? completed : skipped).push(id);
  const currentId = guideSteps.find(s => !completed.includes(s.id) && !skipped.includes(s.id))?.id ?? null;
  return { ...state, completed, skipped, currentId, active: currentId !== null, minimized: false };
}