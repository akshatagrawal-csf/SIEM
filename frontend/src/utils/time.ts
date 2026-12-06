import { format, formatDistanceToNow } from "date-fns";

/**
 * Parse a backend UTC timestamp into a Date object exactly once.
 * Naive ISO-8601 strings (without 'Z' or +/-HH:MM) are interpreted as UTC.
 * Date-only strings ("YYYY-MM-DD") are preserved as local calendar dates.
 */
export function parseUtcTimestamp(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  const raw = value.trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  const isoLike = raw.includes(" ") && !raw.includes("T") ? raw.replace(" ", "T") : raw;
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(isoLike);
  const normalized = hasZone ? isoLike : `${isoLike}Z`;

  const parsed = new Date(normalized);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format a UTC timestamp once into the browser's local timezone (e.g., Asia/Kolkata).
 */
export function formatLocalTimestamp(
  value?: string | Date | null,
  pattern: string = "yyyy-MM-dd HH:mm:ss",
  fallback: string = "N/A",
): string {
  const parsed = parseUtcTimestamp(value);
  if (!parsed) return fallback;
  return format(parsed, pattern);
}

/**
 * Format relative time (e.g. "2 minutes ago") from a UTC timestamp.
 */
export function formatRelativeTimestamp(
  value?: string | Date | null,
  fallback: string = "Just now",
): string {
  const parsed = parseUtcTimestamp(value);
  if (!parsed) return fallback;
  return formatDistanceToNow(parsed, { addSuffix: true });
}
