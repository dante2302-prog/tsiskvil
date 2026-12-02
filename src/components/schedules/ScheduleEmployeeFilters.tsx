import { Search, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguage } from '@/contexts/LanguageContext';
import { emptyScheduleFilters, schedulePositionOptions, type ScheduleEmployee, type ScheduleEmployeeFilters as Filters } from '@/lib/scheduleEmployeeFilters';

interface Props {
  employees: ScheduleEmployee[];
  departments: { id: string; name: string }[];
  value: Filters;
  onChange: (value: Filters) => void;
}

export default function ScheduleEmployeeFilters({ employees, departments, value, onChange }: Props) {
  const { language } = useLanguage();
  const L = (ka: string, en: string) => language === 'en' ? en : ka;
  const positions = schedulePositionOptions(employees, value.department);
  const active = value.department !== 'all' || value.position !== 'all' || value.search !== '';
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2" role="group" aria-label={L('თანამშრომლების ფილტრები', 'Employee filters')}>
      <div className="relative min-w-0 basis-full sm:basis-60 sm:grow">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input value={value.search} onChange={event => onChange({ ...value, search: event.target.value })}
          aria-label={L('თანამშრომლის, დეპარტამენტის ან პოზიციის ძებნა', 'Search employee, department or position')}
          placeholder={L('სახელი, დეპარტამენტი, პოზიცია…', 'Name, department, position…')} className="pl-9 pr-9" />
        {value.search && <Button type="button" size="icon" variant="ghost" className="absolute right-0 top-0 h-10 w-9"
          aria-label={L('ძებნის გასუფთავება', 'Clear search')} title={L('ძებნის გასუფთავება', 'Clear search')}
          onClick={() => onChange({ ...value, search: '' })}><X className="h-4 w-4" /></Button>}
      </div>
      <Select value={value.department} onValueChange={department => onChange({ ...value, department, position: 'all' })}>
        <SelectTrigger className="min-w-0 flex-1 sm:w-52 sm:flex-none" aria-label={L('დეპარტამენტი', 'Department')}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">{L('ყველა დეპარტამენტი', 'All departments')}</SelectItem>
          {departments.map(department => <SelectItem key={department.id} value={department.name}>{department.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={value.position} onValueChange={position => onChange({ ...value, position })}>
        <SelectTrigger className="min-w-0 flex-1 sm:w-52 sm:flex-none" aria-label={L('პოზიცია', 'Position')}><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">{L('ყველა პოზიცია', 'All positions')}</SelectItem>
          {positions.map(position => <SelectItem key={position} value={position}>{position}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="button" size="icon" variant="ghost" disabled={!active} onClick={() => onChange({ ...emptyScheduleFilters })}
        aria-label={L('ფილტრების გასუფთავება', 'Reset filters')} title={L('ფილტრების გასუფთავება', 'Reset filters')}><RotateCcw className="h-4 w-4" /></Button>
    </div>
  );
}