import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import { overtimeDecisionAccess, type OvertimeDecisionRow } from '@/lib/overtimeWorkflow';

export function OvertimeDecisionControls({ row, role, actor, employeeId, busy, onDecision }: {
  row: OvertimeDecisionRow;
  role: string | null;
  actor?: string;
  employeeId?: string;
  busy: boolean;
  onDecision: (decision: 'confirmed' | 'rejected' | 'approved', recommendation: boolean) => void;
}) {
  const { language } = useLanguage();
  const ka = language === 'ka';
  const access = overtimeDecisionAccess(role, actor, employeeId, row);
  if (!row.manager_decision && row.status !== 'pending') return null;
  return <div className="space-y-2">
    <Badge variant={row.manager_decision === 'rejected' ? 'destructive' : 'outline'}>
      {row.manager_decision === 'confirmed' ? (ka ? 'მენეჯერი ეთანხმება' : 'Manager recommends approval')
        : row.manager_decision === 'rejected' ? (ka ? 'მენეჯერი არ ეთანხმება' : 'Manager recommends rejection')
        : (ka ? 'მენეჯერის განხილვის მოლოდინში' : 'Awaiting manager review')}
    </Badge>
    {row.manager_reviewed_at && <div className="text-xs text-muted-foreground">{new Date(row.manager_reviewed_at).toLocaleString(ka ? 'ka-GE' : 'en-GB')}</div>}
    {(access.recommend || access.finalize) && <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={busy || (access.recommend && row.manager_decision === 'confirmed')} onClick={() => onDecision(access.recommend ? 'confirmed' : 'approved', access.recommend)}>
        <Check className="mr-1 h-4 w-4" />{access.recommend ? (ka ? 'ვეთანხმები' : 'Recommend approval') : (ka ? 'საბოლოო დამტკიცება' : 'Final approval')}
      </Button>
      <Button size="sm" variant="destructive" disabled={busy || (access.recommend && row.manager_decision === 'rejected')} onClick={() => onDecision('rejected', access.recommend)}>
        <X className="mr-1 h-4 w-4" />{access.recommend ? (ka ? 'არ ვეთანხმები' : 'Recommend rejection') : (ka ? 'საბოლოო უარყოფა' : 'Final rejection')}
      </Button>
    </div>}
  </div>;
}