import { useState } from 'react';
import { Clock, Loader2, Moon, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguage } from '@/contexts/LanguageContext';
import { rosterTemplateTimes, type RosterShift, type RosterTemplate } from '@/lib/rosterMatrix';
import { spanHours } from '@/lib/daySchedule';

export interface RosterShiftInput { shift_name: string; start_time: string; end_time: string; break_duration: number; notes: string }

interface Props {
  shifts: RosterShift[];
  templates: RosterTemplate[];
  date: Date;
  busy: boolean;
  onSave: (input: RosterShiftInput, shiftId?: string) => void;
  onRest: () => void;
  onClose: () => void;
}

export default function RosterCellEditor({ shifts, templates, date, busy, onSave, onRest, onClose }: Props) {
  const { language } = useLanguage();
  const L = (ge: string, en: string) => language === 'en' ? en : ge;
  const first = shifts[0];
  const [editingId, setEditingId] = useState(first?.id || 'new');
  const [input, setInput] = useState<RosterShiftInput>({ shift_name: first?.shift_name || '', start_time: first?.start_time.slice(0, 5) || '09:00', end_time: first?.end_time.slice(0, 5) || '18:00', break_duration: first?.break_duration || 0, notes: first?.notes || '' });
  const chooseShift = (id: string) => {
    setEditingId(id);
    const shift = shifts.find(item => item.id === id);
    setInput({ shift_name: shift?.shift_name || '', start_time: shift?.start_time.slice(0, 5) || '09:00', end_time: shift?.end_time.slice(0, 5) || '18:00', break_duration: shift?.break_duration || 0, notes: shift?.notes || '' });
  };
  const hours = spanHours(input.start_time, input.end_time, input.break_duration);
  return <form className="space-y-3" onSubmit={event => { event.preventDefault(); if (hours > 0) onSave(input, editingId === 'new' ? undefined : editingId); }}>
    <div className="flex items-center justify-between gap-2 border-b pb-2">
      <span className="text-sm font-semibold">{L('ცვლის რედაქტირება', 'Edit shift')}</span>
      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={onClose} disabled={busy} aria-label={L('დახურვა', 'Close')}><X className="h-4 w-4" /></Button>
    </div>
    {shifts.length > 0 && <Select value={editingId} onValueChange={chooseShift} disabled={busy}>
      <SelectTrigger aria-label={L('ცვლის არჩევა', 'Choose shift')}><SelectValue /></SelectTrigger>
      <SelectContent>{shifts.map(shift => <SelectItem key={shift.id} value={shift.id}>{shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)}</SelectItem>)}<SelectItem value="new">{L('ახალი ცვლა', 'New shift')}</SelectItem></SelectContent>
    </Select>}
    <div className="space-y-1">
      <span className="block text-xs font-medium text-muted-foreground">{L('ცვლების შაბლონები', 'Shift templates')}</span>
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {templates.length === 0 && <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">{L('ცვლების შაბლონი არ არის — დრო ხელით მიუთითეთ', 'No shift templates — enter the times manually')}</p>}
        {templates.map(template => {
        const times = rosterTemplateTimes(template, date);
        return <Button key={template.id} type="button" variant="ghost" disabled={!times || busy} className="h-auto w-full justify-start gap-2 px-2 py-2 text-left" onClick={() => { if (times) setInput({ ...input, ...times, shift_name: template.name }); }}>
          <Clock className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0"><span className="block whitespace-normal text-xs font-medium">{template.name}</span><span className="block text-xs text-muted-foreground">{times ? `${times.start_time}–${times.end_time}` : L('დასვენების დღე', 'Day off')}</span></span>
        </Button>;
        })}
      </div>
    </div>
    <div className="space-y-1"><Label htmlFor="roster-shift-name">{L('ცვლის სახელი', 'Shift name')}</Label><Input id="roster-shift-name" value={input.shift_name} disabled={busy} onChange={event => setInput({ ...input, shift_name: event.target.value })} /></div>
    <div className="grid grid-cols-2 gap-2">
      <div className="space-y-1"><Label htmlFor="roster-start">{L('დაწყება', 'Start')}</Label><Input id="roster-start" type="time" required value={input.start_time} disabled={busy} onChange={event => setInput({ ...input, start_time: event.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="roster-end">{L('დასრულება', 'End')}</Label><Input id="roster-end" type="time" required value={input.end_time} disabled={busy} onChange={event => setInput({ ...input, end_time: event.target.value })} /></div>
    </div>
    <div className="flex items-end gap-3"><div className="min-w-0 flex-1 space-y-1"><Label htmlFor="roster-break">{L('შესვენება (წთ)', 'Break (min)')}</Label><Input id="roster-break" type="number" min="0" max="1439" required value={input.break_duration} disabled={busy} onChange={event => setInput({ ...input, break_duration: Number(event.target.value) })} /></div><span className="pb-2 text-sm tabular-nums">{hours.toFixed(1)} {L('სთ', 'h')}</span></div>
    <div className="space-y-1"><Label htmlFor="roster-notes">{L('შენიშვნა', 'Notes')}</Label><Input id="roster-notes" value={input.notes} disabled={busy} onChange={event => setInput({ ...input, notes: event.target.value })} /></div>
    <div className="flex gap-2 border-t pt-3">
      <Button type="button" variant="outline" className="flex-1 gap-2" disabled={busy || shifts.length === 0} onClick={onRest}><Moon className="h-4 w-4" />{L('დასვენება', 'Day off')}</Button>
      <Button type="submit" className="flex-1 gap-2" disabled={busy || hours <= 0}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{L('შენახვა', 'Save')}</Button>
    </div>
  </form>;
}