import { Hono } from 'hono';
import { allow, ip } from './auth.ts';
import { forAll } from './db.ts';
import { base } from './market.tsx';
import { type C, type Env, long, notSpam, Oops, phoneOf, text, uuid } from './rules.ts';
import { at, clock, longDay, MINUTES, openTimes, shortDay, when } from './times.ts';
import { Field, Guard, NAME, Note, Page } from './ui.tsx';

export const demo = new Hono<Env>();
const Book = ({ c, open, v = {}, bad }: { c: C; open: Awaited<ReturnType<typeof openTimes>>; v?: Record<string, any>; bad?: string }) => <Page title="Book a demo" index note={`See how ${NAME} works for your workshop. Choose a time for a free ${MINUTES} minute call.`} {...base(c)}><div class="demo"><div class="w"><div class="say"><h1>See how it works for your workshop</h1><p class="lead">Pick a time and we phone you. It takes {MINUTES} minutes, it is free, and you decide afterwards.</p>
  <ul class="ticks"><li><b>Your own page</b><p>Your repairs, your prices and your hours, the way drivers see them.</p></li><li><b>A booking coming in</b><p>What the driver sees, and what you see.</p></li><li><b>A price being approved</b><p>You send it, the driver says yes, and you start work.</p></li></ul><p class="more">Ready already? <a href="/join">List your workshop</a>.</p></div>
  <div class="ask"><Note bad={bad} />{open.length ? <form method="post" action="/demo" class="stackf" data-once data-slots><Guard /><section class="slots"><h2 id="pick">Choose a day and time</h2>
    {open.map(({ day, times }) => <fieldset class="slotday" data-day={shortDay(at(day, '12:00'))}><legend>{longDay(at(day, '12:00'))}</legend><div class="times">{times.map(t => <label><input type="radio" name="slot" value={`${day}T${t}`} data-say={when(at(day, t))} checked={v.slot === `${day}T${t}`} /><span>{t}</span></label>)}</div></fieldset>)}</section>
    <p class="picked" data-picked aria-live="polite"></p>
    <fieldset><legend>Who should we phone?</legend><div class="pair"><Field label="Your name" name="name" value={v.name} maxlength={80} autocomplete="name" /><Field label="Phone or WhatsApp" name="phone" type="tel" value={v.phone} maxlength={24} autocomplete="tel" /></div><div class="pair"><Field label="Workshop name" name="shop" value={v.shop} maxlength={80} /><Field label="Town or area" name="town" value={v.town} maxlength={80} /></div><label>What would you like to see?<span class="opt"> (optional)</span><textarea name="note" rows={2} maxlength={600}>{v.note}</textarea></label></fieldset>
    <button class="btn big">Book my demo</button><p class="soft">We use this only for your demo. Read our <a href="/privacy">privacy page</a>.</p></form> : <div class="none"><h2>Every time is taken</h2><p>WhatsApp us on <a href="https://wa.me/27764746836">076 474 6836</a> and we will find one.</p></div>}</div></div></div></Page>;

demo.get('/', async c => c.html(<Book c={c} open={await forAll(openTimes)} v={{ slot: c.req.query('slot') }} />));
demo.post('/', async c => {
  if (!(await allow('demo:' + ip(c), 5, 3600))) throw new Oops('Too many bookings from this connection. Try again in an hour, or WhatsApp us on 076 474 6836.');
  const f = await c.req.parseBody() as Record<string, any>; notSpam(f);
  const v = [text(f.name, 'Your name', 80), phoneOf(f.phone), text(f.shop, 'Workshop name', 80), text(f.town, 'Town', 80), long(f.note, 'What you would like to see', 600, false)];
  const r = await forAll(async q => {
    const open = await openTimes(q), [day, t] = String(f.slot ?? '').split('T');
    if (!f.slot) return { open, bad: 'Choose a day and time.' };
    // The list is checked again here, and the database refuses a second booking for the same time.
    const [x] = open.some(o => o.day === day && o.times.includes(t)) ? await q('INSERT INTO demo (at, name, phone, shop, town, note) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING id', [at(day, t), ...v]) : [];
    if (!x) return { open: await openTimes(q), bad: 'Somebody has just taken that time. Please choose another one.' };
    await q('INSERT INTO log (who, what) VALUES ($1,$2)', [v[0], `Booked a demo for ${when(at(day, t))}`]); return { id: x.id as string };
  });
  return 'id' in r ? c.redirect('/demo/' + r.id, 303) : c.html(<Book c={c} open={r.open} v={f} bad={r.bad} />, 400);
});
const find = async (id: string) => (await forAll(q => q('SELECT * FROM demo WHERE id = $1', [id])))[0];
demo.get('/:id', async c => {
  const d = await find(uuid(c.req.param('id'))); if (!d) return c.notFound(); const on = d.state === 'booked' && +d.at > Date.now();
  return c.html(<Page title="Your demo" {...base(c)}><div class="w small"><h1>{on ? 'Your demo is booked' : d.state === 'cancelled' ? 'This demo was cancelled' : 'Thank you'}</h1>
    {on ? <><div class="ticket"><p>{longDay(d.at)}</p><b>{clock(d.at)}</b><p>{MINUTES} minutes, by phone or WhatsApp</p></div><p class="lead">We will phone {d.name} on {d.phone}. Have your phone with you, and keep this page.</p><div class="row"><a class="btn" href={`/demo/${d.id}/calendar.ics`} download="demo.ics">Add to my calendar</a><a class="btn line" href="/">Look around the site</a></div><form method="post" action={`/demo/${d.id}/cancel`}><button class="as-link">Cancel this demo</button></form></>
      : d.state === 'cancelled' ? <><p class="lead">The time is free for somebody else now.</p><a class="btn" href="/demo">Choose another time</a></> : <><p class="lead">Your demo was on {when(d.at)}. You can sign up whenever you are ready.</p><a class="btn" href="/join">List your workshop</a></>}</div></Page>);
});
demo.get('/:id/calendar.ics', async c => {
  const d = await find(uuid(c.req.param('id'))); if (!d || d.state !== 'booked') return c.notFound(); const z = (x: Date) => x.toISOString().replace(/[-:]|\.\d{3}/g, '');
  return c.body(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LiboTech//Demo//EN', 'BEGIN:VEVENT', `UID:${d.id}`, `DTSTAMP:${z(d.created_at)}`, `DTSTART:${z(d.at)}`, `DTEND:${z(new Date(+d.at + MINUTES * 60e3))}`, `SUMMARY:Demo of ${NAME}`, 'DESCRIPTION:We will phone you on the number you gave us.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Demo soon', 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'), 200, { 'Content-Type': 'text/calendar; charset=utf-8' });
});
demo.post('/:id/cancel', async c => {
  const id = uuid(c.req.param('id'));
  await forAll(async q => { const [d] = await q("UPDATE demo SET state = 'cancelled' WHERE id = $1 AND state = 'booked' AND at > now() RETURNING *", [id]); if (!d) throw new Oops('That demo is over or already cancelled.'); await q('INSERT INTO log (who, what) VALUES ($1,$2)', [d.name, `Cancelled the demo for ${when(d.at)}`]); });
  return c.redirect('/demo/' + id, 303);
});
