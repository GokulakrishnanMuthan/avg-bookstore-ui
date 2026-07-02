/**
 * Serialize a Date to the string form the AVG backend expects (`*DateStr` fields).
 * The legacy UI formats reference dates as dd-mm-yyyy (sales.js lines 518-546), so
 * we use dd-MM-yyyy here. Centralized so the format is trivial to change once the
 * backend parser is confirmed during side-by-side verification.
 */
export function toDateStr(value: Date | string | null | undefined): string {
  if (!value) {
    return '';
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    return typeof value === 'string' ? value : '';
  }
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}
