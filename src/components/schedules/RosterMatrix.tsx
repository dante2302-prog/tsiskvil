import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format, isSameDay } from 'date-fns';
import { ka, enUS } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, Download, Loader2, Moon, Plus, RotateCcw, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from 'sonner';
import ScheduleEmployeeFilters from './ScheduleEmployeeFilters';
import RosterCellEditor, { type RosterShiftInput } from './RosterCellEditor';
import { emptyScheduleFilters, filterScheduleEmployees, type ScheduleEmployee } from '@/lib/scheduleEmployeeFilters';
import { indexRosterShifts, moveRosterPeriod, rosterDays, rosterDayTotals, type RosterPeriod, type RosterShift, type RosterTemplate } from '@/lib/rosterMatrix';
import { spanHours } from '@/lib/daySchedule';
import { groupLimitMessage } from '@/lib/groupCapacity';
import { cn } from '@/lib/utils';

async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const result = await page(offset, offset + 999);
    if (result.error) throw result.error;
    rows.push(...(result.data || []));
    if (!result.data || result.data.length < 1000) return rows;
  }
}

interface Cell { employee: ScheduleEmployee; date: Date }
export default function RosterMatrix({ revision = 0 }: { revision?: number }) {
  const { user, userRole } = useAuth();
  const { language } = useLanguage();
  const L = (ge: string, en: string) => language === 'en' ? en : ge;
  const locale = language === 'en' ? enUS : ka;
  const canManage = userRole === 'admin' || userRole === 'hr_manager';
  const [anchor, setAnchor] = useState(new Date());
  const [period, setPeriod] = useState<RosterPeriod>('week');
  const [employees, setEmployees] = useState<ScheduleEmployee[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [members, setMembers] = useState<{ group_id: string; employee_id: string }[]>([]);
  const [group, setGroup] = useState('all');
  const [templates, setTemplates] = useState<RosterTemplate[]>([]);
  const [shifts, setShifts] = useState<RosterShift[]>([]);
  const [filters, setFilters] = useState({ ...emptyScheduleFilters });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [cell, setCell] = useState<Cell | null>(null);
  const [restCell, setRestCell] = useState<Cell | null>(null);
  const requestVersion = useRef(0);
  const days = useMemo(() => rosterDays(anchor, period), [anchor, period]);
  const start = format(days[0], 'yyyy-MM-dd');
  const end = format(days[days.length - 1], 'yyyy-MM-dd');

  const load = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setFailed(false);
    try {
      const [staff, depts, teams, membership, scheduleTemplates, shiftTemplates, planned] = await Promise.all([
        readAll((from, to) => supabase.from('employees').select('id,full_name,position,department').eq('status', 'active').order('id').range(from, to)),
        readAll((from, to) => supabase.from('departments').select('id,name').eq('is_active', true).order('id').range(from, to)),
        readAll((from, to) => supabase.from('employee_groups').select('id,name').order('id').range(from, to)),
        readAll((from, to) => supabase.from('employee_group_members').select('group_id,employee_id').order('id').range(from, to)),
        readAll((from, to) => supabase.from('schedule_templates').select('*').order('id').range(from, to)),
        readAll((from, to) => supabase.from('shift_templates').select('*').eq('is_active', true).order('id').range(from, to)),
        readAll((from, to) => supabase.from('shift_schedules').select('id,employee_id,shift_date,shift_name,start_time,end_time,break_duration,notes').gte('shift_date', start).lte('shift_date', end).order('shift_date').order('id').range(from, to)),
      ]);
      if (version !== requestVersion.current) return;
      setEmployees(staff.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '')));
      setDepartments(depts.sort((a, b) => a.name.localeCompare(b.name)));
      setGroups(teams);
      setMembers(membership);
      setTemplates([...scheduleTemplates, ...shiftTemplates].sort((a, b) => a.name.localeCompare(b.name)));
      setShifts(planned);
    } catch {
      if (version === requestVersion.current) { setFailed(true); setShifts([]); }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [start, end]);
  useEffect(() => { void load(); return () => { requestVersion.current += 1; }; }, [load, revision]);
  useEffect(() => { setCell(null); }, [filters, group, start, end]);

  const visible = useMemo(() => {
    const groupIds = new Set(members.filter(member => member.group_id === group).map(member => member.employee_id));
    return filterScheduleEmployees(employees, filters).filter(employee => group === 'all' || groupIds.has(employee.id));
  }, [employees, filters, group, members]);
  const visibleIds = useMemo(() => new Set(visible.map(employee => employee.id)), [visible]);
  const visibleShifts = useMemo(() => shifts.filter(shift => visibleIds.has(shift.employee_id)), [shifts, visibleIds]);
  const index = useMemo(() => indexRosterShifts(visibleShifts), [visibleShifts]);
  const totals = useMemo(() => days.map(day => rosterDayTotals(visibleShifts, [...visibleIds], day)), [days, visibleShifts, visibleIds]);
  const hours = visibleShifts.reduce((sum, shift) => sum + spanHours(shift.start_time, shift.end_time, shift.break_duration || 0), 0);
  const cellShifts = (target: Cell) => index.get(`${target.employee.id}:${format(target.date, 'yyyy-MM-dd')}`) || [];

  const save = async (input: RosterShiftInput, shiftId?: string) => {
    if (!cell || !canManage || !user || busy) return;
    const target = cell;
    setBusy(true);
    try {
      const date = format(target.date, 'yyyy-MM-dd');
      // Re-read the day before editing; never overwrite or remove sibling shifts.
      const { data: existing, error: readError } = await supabase.from('shift_schedules').select('*').eq('employee_id', target.employee.id).eq('shift_date', date);
      if (readError) throw readError;
      const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
      const newStart = minutes(input.start_time);
      const newEnd = minutes(input.end_time) + (minutes(input.end_time) < newStart ? 1440 : 0);
      const conflict = (existing || []).some(shift => {
        if (shift.id === shiftId) return false;
        const from = minutes(shift.start_time);
        const to = minutes(shift.end_time) + (minutes(shift.end_time) < from ? 1440 : 0);
        return (newStart < to && newEnd > from) || Math.min(Math.abs(newStart - to), Math.abs(from - newEnd)) < 480;
      });
      if (conflict) { toast.error(L('ცვლები გადაფარულია ან მათ შორის დასვენება 8 საათზე ნაკლებია.', 'Shifts overlap or have less than 8 hours between them.')); return; }
      const payload = { ...input, shift_name: input.shift_name.trim() || null, notes: input.notes.trim() || null };
      const result = shiftId
        ? await supabase.from('shift_schedules').update(payload).eq('id', shiftId).eq('employee_id', target.employee.id).eq('shift_date', date).select('id').single()
        : await supabase.from('shift_schedules').insert({ ...payload, employee_id: target.employee.id, shift_date: date, created_by: user.id }).select('id').single();
      if (result.error) throw result.error;
      setCell(null);
      toast.success(L('ცვლა შენახულია', 'Shift saved'));
      await load();
    } catch (error) {
      const safeError = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? { message: error.message } : null;
      toast.error(groupLimitMessage(safeError, language) || L('ცვლის შენახვა ვერ მოხერხდა', 'Could not save the shift'));
    } finally { setBusy(false); }
  };

  const clearDay = async () => {
    if (!restCell || !canManage || busy) return;
    const target = restCell;
    const ids = cellShifts(target).map(shift => shift.id);
    if (!ids.length) { setRestCell(null); return; }
    setBusy(true);
    try {
      const { data, error } = await supabase.from('shift_schedules').delete().in('id', ids).eq('employee_id', target.employee.id).select('id');
      if (error || data?.length !== ids.length) throw error || new Error('delete_failed');
      setRestCell(null);
      setCell(null);
      toast.success(L('ამ დღის დაგეგმილი ცვლები მოხსნილია', 'Planned shifts removed for this day'));
      await load();
    } catch { toast.error(L('ცვლების მოხსნა ვერ მოხერხდა', 'Could not remove the shifts')); }
    finally { setBusy(false); }
  };

  const exportExcel = async () => {
    setExporting(true);
    try { const { exportRosterToExcel } = await import('@/lib/exportRosterToExcel'); await exportRosterToExcel(visible, visibleShifts, days, language); }
    catch { toast.error(L('ექსპორტი ვერ მოხერხდა', 'Export failed')); }
    finally { setExporting(false); }
  };
  const rangeLabel = period === 'month' ? format(anchor, 'MMMM yyyy', { locale }) : `${format(days[0], 'd MMM', { locale })} – ${format(days[days.length - 1], 'd MMM yyyy', { locale })}`;

  return <section className="min-w-0 space-y-4" aria-label={L('გრაფიკის მატრიცა', 'Roster matrix')}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-md border p-1" role="group" aria-label={L('პერიოდი', 'Period')}>
          {(['week', 'fortnight', 'month'] as RosterPeriod[]).map(value => <Button key={value} variant={period === value ? 'secondary' : 'ghost'} size="sm" className="h-8 px-3" aria-pressed={period === value} onClick={() => setPeriod(value)} disabled={busy}>{value === 'week' ? L('1 კვირა', '1 week') : value === 'fortnight' ? L('2 კვირა', '2 weeks') : L('თვე', 'Month')}</Button>)}
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" disabled={busy} aria-label={L('წინა პერიოდი', 'Previous period')} title={L('წინა პერიოდი', 'Previous period')} onClick={() => setAnchor(moveRosterPeriod(anchor, period, -1))}><ChevronLeft className="h-4 w-4" /></Button>
          <span className="min-w-0 text-center text-sm font-semibold">{rangeLabel}</span>
          <Button size="icon" variant="ghost" disabled={busy} aria-label={L('შემდეგი პერიოდი', 'Next period')} title={L('შემდეგი პერიოდი', 'Next period')} onClick={() => setAnchor(moveRosterPeriod(anchor, period, 1))}><ChevronRight className="h-4 w-4" /></Button>
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setAnchor(new Date())}>{L('დღეს', 'Today')}</Button>
      </div>
      <div className="flex items-center gap-2"><Button size="icon" variant="ghost" disabled={loading || busy} aria-label={L('განახლება', 'Refresh')} title={L('განახლება', 'Refresh')} onClick={() => void load()}><RotateCcw className="h-4 w-4" /></Button><Button variant="outline" size="sm" disabled={loading || failed || exporting || !visible.length} className="gap-2" onClick={exportExcel}>{exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Excel</Button></div>
    </div>
    <div className="space-y-3 border-y py-3">
      <ScheduleEmployeeFilters employees={employees} departments={departments} value={filters} onChange={setFilters} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2" aria-live="polite"><Badge variant="outline" className="gap-1.5"><Users className="h-3 w-3" />{visible.length} {L('თანამშრომელი', 'employees')}</Badge><Badge variant="outline">{visibleShifts.length} {L('ცვლა', 'shifts')}</Badge><Badge variant="outline">{hours.toFixed(1)} {L('სთ', 'h')}</Badge></div>
        <Select value={group} onValueChange={setGroup}><SelectTrigger className="w-full sm:w-52" aria-label={L('ჯგუფი', 'Group')}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{L('ყველა ჯგუფი', 'All groups')}</SelectItem>{groups.map(team => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}</SelectContent></Select>
      </div>
    </div>
    {loading ? <div className="flex items-center justify-center gap-2 py-20 text-muted-foreground" role="status"><Loader2 className="h-5 w-5 animate-spin" />{L('იტვირთება…', 'Loading…')}</div>
      : failed ? <div className="space-y-3 py-16 text-center" role="alert"><p>{L('გრაფიკების ჩატვირთვა ვერ მოხერხდა', 'Could not load schedules')}</p><Button variant="outline" onClick={() => void load()}>{L('ხელახლა ცდა', 'Retry')}</Button></div>
      : !visible.length ? <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground"><Users className="h-8 w-8" /><p>{L('თანამშრომლები ვერ მოიძებნა', 'No employees found')}</p><Button variant="outline" onClick={() => { setFilters({ ...emptyScheduleFilters }); setGroup('all'); }}>{L('ფილტრების გასუფთავება', 'Reset filters')}</Button></div>
      : <div className="max-h-[65vh] min-h-64 w-full overflow-auto rounded-md border" tabIndex={0} aria-label={L('ცვლების ცხრილი', 'Shift table')}>
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead><tr><th className="sticky left-0 top-0 z-30 min-w-44 border-b border-r bg-card px-3 py-3 text-left sm:min-w-60"><span className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" />{L('თანამშრომელი', 'Employee')}</span></th>
            {days.map(day => <th key={format(day, 'yyyy-MM-dd')} className={cn('sticky top-0 z-20 min-w-28 border-b border-r bg-card px-2 py-2 text-center font-medium', isSameDay(day, new Date()) && 'bg-primary text-primary-foreground')}><span className="block text-xs">{format(day, 'EEE', { locale })}</span><span className="block text-lg tabular-nums">{format(day, 'd')}</span><span className="block text-xs">{format(day, 'MMM', { locale })}</span></th>)}
            <th className="sticky top-0 z-20 min-w-20 border-b bg-card p-3">{L('სთ', 'Hours')}</th></tr></thead>
          <tbody>{visible.map(employee => {
            const employeeHours = days.reduce((sum, day) => sum + (index.get(`${employee.id}:${format(day, 'yyyy-MM-dd')}`) || []).reduce((total, shift) => total + spanHours(shift.start_time, shift.end_time, shift.break_duration || 0), 0), 0);
            return <tr key={employee.id} className="group">
              <th scope="row" className="sticky left-0 z-10 border-b border-r bg-card px-3 py-3 text-left group-hover:bg-muted"><div className="flex items-center gap-2"><Avatar className="hidden h-8 w-8 shrink-0 sm:flex"><AvatarFallback className="bg-muted text-xs font-medium">{(employee.full_name || '').split(' ').slice(0, 2).map(part => part[0]).join('')}</AvatarFallback></Avatar><div className="w-36 min-w-0 sm:w-44"><span className="block break-words text-xs font-semibold sm:text-sm">{employee.full_name}</span><span className="block break-words text-xs font-normal text-muted-foreground">{employee.position || '—'}</span></div></div></th>
              {days.map(day => {
                const date = format(day, 'yyyy-MM-dd');
                const entries = index.get(`${employee.id}:${date}`) || [];
                const active = cell?.employee.id === employee.id && format(cell.date, 'yyyy-MM-dd') === date;
                const label = `${employee.full_name}, ${format(day, 'd MMM yyyy', { locale })}`;
                const trigger = <Button variant="ghost" disabled={!canManage || busy} aria-label={label} title={entries.map(shift => `${shift.shift_name || ''} ${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)}`).join('\n') || L('ცვლის გარეშე', 'No shift')} className={cn('h-14 w-full flex-col gap-0.5 rounded-md px-1 py-1 text-xs font-normal', entries.length ? 'border border-primary/20 bg-primary/5 text-foreground hover:bg-primary/10' : 'text-muted-foreground hover:bg-muted')} onClick={() => setCell({ employee, date: day })}>
                  {entries.length ? <><span className="max-w-24 truncate font-medium">{entries[0].shift_name || L('ცვლა', 'Shift')}</span><span className="tabular-nums">{entries[0].start_time.slice(0, 5)}–{entries[0].end_time.slice(0, 5)}</span>{entries.length > 1 && <span className="text-primary">+{entries.length - 1}</span>}</> : <span className="flex items-center gap-1"><span>—</span>{canManage && <Plus className="h-3 w-3 opacity-0 group-hover:opacity-100" />}</span>}
                </Button>;
                return <td key={date} className={cn('border-b border-r px-1.5 py-1', (day.getDay() === 0 || day.getDay() === 6) && 'bg-muted/30', isSameDay(day, new Date()) && 'bg-primary/5')}>
                  {active ? <Popover open onOpenChange={open => { if (!open && !busy) setCell(null); }}><PopoverTrigger asChild>{trigger}</PopoverTrigger><PopoverContent className="max-h-[min(80vh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-2rem)] overflow-y-auto p-3" align="start" onInteractOutside={event => { if (busy || restCell) event.preventDefault(); }}><p className="mb-2 break-words text-xs text-muted-foreground">{label}</p><RosterCellEditor shifts={entries} templates={templates} date={day} busy={busy} onSave={save} onRest={() => setRestCell({ employee, date: day })} onClose={() => setCell(null)} /></PopoverContent></Popover> : trigger}
                </td>;
              })}<td className="border-b px-3 text-center font-semibold tabular-nums">{employeeHours.toFixed(1)}</td></tr>;
          })}</tbody>
          <tfoot><tr><th className="sticky bottom-0 left-0 z-30 border-r border-t bg-card px-3 py-2 text-left text-xs"><span className="flex items-center gap-1.5 text-success"><CalendarDays className="h-3 w-3" />{L('მუშაობს', 'Working')}</span><span className="mt-1 flex items-center gap-1.5 font-normal text-muted-foreground"><Moon className="h-3 w-3" />{L('ცვლის გარეშე', 'No shift')}</span></th>{totals.map((total, i) => <td key={i} className="sticky bottom-0 z-20 border-r border-t bg-card py-2 text-center text-xs tabular-nums"><span className="block font-semibold text-success">{total.working}</span><span className="mt-1 block text-muted-foreground">{total.unassigned}</span></td>)}<td className="sticky bottom-0 z-20 border-t bg-card px-3 text-center text-xs font-semibold tabular-nums">{hours.toFixed(1)}</td></tr></tfoot>
        </table>
      </div>}
    <AlertDialog open={!!restCell} onOpenChange={open => { if (!open && !busy) setRestCell(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{L('დასვენების დღე', 'Day off')}</AlertDialogTitle><AlertDialogDescription>{restCell?.employee.full_name} · {restCell && format(restCell.date, 'd MMM yyyy', { locale })}<br />{L('ამ დღის დაგეგმილი ცვლები მოიხსნება. დასწრებისა და ნამუშევარი საათების ჩანაწერები არ შეიცვლება.', 'Planned shifts for this day will be removed. Attendance and worked-hour records will not change.')}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>{L('გაუქმება', 'Cancel')}</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={event => { event.preventDefault(); void clearDay(); }}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{L('ცვლების მოხსნა', 'Remove shifts')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}