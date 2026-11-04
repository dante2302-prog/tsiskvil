import { expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { MAX_SPREADSHEET_BYTES, validateSpreadsheetFile, validateSpreadsheetRows } from './spreadsheetValidation';
import { XLSX } from './xlsxCompat';

it('allows 5 MB exactly but rejects larger files', () => {
  expect(() => validateSpreadsheetFile({ name: 'a.xlsx', size: MAX_SPREADSHEET_BYTES, type: '' })).not.toThrow();
  expect(() => validateSpreadsheetFile({ name: 'a.xlsx', size: MAX_SPREADSHEET_BYTES + 1, type: '' })).toThrow();
});
it('rejects unknown extensions and conflicting MIME types', () => {
  expect(() => validateSpreadsheetFile({ name: 'a.exe', size: 20, type: '' })).toThrow();
  expect(() => validateSpreadsheetFile({ name: 'a.xlsx', size: 20, type: 'text/html' })).toThrow();
});
it('allows 5000 data rows and rejects 5001', () => {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Data'); ws.addRow(['Name']);
  for (let n = 0; n < 5000; n++) ws.addRow(['Person']);
  expect(() => validateSpreadsheetRows(wb)).not.toThrow();
  ws.addRow(['Person']); expect(() => validateSpreadsheetRows(wb)).toThrow();
});
it('round-trips ExcelJS data through the compatibility API', async () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ Name: 'Person', Hours: 8 }]), 'Data');
  const bytes = await wb.xlsx.writeBuffer();
  const parsed = await XLSX.read(new Uint8Array(bytes).buffer);
  expect(parsed.SheetNames).toEqual(['Data']);
  expect(XLSX.utils.sheet_to_json(parsed.Sheets.Data)).toEqual([{ Name: 'Person', Hours: 8 }]);
});