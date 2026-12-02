export interface ScheduleEmployee {
  id: string;
  full_name: string | null;
  department: string | null;
  position: string | null;
}

export interface ScheduleEmployeeFilters {
  department: string;
  position: string;
  search: string;
}

export const emptyScheduleFilters: ScheduleEmployeeFilters = { department: 'all', position: 'all', search: '' };

export function filterScheduleEmployees<T extends ScheduleEmployee>(employees: T[], filters: ScheduleEmployeeFilters): T[] {
  const query = filters.search.trim().toLocaleLowerCase();
  return employees.filter(employee =>
    (filters.department === 'all' || employee.department === filters.department) &&
    (filters.position === 'all' || employee.position === filters.position) &&
    (!query || [employee.full_name, employee.department, employee.position].some(value => value?.toLocaleLowerCase().includes(query)))
  );
}

export function schedulePositionOptions(employees: ScheduleEmployee[], department: string): string[] {
  return [...new Set(employees
    .filter(employee => department === 'all' || employee.department === department)
    .map(employee => employee.position)
    .filter((value): value is string => Boolean(value?.trim())))].sort((a, b) => a.localeCompare(b));
}