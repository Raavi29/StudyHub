// Due dates are calendar days, not moments, so they are never passed to `new Date("YYYY-MM-DD")`:
// that means midnight in London and shows the wrong day in some time zones.

export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: string, n: number): string {
  const date = fromDay(day);
  date.setDate(date.getDate() + n);
  return toDay(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);
}

export function dueText(due: string, today: string): string {
  const days = daysBetween(today, due);
  if (days < -1) return `${-days} days late`;
  if (days === -1) return '1 day late';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

/** "14 Jan", the way a library stamps a date slip. */
export function stamp(day: string): string {
  const date = fromDay(day);
  return `${date.getDate()} ${date.toLocaleDateString('en-GB', { month: 'short' })}`;
}

export const weekday = (day: string) => fromDay(day).toLocaleDateString(undefined, { weekday: 'short' });
