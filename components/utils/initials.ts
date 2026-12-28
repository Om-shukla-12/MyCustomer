/**
 * Extracts up to 2 uppercase initials from a display name.
 * Uses code-point iteration so non-ASCII scripts do not split surrogate pairs.
 */
export function getInitials(name: string, fallback = '?'): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return fallback;

  const first = Array.from(parts[0])[0] ?? '';
  if (parts.length === 1) {
    return first.toUpperCase() || fallback;
  }

  const last = Array.from(parts[parts.length - 1])[0] ?? '';
  return `${first}${last}`.toUpperCase() || fallback;
}
