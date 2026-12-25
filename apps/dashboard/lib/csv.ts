// A cell starting with = + - @ (or a tab/CR) runs as a formula in Excel and Sheets;
// prefix it with ' so a visitor-typed name can't execute anything.
function cell(value: unknown): string {
  let text = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
}
