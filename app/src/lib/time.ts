import { t } from '../i18n';

const HOUR = 60;
const DAY = 24 * HOUR;

const two = (n: number) => String(n).padStart(2, '0');
const count = (n: number) => ({ n: String(n) });

export const timeOf = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;

/** "today", "Tue" within a week, else "24.11." */
export function dayName(date: Date): string {
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, because a day with a clock change has 23 or 25 hours.
  const days = Math.round((midnight(date) - midnight(new Date())) / 86_400_000);
  if (days === 0) return t('time.today');
  if (days === 1) return t('time.tomorrow');
  if (days === -1) return t('time.yesterday');
  if (Math.abs(days) < 7) return t('time.weekdays').split(' ')[date.getDay()];
  return `${date.getDate()}.${date.getMonth() + 1}.`;
}

export function timeAgo(ts: string | number): string {
  const minutes = Math.floor((Date.now() - new Date(ts).getTime()) / 60_000);
  if (minutes < 1) return t('time.now');
  if (minutes < HOUR) return t('time.minutesAgo', count(minutes));
  if (minutes < DAY) return t('time.hoursAgo', count(Math.floor(minutes / HOUR)));
  return t('time.daysAgo', count(Math.floor(minutes / DAY)));
}

/** For estimates, so deliberately rough. */
export function timeUntil(ts: string): string {
  const hours = (new Date(ts).getTime() - Date.now()) / 3_600_000;
  if (hours < 1) return t('time.withinHour');
  if (hours < 20) return t('time.inHours', count(Math.round(hours)));
  const days = Math.max(1, Math.round(hours / 24));
  return days === 1 ? t('time.inOneDay') : t('time.inDays', count(days));
}
