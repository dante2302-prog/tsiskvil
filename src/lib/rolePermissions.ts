export interface Permission {
  key: string;
  label: string;
  category: string;
}

// Define all available permissions based on menu items
export const ALL_PERMISSIONS: Permission[] = [
  // მთავარი
  { key: 'dashboard', label: 'მთავარი გვერდი', category: 'მთავარი' },
  { key: 'employee-portal', label: 'თანამშრომლის პორტალი', category: 'მთავარი' },
  { key: 'calendar', label: 'კალენდარი', category: 'მთავარი' },
  { key: 'tasks', label: 'დავალებები', category: 'მთავარი' },
  { key: 'chat', label: 'ჩეთი', category: 'მთავარი' },
  { key: 'help', label: 'დახმარება', category: 'მთავარი' },
  
  // პერსონალი
  { key: 'employees', label: 'თანამშრომლები', category: 'პერსონალი' },
  { key: 'attendance', label: 'დასწრება', category: 'პერსონალი' },
  { key: 'work-schedules', label: 'სამუშაო გრაფიკები', category: 'პერსონალი' },
  { key: 'shift-schedules', label: 'ცვლების გრაფიკები', category: 'პერსონალი' },
  { key: 'schedule-templates', label: 'გრაფიკის თემპლეითები', category: 'პერსონალი' },
  { key: 'leave-requests', label: 'შვებულებები', category: 'პერსონალი' },
  { key: 'leave-statistics', label: 'შვებულების სტატისტიკა', category: 'პერსონალი' },
  { key: 'public-holidays', label: 'სახელმწიფო დღესასწაულები', category: 'პერსონალი' },
  { key: 'overtime-requests', label: 'ზეგანაკვეთური სამუშაო', category: 'პერსონალი' },
  { key: 'overtime-reports', label: 'ზეგანაკვეთური რეპორტები', category: 'პერსონალი' },
  { key: 'business-trip-requests', label: 'მივლინებები', category: 'პერსონალი' },
  { key: 'vehicle-requests', label: 'ტრანსპორტის მოთხოვნები', category: 'პერსონალი' },
  { key: 'lateness-analytics', label: 'დაგვიანების ანალიტიკა', category: 'პერსონალი' },
  { key: 'mobile-attendance', label: 'მობილური დასწრება', category: 'პერსონალი' },
  { key: 'work-time-tracking', label: 'სამუშაო დროის აღრიცხვა', category: 'პერსონალი' },
  { key: 'work-time-form-generator', label: 'N1 ფორმის გენერატორი', category: 'პერსონალი' },
  
  // ფინანსები
  { key: 'payroll', label: 'ხელფასები', category: 'ფინანსები' },
  { key: 'pension-payments', label: 'საპენსიო გადასახადები', category: 'ფინანსები' },
  { key: 'compensation', label: 'ბონუსები და კომპენსაციები', category: 'ფინანსები' },
  { key: 'benefits', label: 'სარგებლები (HR)', category: 'ფინანსები' },
  { key: 'benefits-admin', label: 'სარგებლების მართვა', category: 'ფინანსები' },
  { key: 'budget-planning', label: 'ბიუჯეტის დაგეგმვა', category: 'ფინანსები' },
  { key: 'budget-expenses', label: 'ბიუჯეტის ხარჯები', category: 'ფინანსები' },
  { key: 'financial-reports', label: 'ფინანსური რეპორტები', category: 'ფინანსები' },
  { key: 'financial-documentation', label: 'ფინანსური დოკუმენტაცია', category: 'ფინანსები' },
  { key: 'reports', label: 'რეპორტები', category: 'ფინანსები' },
  
  // დაქირავება
  { key: 'vacancies', label: 'ვაკანსიები', category: 'დაქირავება' },
  { key: 'candidates', label: 'კანდიდატები', category: 'დაქირავება' },
  { key: 'job-descriptions', label: 'პოზიციების აღწერა', category: 'დაქირავება' },
  { key: 'job-applications', label: 'განაცხადები', category: 'დაქირავება' },
  
  // განვითარება და შეფასება
  { key: 'training', label: 'ტრენინგები', category: 'განვითარება და შეფასება' },
  { key: 'video-tutorial-management', label: 'ვიდეო ტუტორიალების მართვა', category: 'განვითარება და შეფასება' },
  { key: 'evaluations', label: 'შეფასებები', category: 'განვითარება და შეფასება' },
  { key: 'feedback', label: 'უკუკავშირი', category: 'განვითარება და შეფასება' },
  { key: 'okr-management', label: 'OKR მართვა', category: 'განვითარება და შეფასება' },
  { key: 'pulse-surveys', label: 'გამოკითხვები', category: 'განვითარება და შეფასება' },
  { key: 'onboarding', label: 'ონბორდინგი', category: 'განვითარება და შეფასება' },
  { key: 'onboarding-templates', label: 'ონბორდინგ თემპლეითები', category: 'განვითარება და შეფასება' },
  { key: 'recognition', label: 'აღიარება', category: 'განვითარება და შეფასება' },
  
  // ორგანიზაცია
  { key: 'organizational-structure', label: 'ორგანიზაციული სტრუქტურა', category: 'ორგანიზაცია' },
  { key: 'disciplinary', label: 'დისციპლინური ღონისძიებები', category: 'ორგანიზაცია' },
  { key: 'announcements', label: 'განცხადებები', category: 'ორგანიზაცია' },
  
  // სისტემა და ადმინისტრირება
  { key: 'documents', label: 'დოკუმენტები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'document-reports', label: 'დოკუმენტების რეპორტები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'contract-templates', label: 'ხელშეკრულების შაბლონები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'role-management', label: 'როლების მართვა', category: 'სისტემა და ადმინისტრირება' },
  { key: 'custom-role-management', label: 'Custom როლების მართვა', category: 'სისტემა და ადმინისტრირება' },
  { key: 'company-settings', label: 'კომპანიის პარამეტრები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'sms-settings', label: 'SMS პარამეტრები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'security', label: 'უსაფრთხოება', category: 'სისტემა და ადმინისტრირება' },
  { key: 'audit-logs', label: 'აუდიტის ლოგები', category: 'სისტემა და ადმინისტრირება' },
  { key: 'asset-management', label: 'აქტივების მართვა', category: 'სისტემა და ადმინისტრირება' },
];


export const BUILT_IN_ROLES = [
  { key: 'admin', label: 'ადმინისტრატორი' },
  { key: 'hr_manager', label: 'HR მენეჯერი' },
  { key: 'department_manager', label: 'დეპარტამენტის მენეჯერი' },
  { key: 'employee', label: 'თანამშრომელი' },
] as const;

export type BuiltInRole = (typeof BUILT_IN_ROLES)[number]['key'];

const ADMIN_ONLY = new Set(['role-management', 'custom-role-management', 'company-settings', 'security', 'audit-logs', 'sms-settings']);
export const EMPLOYEE_FEATURES = new Set(['employee-portal', 'calendar', 'tasks', 'chat', 'help', 'leave-requests', 'overtime-requests', 'business-trip-requests']);
const MANAGER_EXTRA = new Set(['attendance', 'work-schedules', 'shift-schedules', 'leave-statistics', 'overtime-reports', 'lateness-analytics', 'evaluations', 'feedback', 'okr-management', 'announcements', 'organizational-structure']);

/** Fixed access of the built-in system roles (not editable). */
export function builtInRoleHas(role: BuiltInRole, key: string): boolean {
  if (role === 'admin') return true;
  if (role === 'hr_manager') return !ADMIN_ONLY.has(key);
  if (role === 'department_manager') return EMPLOYEE_FEATURES.has(key) || MANAGER_EXTRA.has(key);
  return EMPLOYEE_FEATURES.has(key);
}
