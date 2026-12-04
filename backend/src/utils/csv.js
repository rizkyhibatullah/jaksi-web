function escapeValue(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function rowsToCsv(headers, rows) {
  const lines = [
    headers.map((header) => escapeValue(header.label)).join(','),
    ...rows.map((row) =>
      headers.map((header) => escapeValue(row[header.key])).join(','),
    ),
  ];
  return `\ufeff${lines.join('\r\n')}\r\n`;
}
