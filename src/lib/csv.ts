/** Minimal RFC-4180 CSV serialization with proper quoting. */
function escapeCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(","));
  // Prepend a BOM so Excel detects UTF-8.
  return "﻿" + lines.join("\r\n");
}
