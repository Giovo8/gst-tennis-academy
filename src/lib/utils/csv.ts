/**
 * Esportazione CSV lato browser, leggibile da Excel in italiano:
 * separatore `;`, BOM UTF-8 (accenti corretti) e celle tra virgolette.
 */

function escapeCsvCell(value: string | number | null | undefined): string {
  let text = value == null ? '' : String(value);
  // Testo che Excel leggerebbe come formula (es. note scritte dagli utenti): resta testo
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows.map((row) => row.map(escapeCsvCell).join(';')).join('\r\n');
}

export function downloadCsv(
  filename: string,
  rows: Array<Array<string | number | null | undefined>>,
): void {
  const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
