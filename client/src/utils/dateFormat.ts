/**
 * Formats any date input (ISO string, YYYY-MM-DD, Date object, timestamp)
 * into a consistent DD/MM/YY string (e.g., "30/11/26").
 */
export function formatDateDDMMYY(
  input: string | Date | number | null | undefined,
  fallback = '—',
): string {
  if (input === null || input === undefined || input === '') return fallback;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    // Handle pure YYYY-MM-DD without timezone shifts
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (ymdMatch) {
      const yy = ymdMatch[1]!.slice(-2);
      const mm = ymdMatch[2]!;
      const dd = ymdMatch[3]!;
      return `${dd}/${mm}/${yy}`;
    }
  }

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return typeof input === 'string' ? input : fallback;

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

/**
 * Formats a date/time value into "DD/MM/YY, HH:mm".
 */
export function formatDateTimeDDMMYY(
  input: string | Date | number | null | undefined,
  fallback = '—',
): string {
  if (input === null || input === undefined || input === '') return fallback;

  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return typeof input === 'string' ? input : fallback;

  const datePart = formatDateDDMMYY(d, fallback);
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${datePart}, ${hh}:${min}`;
}

