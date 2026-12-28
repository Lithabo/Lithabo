import { raw } from 'hono/html';
import type { Child } from 'hono/jsx';
import type { User } from './auth.ts';
import { openWords } from './rules.ts';

export const NAME = "Mfana's Mechanic";
export const day = (d: string | Date | null) => d ? new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Johannesburg' }).format(typeof d === 'string' ? new Date(d.slice(0, 10) + 'T12:00:00Z') : d) : '';
export const dayTime = (d: Date) => new Intl.DateTimeFormat('en-ZA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' }).format(d);
export const rand = (cents: number) => 'R' + (cents / 100).toFixed(cents % 100 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
export const many = (n: number, one: string, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const wa = (phone: string, say: string) => `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '27')}?text=${encodeURIComponent(say)}`;
export const tel = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '');
export const inPractice = () => process.env.REVIEW === '1';
const about = 'Find a mechanic near you, see what a repair costs before it starts, and approve it from your phone.';

export const Mark = () => <svg viewBox="1 3 62 60" aria-hidden="true"><path d="M14 24V56M50 24V56" stroke="currentColor" stroke-width="9" stroke-linecap="round" /><path class="v" d="M17 25 32 44 47 25" fill="none" stroke-width="9" stroke-linejoin="round" stroke-linecap="round" /><path d="M3.5 15.5A10.5 10.5 0 0 0 24.5 15.5A10.5 10.5 0 0 0 18.6 6.1V14.4L14 17.2 9.4 14.4V6.1A10.5 10.5 0 0 0 3.5 15.5ZM39.5 15.5A10.5 10.5 0 0 0 60.5 15.5A10.5 10.5 0 0 0 54.6 6.1V14.4L50 17.2 45.4 14.4V6.1A10.5 10.5 0 0 0 39.5 15.5Z" fill="currentColor" /></svg>;
const Brand = () => <a class="brand" href="/"><Mark /><span><b>Mfana's</b> Mechanic</span></a>;
export function Page({ title, user, children, index, note = about }: { title: string; user?: User | null; children: Child; index?: boolean; note?: string }) {
  const u = user?.checked ? user : null;
  const Mine = () => u ? <>{u.workshop_id && <a href="/desk">My workshop</a>}{u.role === 'platform' && <a href="/control">Control</a>}<form method="post" action="/logout"><button class="as-link">Log out</button></form></> : <a href="/login">Log in</a>;
  return <>{raw('<!doctype html>')}<html lang="en-ZA"><head>
    <meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
    <title>{title === NAME ? `${NAME} | Find a mechanic you can trust with the price` : `${title} | ${NAME}`}</title><meta name="description" content={note} />
    {(!index || inPractice()) && <meta name="robots" content="noindex" />}
    <meta name="theme-color" content="#ffffff" /><link rel="icon" href="/icon.svg" type="image/svg+xml" /><link rel="preload" href="/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin="" />
    <link rel="stylesheet" href="/style.css" /><script src="/site.js" defer></script></head><body>
    <a class="skip" href="#main">Skip to the page</a>
    {inPractice() && <p class="practice"><b>Practice site</b>Please do not book a real repair here yet.</p>}
    <header class="top"><div class="w"><Brand />
      <nav id="nav" aria-label="Main"><a href="/workshops">Find a workshop</a><a href="/#how">How it works</a>{!u && <a href="/#for-workshops">For workshops</a>}<span class="gap"></span><Mine /></nav>
      {!u && <a class="btn" href="/demo">Book a demo</a>}<button type="button" id="mb" aria-expanded="false" aria-controls="nav">Menu</button></div></header>
    <main id="main">{children}</main>
    <footer><div class="w"><div class="cols"><div><Brand /><p>Find a mechanic near you and see the price before the work starts.</p></div>
      <nav aria-label="For drivers"><b>For drivers</b><a href="/workshops">Find a workshop</a><a href="/#how">How it works</a><a href="/help">Help</a></nav><nav aria-label="For workshops"><b>For workshops</b><a href="/demo">Book a demo</a><a href="/join">List your workshop</a><a href="/login">Log in</a></nav><nav aria-label="Rules"><b>Rules</b><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></div>
      <p class="legal">© 2017 Lithabo Holdings. Developed by <a href="https://libotech.ai" target="_blank" rel="noopener">LiboTech</a>.</p></div></footer>
  </body></html></>;
}
export const Note = ({ ok, bad }: { ok?: string | null; bad?: string | null }) => bad ? <p class="msg bad" role="alert">{bad}</p> : ok ? <p class="msg ok" role="status">{ok}</p> : null;
export function Field({ label, name, hint, optional, ...rest }: { label: string; name: string; hint?: string; optional?: boolean; [k: string]: any }) {
  return <label>{label}{optional && <span class="opt"> (optional)</span>}<input name={name} required={!optional} {...rest} />{hint && <small>{hint}</small>}</label>;
}
/** Boxes that people never see, so that robots give themselves away. */
export const Guard = () => <><p class="hp" aria-hidden="true"><label>Website<input name="website" tabindex={-1} autocomplete="off" /></label></p><input type="hidden" name="opened" value={String(Date.now())} /></>;
export const Select = ({ label, name, options, value, any }: { label: string; name: string; options: (string | [string, string])[]; value?: string; any?: string }) =>
  <label>{label}<select name={name} required={!any}>{any ? <option value="">{any}</option> : !value && <option value="">Choose</option>}{options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return <option value={v} selected={v === value}>{t}</option>; })}</select></label>;
export const Pill = ({ children, on }: { children: Child; on?: boolean }) => <b class={'pill' + (on ? ' on' : '')}>{children}</b>;
export const Head = ({ title, children }: { title: string; children?: Child }) => <div class="head"><div class="w"><h1>{title}</h1>{children}</div></div>;

/** The painted board outside a workshop. Every workshop has one, so nobody needs a photo to look good. */
export const Board = ({ w, tag: Tag = 'h3', href }: { w: any; tag?: any; href?: string }) => <div class={`board ${w.colour}`}><Tag>{href ? <a href={href}>{w.name}</a> : w.name}</Tag><p>{w.town}</p></div>;
export const Stars = ({ n, of }: { n: number | null; of: number }) => of ? <span class="stars"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8z" /></svg>{Number(n).toFixed(1)} <small>from {many(of, 'customer')}</small></span> : <span class="stars unrated">No reviews yet</span>;
export const Open = ({ w }: { w: any }) => { const o = openWords(w); return <span class={'openw' + (o.open ? ' on' : '')}>{o.say}</span>; };
export const Price = ({ cents }: { cents: number | null }) => cents ? <>from <b>{rand(cents)}</b></> : <>Ask for a price</>;
export const stateWord: Record<string, string> = { requested: 'New request', booked: 'Booked', in: 'Car is here', quoted: 'Waiting for the customer', approved: 'Approved, to repair', declined: 'Price not approved', ready: 'Ready to collect', collected: 'Collected', cancelled: 'Cancelled' };
