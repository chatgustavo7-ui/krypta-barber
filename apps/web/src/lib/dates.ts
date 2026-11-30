import { TZDate } from "@date-fns/tz";

/**
 * Date helpers with no database access, so client components can use them too.
 * Days are plain `yyyy-mm-dd` strings in the shop's local calendar.
 */

/**
 * Turns a calendar day plus minutes-from-midnight, as the shop experiences it,
 * into a real instant. Business hours are stored in the shop's local time, so a
 * server running in UTC must not read "09:00" as 09:00 UTC.
 */
export function localInstant(day: string, minutes: number, timezone: string) {
  const [y, m, d] = day.split("-").map(Number);
  const zoned = new TZDate(
    y,
    m - 1,
    d,
    Math.floor(minutes / 60),
    minutes % 60,
    0,
    0,
    timezone,
  );
  return new Date(zoned.getTime());
}

export function weekdayOf(day: string, timezone: string) {
  const [y, m, d] = day.split("-").map(Number);
  return new TZDate(y, m - 1, d, 12, 0, 0, 0, timezone).getDay();
}

/** Today in the shop's timezone, as yyyy-mm-dd. */
export function todayIn(timezone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Instante de N dias atrás, para recortes como "faltas nos últimos 30 dias". */
export function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

/** Quantos dias inteiros se passaram desde `date`. */
export function daysSince(date: Date) {
  return Math.floor((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
}

/** Quantos dias inteiros faltam até `date`, nunca negativo. */
export function daysUntil(date: Date) {
  return Math.max(0, Math.ceil((date.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
}

export function addDays(day: string, amount: number) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
