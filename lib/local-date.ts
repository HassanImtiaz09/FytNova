/** The local calendar day, as YYYY-MM-DD. Never use the UTC day for something a person did. */
export function localDateOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The same day moved by whole calendar days, so clock changes never skip one. */
export function shiftDate(day: string, by: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return localDateOf(new Date(year, month - 1, date + by));
}
