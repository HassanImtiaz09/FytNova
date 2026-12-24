/** Turning times and typed numbers into text and back. */

/** "4:05", or "1:02:09" past an hour. */
export function clockText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/** "2 minutes 5 seconds", for screen readers. */
export function spokenTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const parts = [];
  if (minutes) parts.push(counted(minutes, "minute"));
  if (seconds || !minutes) parts.push(counted(seconds, "second"));
  return parts.join(" ");
}

/** Reads "12,5" and "12.5" alike. Null for an empty or unusable entry. */
export function parseEntry(text: string, decimals: number): number | null {
  const cleaned = text.trim().replace(",", ".");
  if (!/^\d*\.?\d*$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const factor = 10 ** decimals;
  return Math.round(Number(cleaned) * factor) / factor;
}

/** "1 workout", "3 workouts" */
export const counted = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** "a plan, 2 workouts and 1 check-in". Leaves out what is false. */
export function listed(parts: (string | false)[]): string {
  const there = parts.filter((part) => part !== false);
  return [there.slice(0, -1).join(", "), ...there.slice(-1)].filter(Boolean).join(" and ");
}
