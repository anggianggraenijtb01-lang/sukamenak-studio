/** Characters that make a spreadsheet treat a cell as a formula (CSV / formula injection, OWASP). */
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * Encodes one CSV cell (RFC 4180). Strings that start with a formula trigger are prefixed with an
 * apostrophe so Excel / Sheets / LibreOffice show them as text; fields containing separators, quotes
 * or line breaks are quoted with quotes doubled. Numbers and booleans are emitted verbatim.
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text: string;
  if (typeof value === 'number') text = Number.isFinite(value) ? String(value) : '';
  else if (typeof value === 'boolean') text = value ? 'true' : 'false';
  else if (value instanceof Date) text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
  else {
    text = String(value);
    if (FORMULA_START.test(text)) text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One CSV record terminated by CRLF. */
export const csvRow = (cells: readonly unknown[]): string => `${cells.map(csvCell).join(",")}\r\n`;

/**
 * Excel on Windows reads a UTF-8 CSV without a byte-order mark as the system code page, so "Rina — Desa
 * Sukamenak" arrives as mojibake. The BOM costs three bytes and makes the file open correctly.
 */
export const CSV_BOM = '\uFEFF';

/**
 * A timestamp as wall-clock time in `timeZone`, `YYYY-MM-DD HH:MM:SS`. The admin screens render WIB, so
 * exporting UTC made every exported row disagree with the table it was exported from.
 */
export function csvDateInZone(value: Date, timeZone: string): string {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(value);
  const at = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${at('year')}-${at('month')}-${at('day')} ${at('hour')}:${at('minute')}:${at('second')}`;
}
