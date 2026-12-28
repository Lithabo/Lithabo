import type { Context } from 'hono';
import type { User } from './auth.ts';

export type Env = { Variables: { user: User | null } };
export type C = Context<Env>;
export class Oops extends Error {}
export const text = (v: unknown, name: string, max = 120) => {
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!s) throw new Oops(`Fill in: ${name}.`);
  if (s.length > max) throw new Oops(`${name} is too long.`);
  return s;
};
export const maybe = (v: unknown, name: string, max = 120) => String(v ?? '').trim() ? text(v, name, max) : '';
export const long = (v: unknown, name: string, max: number, must = true) => {
  const s = String(v ?? '').replace(/\r\n/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
  if (must && !s) throw new Oops(`Fill in: ${name}.`);
  if (s.length > max) throw new Oops(`${name} is too long. Use ${max} letters or fewer.`);
  return s;
};
export const emailOf = (v: unknown) => { const e = text(v, 'Email', 254).toLowerCase(); if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(e)) throw new Oops('That email address does not look right.'); return e; };
export const phoneOf = (v: unknown) => { const p = text(v, 'Phone', 24); if (!/^\+?[\d\s()-]{9,24}$/.test(p) || p.replace(/\D/g, '').length < 9) throw new Oops('That phone number does not look right.'); return p; };
export const newPassword = (v: unknown) => { const p = String(v ?? ''); if (p.length < 12) throw new Oops('Use a password of at least 12 characters.'); if (p.length > 200) throw new Oops('That password is too long.'); return p; };
export const centsOf = (v: unknown, name: string, { min = 100, max = 10_000_000 } = {}) => {
  const s = String(v ?? '').trim().replace(/^R\s*/i, '').replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) throw new Oops(`${name}: type an amount in rand, like 850 or 850.50.`);
  const c = Math.round(Number(s) * 100); if (c < min || c > max) throw new Oops(`${name} is outside what we allow.`); return c;
};
export const uuid = (v: unknown) => { const s = String(v ?? ''); if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s)) throw new Oops('We cannot find that.'); return s; };
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(new Date());
/** A real calendar day, from today up to a year ahead. */
export const dayOf = (v: unknown, name: string) => {
  const s = String(v ?? ''), d = new Date(s + 'T12:00:00Z');
  if (!/^20\d\d-\d\d-\d\d$/.test(s) || isNaN(+d) || d.toISOString().slice(0, 10) !== s) throw new Oops(`${name}: choose a day.`);
  if (s < today() || +d > Date.now() + 366 * 86400e3) throw new Oops(`${name}: choose a day from today up to a year ahead.`);
  return s;
};
export const hoursOf = (from: unknown, to: unknown, name: string) => {
  const a = String(from ?? ''), b = String(to ?? ''); if (!a && !b) return '';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(b) || b <= a) throw new Oops(`${name}: check the opening and closing times.`);
  return `${a}-${b}`;
};
export const provinces = ['Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo', 'Mpumalanga', 'North West', 'Northern Cape', 'Western Cape'];
export const provinceOf = (v: unknown) => { const p = text(v, 'Province'); if (!provinces.includes(p)) throw new Oops('Choose a province.'); return p; };
export const kinds = ['Service and oil change', 'Brakes', 'Engine and warning lights', 'Clutch and gearbox', 'Suspension and steering', 'Battery and electrical', 'Air conditioning', 'Exhaust', 'Tyres and wheel alignment', 'Panel beating and paint', 'Roadworthy repairs', 'Breakdown call-out'];
export const NOT_SURE = 'I am not sure';
export const colours = ['blue', 'yellow', 'red', 'green', 'white', 'black'];
export const slugOf = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 38);
/** A hidden box that people never see, and a form that was sent faster than anybody can type. */
export const notSpam = (f: Record<string, unknown>) => { const t = Number(f.opened); if (String(f.website ?? '') || (t > 0 && Date.now() - t < 2000)) throw new Oops('That was very quick. Check the form and send it again.'); };

/** South African public holidays. One that falls on a Sunday moves to the Monday. */
export function isHoliday(s: string) {
  const d = new Date(s + 'T12:00:00Z'), y = d.getUTCFullYear(), fixed = ['01-01', '03-21', '04-27', '05-01', '06-16', '08-09', '09-24', '12-16', '12-25', '12-26'];
  if (fixed.includes(s.slice(5))) return true;
  if (d.getUTCDay() === 1 && fixed.includes(new Date(+d - 86400e3).toISOString().slice(5, 10))) return true;
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  const easter = Date.UTC(y, Math.floor(n / 31) - 1, (n % 31) + 1, 12);
  return +d === easter - 2 * 86400e3 || +d === easter + 86400e3;
}
export const hoursOn = (w: any, s: string): string => isHoliday(s) ? w.holiday : [w.sun, w.week, w.week, w.week, w.week, w.week, w.sat][new Date(s + 'T12:00:00Z').getUTCDay()];
/** "Open now until 17:00", worked out in South African time. */
export function openWords(w: any, now = new Date()) {
  const at = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', hour: '2-digit', minute: '2-digit' }).format(now), date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Johannesburg' }).format(now), [a, b] = (hoursOn(w, date) || '').split('-');
  if (!a) return { open: false, say: 'Closed today' };
  return at < a ? { open: false, say: `Opens today at ${a}` } : at < b ? { open: true, say: `Open now until ${b}` } : { open: false, say: 'Closed for today' };
}
