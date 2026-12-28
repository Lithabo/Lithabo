// The times a workshop owner can book a demo, always in South African time.
import type { Q } from './db.ts';
import { isHoliday, today } from './rules.ts';

export const MINUTES = 20;
const TIMES = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'], DAYS = 10, NOTICE = 2 * 3600e3;
export const at = (d: string, t: string) => new Date(`${d}T${t}:00+02:00`); // South Africa has one time zone and no summer time
const show = (o: Intl.DateTimeFormatOptions) => (d: Date) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'Africa/Johannesburg' }).format(d);
export const longDay = show({ weekday: 'long', day: 'numeric', month: 'long' }), shortDay = show({ weekday: 'short', day: 'numeric', month: 'short' });
export const clock = (d: Date) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' }).format(d);
export const when = (d: Date) => `${longDay(d)} at ${clock(d)}`;

/** The next ten working days, with the times that nobody has taken. */
export async function openTimes(q: Q) {
  const taken = new Set((await q<{ at: Date }>("SELECT at FROM demo WHERE state <> 'cancelled' AND at > now()")).map(x => +x.at)), out: { day: string; times: string[] }[] = [];
  for (let d = new Date(today() + 'T12:00:00Z'), i = 0; out.length < DAYS && i < 40; i++, d = new Date(+d + 86400e3)) {
    const day = d.toISOString().slice(0, 10); if ([0, 6].includes(d.getUTCDay()) || isHoliday(day)) continue;
    const times = TIMES.filter(t => +at(day, t) > Date.now() + NOTICE && !taken.has(+at(day, t))); if (times.length) out.push({ day, times });
  }
  return out;
}
