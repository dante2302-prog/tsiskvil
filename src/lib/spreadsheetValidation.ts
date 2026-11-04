import type ExcelJS from 'exceljs';

export const MAX_SPREADSHEET_BYTES = 5 * 1024 * 1024;
export const MAX_SPREADSHEET_ROWS = 5000;

export function validateSpreadsheetFile(file: Pick<File, 'name' | 'size' | 'type'>, allowCSV = false): void {
  if (file.size > MAX_SPREADSHEET_BYTES) throw new Error('ფაილი არ უნდა აღემატებოდეს 5 MB-ს');
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension !== 'xlsx' && !(allowCSV && extension === 'csv')) throw new Error('ფაილის ტიპი დაუშვებელია');
  const types = extension === 'csv'
    ? ['', 'text/csv', 'application/csv', 'application/vnd.ms-excel', 'text/plain']
    : ['', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'];
  if (!types.includes(file.type)) throw new Error('ფაილის ტიპი დაუშვებელია');
}

export function validateSpreadsheetBuffer(buffer: ArrayBuffer): void {
  if (buffer.byteLength > MAX_SPREADSHEET_BYTES) throw new Error('ფაილი არ უნდა აღემატებოდეს 5 MB-ს');
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new Error('Excel ფაილის ფორმატი არასწორია');
  }
}

export function validateSpreadsheetRows(workbook: ExcelJS.Workbook): void {
  let rows = 0;
  for (const worksheet of workbook.worksheets) {
    rows += Math.max(0, worksheet.rowCount - 1);
    if (rows > MAX_SPREADSHEET_ROWS) throw new Error('ფაილი არ უნდა შეიცავდეს 5000-ზე მეტ მონაცემთა მწკრივს');
  }
}