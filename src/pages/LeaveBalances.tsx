import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Upload, Search, AlertTriangle, Users, CalendarClock, CalendarCheck, CalendarMinus, CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import { importLeaveBalancesFromExcel, ImportedLeaveRow } from '@/lib/importLeaveBalancesFromExcel';
import { matchEmployeeByName } from '@/lib/leaveBalance';

interface Emp { id: string; full_name: string; department: string | null; position: string | null }
interface Bal {
  id: string; employee_id: string; year: number; carried_over_days: number; annual_quota: number;
  used_months: Record<string, number>; total_used_days: number; remaining_days: number;
}

const MONTHS_KA = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const LeaveBalances = () => {
  const { userRole } = useAuth();
  const { language } = useLanguage();
  const ka = language !== 'en';
  const L = (k: string, e: string) => (ka ? k : e);
  const canManage = userRole === 'admin' || userRole === 'hr_manager';
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [search, setSearch] = useState('');
  const [emps, setEmps] = useState<Emp[]>([]);
  const [bals, setBals] = useState<Bal[]>([]);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<{ matched: (ImportedLeaveRow & { employee: Emp })[]; missing: ImportedLeaveRow[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: e }, { data: b }] = await Promise.all([
      supabase.from('employees').select('id, full_name, department, position').neq('status', 'deleted').order('full_name'),
      supabase.from('leave_balances').select('*').eq('year', year),
    ]);
    setEmps((e || []) as Emp[]);
    setBals((b || []) as unknown as Bal[]);
    setLoading(false);
  };
  useEffect(() => { load(); }, [year]);

  const rows = useMemo(() => {
    const byEmp = new Map(bals.map(b => [b.employee_id, b]));
    const q = search.toLocaleLowerCase('ka');
    return emps
      .filter(e => canManage ? true : byEmp.has(e.id))
      .filter(e => !q || e.full_name.toLocaleLowerCase('ka').includes(q) || (e.department || '').toLocaleLowerCase('ka').includes(q))
      .map(e => ({ emp: e, bal: byEmp.get(e.id) }));
  }, [emps, bals, search, canManage]);

  const stats = useMemo(() => {
    const s = { carry: 0, quota: 0, used: 0, remaining: 0 };
    bals.forEach(b => { s.carry += Number(b.carried_over_days); s.quota += Number(b.annual_quota); s.used += Number(b.total_used_days); s.remaining += Number(b.remaining_days); });
    return s;
  }, [bals]);

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const parsed = await importLeaveBalancesFromExcel(f);
      const matched: (ImportedLeaveRow & { employee: Emp })[] = [];
      const missing: ImportedLeaveRow[] = [];
      parsed.forEach(r => { const m = matchEmployeeByName(r.full_name, emps); m ? matched.push({ ...r, employee: m }) : missing.push(r); });
      setPreview({ matched, missing });
    } catch {
      toast.error(L('ფაილის წაკითხვა ვერ მოხერხდა. შეამოწმეთ სვეტები.', 'Could not read the file. Check the columns.'));
    } finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  const doImport = async () => {
    if (!preview?.matched.length) return;
    setSaving(true);
    const now = new Date().toISOString();
    const payload = preview.matched.map(r => ({
      employee_id: r.employee.id, year, carried_over_days: r.carried_over_days, annual_quota: r.annual_quota,
      used_months: r.used_months, imported_at: now,
    }));
    const { error } = await supabase.from('leave_balances').upsert(payload, { onConflict: 'employee_id,year' });
    setSaving(false);
    if (error) { toast.error(L('იმპორტი ვერ მოხერხდა', 'Import failed')); return; }
    toast.success(L(`დაიმპორტდა ${payload.length} ჩანაწერი`, `Imported ${payload.length} records`));
    setPreview(null);
    load();
  };

  const fmt = (n: number | undefined) => (n === undefined ? '—' : Number(n).toLocaleString(ka ? 'ka-GE' : 'en-US', { maximumFractionDigits: 2 }));
  const statCards = [
    { icon: Users, label: L('თანამშრომელი', 'Employees'), value: bals.length },
    { icon: CalendarPlus, label: L('გადმოტანილი ნაშთი', 'Carried over'), value: stats.carry },
    { icon: CalendarClock, label: L('წლიური კვოტა', 'Annual quota'), value: stats.quota },
    { icon: CalendarMinus, label: L('გამოყენებული', 'Used'), value: stats.used },
    { icon: CalendarCheck, label: L('ხელმისაწვდომი', 'Available'), value: stats.remaining },
  ];
  const months = ka ? MONTHS_KA : MONTHS_EN;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{L('შვებულების ნაშთები', 'Leave balances')}</h1>
          <p className="text-sm text-muted-foreground">{L('ანაზღაურებადი შვებულება სამუშაო დღეებით, უხელფასო — კალენდარული დღეებით', 'Paid leave in working days, unpaid in calendar days')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={String(year)} onValueChange={v => setYear(Number(v))}>
            <SelectTrigger className="w-28" aria-label={L('წელი', 'Year')}><SelectValue /></SelectTrigger>
            <SelectContent>{[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}</SelectContent>
          </Select>
          {canManage && (
            <>
              <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
              <Button onClick={() => fileRef.current?.click()}><Upload className="mr-2 h-4 w-4" />{L('იმპორტი (Excel)', 'Import (Excel)')}</Button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {statCards.map(s => (
          <Card key={s.label}><CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><s.icon className="h-4 w-4" />{s.label}</div>
            <div className="mt-1 text-2xl font-semibold">{fmt(s.value)}</div>
          </CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="text-base">{year}</CardTitle>
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder={L('ძებნა...', 'Search...')} value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader><TableRow>
              <TableHead className="min-w-[180px]">{L('თანამშრომელი', 'Employee')}</TableHead>
              <TableHead>{L('დეპარტამენტი', 'Department')}</TableHead>
              <TableHead>{L('პოზიცია', 'Position')}</TableHead>
              <TableHead className="text-right">{L('გადმოტ.', 'Carry')}</TableHead>
              <TableHead className="text-right">{L('კვოტა', 'Quota')}</TableHead>
              {months.map(m => <TableHead key={m} className="text-center">{m}</TableHead>)}
              <TableHead className="text-right">{L('სულ', 'Used')}</TableHead>
              <TableHead className="text-right">{L('ნაშთი', 'Left')}</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={19} className="py-8 text-center text-muted-foreground">{L('იტვირთება...', 'Loading...')}</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={19} className="py-8 text-center text-muted-foreground">{L('მონაცემები არ მოიძებნა', 'No data')}</TableCell></TableRow>
              ) : rows.map(({ emp, bal }) => (
                <TableRow key={emp.id}>
                  <TableCell className="font-medium">{emp.full_name}</TableCell>
                  <TableCell className="text-muted-foreground">{emp.department || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{emp.position || '—'}</TableCell>
                  <TableCell className="text-right">{fmt(bal?.carried_over_days)}</TableCell>
                  <TableCell className="text-right">{fmt(bal?.annual_quota)}</TableCell>
                  {months.map((_, i) => <TableCell key={i} className="text-center">{bal?.used_months?.[String(i + 1)] ? fmt(bal.used_months[String(i + 1)]) : ''}</TableCell>)}
                  <TableCell className="text-right">{fmt(bal?.total_used_days)}</TableCell>
                  <TableCell className={`text-right font-semibold ${bal && bal.remaining_days < 0 ? 'text-destructive' : ''}`}>{fmt(bal?.remaining_days)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!preview} onOpenChange={o => !o && setPreview(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{L('იმპორტის გადახედვა', 'Import preview')} — {year}</DialogTitle></DialogHeader>
          {preview && (
            <div className="space-y-4">
              <p className="text-sm">{L(`ნაპოვნია ${preview.matched.length} თანამშრომელი`, `${preview.matched.length} employees matched`)}</p>
              {preview.missing.length > 0 && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>{L(`ბაზაში ვერ მოიძებნა ${preview.missing.length} ადამიანი`, `${preview.missing.length} people not found`)}</AlertTitle>
                  <AlertDescription>
                    <p className="mb-2">{L('დაამატეთ ისინი თანამშრომლებში და გაიმეორეთ იმპორტი.', 'Add them as employees, then re-import.')}</p>
                    <ul className="space-y-1 text-sm">
                      {preview.missing.map((m, i) => <li key={i}>• <b>{m.full_name}</b>{m.department && ` — ${m.department}`}{m.position && `, ${m.position}`}</li>)}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
              {preview.matched.length > 0 && (
                <Table>
                  <TableHeader><TableRow>
                    <TableHead>{L('ფაილში', 'In file')}</TableHead><TableHead>{L('ბაზაში', 'In system')}</TableHead>
                    <TableHead className="text-right">{L('გადმოტ.', 'Carry')}</TableHead><TableHead className="text-right">{L('გამოყ.', 'Used')}</TableHead>
                  </TableRow></TableHeader>
                  <TableBody>{preview.matched.map((m, i) => (
                    <TableRow key={i}>
                      <TableCell>{m.full_name}</TableCell><TableCell>{m.employee.full_name}</TableCell>
                      <TableCell className="text-right">{fmt(m.carried_over_days)}</TableCell>
                      <TableCell className="text-right">{fmt(Object.values(m.used_months).reduce((a, b) => a + b, 0))}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>{L('გაუქმება', 'Cancel')}</Button>
            <Button onClick={doImport} disabled={saving || !preview?.matched.length}>{saving ? L('მიმდინარეობს...', 'Saving...') : L('იმპორტი', 'Import')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LeaveBalances;
