import ExcelJS from 'exceljs';
import { format } from 'date-fns';
import { ka, enUS } from 'date-fns/locale';
import { spanHours } from './daySchedule';
import { indexRosterShifts, rosterDayTotals, type RosterShift } from './rosterMatrix';
import type { ScheduleEmployee } from './scheduleEmployeeFilters';

export async function exportRosterToExcel(employees: ScheduleEmployee[], shifts: RosterShift[], days: Date[], language: string) {
  if (!days.length) return;
  const L = (ge: string, en: string) => language === 'en' ? en : ge;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(L('გრაფიკები და ცვლები', 'Schedules & shifts'));
  const index = indexRosterShifts(shifts);
  sheet.addRow([L('პერიოდი', 'Period'), `${format(days[0], 'dd.MM.yyyy')} – ${format(days[days.length - 1], 'dd.MM.yyyy')}`]);
  sheet.addRow([]);
  const header = sheet.addRow([L('თანამშრომელი', 'Employee'), L('დეპარტამენტი', 'Department'), L('პოზიცია', 'Position'), ...days.map(day => format(day, 'dd MMM EEE', { locale: language === 'en' ? enUS : ka })), L('სულ საათები', 'Total hours')]);
  header.font = { bold: true };
  for (const employee of employees) {
    let hours = 0;
    const cells = days.map(day => {
      const entries = index.get(`${employee.id}:${format(day, 'yyyy-MM-dd')}`) || [];
      hours += entries.reduce((sum, shift) => sum + spanHours(shift.start_time, shift.end_time, shift.break_duration || 0), 0);
      return entries.map(shift => `${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)}`).join('\n') || '—';
    });
    sheet.addRow([employee.full_name, employee.department, employee.position, ...cells, Math.round(hours * 100) / 100]);
  }
  const ids = employees.map(employee => employee.id);
  sheet.addRow([L('მუშაობს', 'Working'), '', '', ...days.map(day => rosterDayTotals(shifts, ids, day).working)]);
  sheet.addRow([L('ცვლის გარეშე', 'No shift'), '', '', ...days.map(day => rosterDayTotals(shifts, ids, day).unassigned)]);
  sheet.addRow([L('საათები', 'Hours'), '', '', ...days.map(day => rosterDayTotals(shifts, ids, day).hours)]);
  sheet.columns.forEach((column, index) => { column.width = index < 3 ? 28 : 18; });
  sheet.eachRow(row => { row.alignment = { vertical: 'middle', wrapText: true }; });
  sheet.views = [{ state: 'frozen', xSplit: 3, ySplit: 3 }];
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `roster-${format(days[0], 'yyyy-MM-dd')}-${format(days[days.length - 1], 'yyyy-MM-dd')}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}