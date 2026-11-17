import ExcelJS from 'exceljs';
import { validateSpreadsheetFile, validateSpreadsheetBuffer, validateSpreadsheetRows } from './spreadsheetValidation';

export interface ImportedLeaveRow {
  full_name: string;
  department: string;
  position: string;
  carried_over_days: number;
  annual_quota: number;
  used_months: Record<string, number>;
}

const MONTHS = [
  ['იან', 'jan'], ['თებ', 'feb'], ['მარ', 'mar'], ['აპრ', 'apr'], ['მაი', 'may'], ['ივნ', 'jun'],
  ['ივლ', 'jul'], ['აგვ', 'aug'], ['სექ', 'sep'], ['ოქტ', 'oct'], ['ნოე', 'nov'], ['დეკ', 'dec'],
];

const cellText = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'object') {
    const o = v as any;
    if (o.richText) return o.richText.map((r: any) => r.text).join('');
    if ('result' in o) return String(o.result ?? '');
    if (o.text) return String(o.text);
  }
  return String(v);
};
const num = (v: unknown) => { const n = parseFloat(cellText(v).replace(',', '.')); return Number.isFinite(n) ? n : 0; };

export async function importLeaveBalancesFromExcel(file: File): Promise<ImportedLeaveRow[]> {
  validateSpreadsheetFile(file);
  const buffer = await file.arrayBuffer();
  validateSpreadsheetBuffer(buffer);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  validateSpreadsheetRows(wb);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('No worksheet');

  // Find header row (first row containing a name column) within first 10 rows
  let headerRow = 1;
  const cols: { name?: number; first?: number; last?: number; dept?: number; pos?: number; carry?: number; quota?: number; months: Record<number, number> } = { months: {} };
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const found: typeof cols = { months: {} };
    ws.getRow(r).eachCell((c, i) => {
      const h = cellText(c.value).toLocaleLowerCase('ka').trim();
      if (!h) return;
      if (/სახელი.*გვარი|გვარი.*სახელი|full ?name|თანამშრომ/.test(h)) found.name = i;
      else if (/^გვარი|last ?name|surname/.test(h)) found.last = i;
      else if (/^სახელი|first ?name/.test(h)) found.first = i;
      else if (/დეპარტ|department|სტრუქტ/.test(h)) found.dept = i;
      else if (/პოზიც|თანამდებ|position/.test(h)) found.pos = i;
      else if (/გადმო|ნაშთ|carr/.test(h)) found.carry = i;
      else if (/კვოტ|quota|^24$/.test(h)) found.quota = i;
      else {
        const asNum = /^(\d{1,2})$/.exec(h);
        const mi = asNum ? Number(asNum[1]) : MONTHS.findIndex(([ka, en]) => h.startsWith(ka) || h.startsWith(en)) + 1;
        if (mi >= 1 && mi <= 12 && found.months[mi] === undefined) found.months[mi] = i;
      }
    });
    if (found.name || found.last || found.first) { Object.assign(cols, found); headerRow = r; break; }
  }
  if (!cols.name && !cols.last && !cols.first) throw new Error('NAME_COLUMN_MISSING');

  const out: ImportedLeaveRow[] = [];
  ws.eachRow((row, r) => {
    if (r <= headerRow) return;
    const v = (i?: number) => (i ? cellText(row.getCell(i).value).trim() : '');
    const full_name = cols.name ? v(cols.name) : [v(cols.first), v(cols.last)].filter(Boolean).join(' ');
    if (!full_name || /სულ|ჯამი|total/i.test(full_name)) return;
    const used_months: Record<string, number> = {};
    for (let m = 1; m <= 12; m++) {
      const i = cols.months[m];
      const n = i ? num(row.getCell(i).value) : 0;
      if (n) used_months[String(m)] = n;
    }
    out.push({
      full_name,
      department: v(cols.dept),
      position: v(cols.pos),
      carried_over_days: cols.carry ? num(row.getCell(cols.carry).value) : 0,
      annual_quota: cols.quota ? num(row.getCell(cols.quota).value) || 24 : 24,
      used_months,
    });
  });
  return out;
}
