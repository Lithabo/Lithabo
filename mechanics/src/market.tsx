import { Hono } from 'hono';
import { allow, ip } from './auth.ts';
import { forAll, type Q } from './db.ts';
import { type C, dayOf, type Env, kinds, long, maybe, NOT_SURE, notSpam, Oops, phoneOf, provinces, text, today, uuid } from './rules.ts';
import { Board, day, dayTime, Field, Guard, Head, inPractice, many, NAME, Note, Open, Page, Price, rand, Select, Stars, tel, wa } from './ui.tsx';

export const market = new Hono<Env>();
export const base = (c: C) => ({ user: c.get('user') });
export const site = (c: C) => process.env.PUBLIC_URL ?? new URL(c.req.url).origin;
const COLS = `w.*, r.stars, coalesce(r.n, 0)::int AS reviews, (SELECT jsonb_agg(jsonb_build_object('kind', kind, 'from', from_cents) ORDER BY kind) FROM service WHERE workshop_id = w.id) AS services`;
const FROM = `FROM workshop w LEFT JOIN LATERAL (SELECT avg(stars) AS stars, count(*) AS n FROM review WHERE workshop_id = w.id AND NOT hidden) r ON true WHERE w.state = 'open'`;
const oneOpen = async (q: Q, slug: string) => (await q(`SELECT ${COLS} ${FROM} AND w.slug = $1`, [slug]))[0];
const Eg = ({ w }: { w: any }) => w.example ? <span class="eg">Example</span> : null;

const Finder = ({ q, kind, province }: { q?: string; kind?: string; province?: string }) => <form class="finder" action="/workshops">
  <Select label="What does your car need?" name="kind" options={kinds} value={kind} any="Any repair" /><label>Where?<input name="q" value={q} maxlength={60} placeholder="Town or workshop name" /></label>
  {province !== undefined && <Select label="Province" name="province" options={provinces} value={province} any="All of South Africa" />}<button class="btn">Find a workshop</button></form>;

const Row = ({ w, kind }: { w: any; kind?: string }) => { const s = (w.services ?? []) as any[], hit = s.find(x => x.kind === kind); return <li class="ws"><Board w={w} tag="h2" href={'/workshop/' + w.slug} />
  <div class="wsin"><p class="facts"><Eg w={w} /><Stars n={w.stars} of={w.reviews} /><Open w={w} /></p>
    <ul class="menu">{(hit ? [hit] : s.slice(0, 3)).map(x => <li><span>{x.kind}</span><span><Price cents={x.from} /></span></li>)}</ul>{!hit && s.length > 3 && <p class="soft">And {many(s.length - 3, 'more repair')}</p>}</div>
  <div class="wsdo"><a class="btn" href={`/workshop/${w.slug}/book${hit ? '?kind=' + encodeURIComponent(kind!) : ''}`}>Book a repair</a><label class="chk"><input type="checkbox" name="w" value={w.slug} form="cmp" data-cmp /><span>Compare<span class="vh"> {w.name}</span></span></label></div></li>; };

market.get('/', async c => {
  const list = await forAll(q => q(`SELECT ${COLS} ${FROM} ORDER BY w.house DESC, w.example, w.created_at, w.slug LIMIT 6`));
  return c.html(<Page title={NAME} index {...base(c)}>
    <section class="hero"><picture><source media="(max-width:760px)" srcset="/img/workshop-phone.webp" /><img src="/img/workshop-1400.webp" srcset="/img/workshop-1400.webp 1400w, /img/workshop-2400.webp 2400w" sizes="100vw" width="2400" height="1350" alt="A dark grey hatchback in a workshop with its bonnet open" fetchpriority="high" /></picture>
      <div class="w"><h1>Find a mechanic. See the price first.</h1><p>Compare workshops, book your car in, and say yes to the price before any work starts.</p></div></section>
    <div class="w lift"><Finder /></div>
    <section class="band w"><div class="hd"><h2>Workshops to choose from</h2><a href="/workshops">See all workshops</a></div><ul class="street">{list.map(w => <li><Board w={w} href={'/workshop/' + w.slug} /><p class="facts"><Eg w={w} /><Stars n={w.stars} of={w.reviews} /></p><p class="soft">{(w.services ?? []).slice(0, 3).map((s: any) => s.kind).join(', ')}</p></li>)}</ul></section>
    <section class="dark" id="how"><div class="w split"><div><h2>No work starts without your yes</h2><ol class="steps"><li><b>Choose a workshop and tell it what is wrong</b><p>No app and no account. You get a private page for your car.</p></li><li><b>Drop your car off</b><p>The mechanic looks at it and sends you the full price, line by line.</p></li><li><b>Approve or say no, on your phone</b><p>Extra work needs its own yes. Your answer is saved with the date and time.</p></li><li><b>Collect your car and pay the workshop</b><p>Then leave a review, so that the next driver can choose well.</p></li></ol></div>
      <figure class="phone"><div class="screen"><div class="ptop"><p>Kasi Brake & Clutch</p><p><span class="plate">ABC 123</span></p><p id="demo-say" aria-live="polite">Waiting for your answer</p></div><div class="quote"><h3>Your price</h3><dl><div><dt>Replace front brake pads</dt><dd>R975</dd></div><div><dt>Front brake pad set</dt><dd>R890</dd></div><div><dt>Brake fluid</dt><dd>R165</dd></div><div class="tot"><dt>Total</dt><dd>{rand(203000)}</dd></div></dl><div id="demo" class="answer"><button type="button" class="btn" data-a="yes">Approve</button><button type="button" class="btn line" data-a="no">Say no</button></div></div></div><figcaption>Try it. This is an example, not a real price.</figcaption></figure></div></section>
    <section class="own"><img src="/img/brakes-1400.webp" srcset="/img/brakes-800.webp 800w, /img/brakes-1400.webp 1400w" sizes="(min-width:900px) 50vw, 100vw" width="1400" height="1050" alt="Gloved hands fitting a brake disc and caliper" loading="lazy" /><div><h2>You fix cars. Let drivers find you.</h2><p>Get your own page, bookings on your phone, and prices your customers approve in writing.</p><a class="btn dark2" href="/join">List your workshop</a></div></section></Page>);
});

market.get('/workshops', async c => {
  const q0 = String(c.req.query('q') ?? '').trim().slice(0, 60), kind = kinds.find(k => k === c.req.query('kind')), province = provinces.find(p => p === c.req.query('province')) ?? '', sort = c.req.query('sort') === 'price' && kind ? 'price' : c.req.query('sort') === 'stars' ? 'stars' : '';
  const like = '%' + q0.replace(/[\\%_]/g, '\\$&') + '%';
  const list = await forAll(q => q(`SELECT ${COLS} ${FROM} AND ($1 = '%%' OR w.name ILIKE $1 OR w.town ILIKE $1 OR w.address ILIKE $1) AND ($2 = '' OR w.province = $2) AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM service WHERE workshop_id = w.id AND kind = $3))
    ORDER BY ${sort === 'price' ? '(SELECT from_cents FROM service WHERE workshop_id = w.id AND kind = $3) NULLS LAST,' : sort === 'stars' ? 'r.stars DESC NULLS LAST, r.n DESC,' : ''} w.house DESC, w.example, w.created_at, w.slug LIMIT 100`, [like, province, kind ?? null]));
  const to = (s: string) => '/workshops?' + new URLSearchParams({ ...(kind && { kind }), ...(q0 && { q: q0 }), ...(province && { province }), ...(s && { sort: s }) });
  return c.html(<Page title="Find a workshop" index {...base(c)}><Head title={kind ?? 'Find a workshop'}><Finder q={q0} kind={kind} province={province} /></Head>
    <div class="w band"><div class="hd"><p><b>{many(list.length, 'workshop')}</b>{(q0 || province) && ` in ${q0 || province}`}</p><nav class="sort" aria-label="Sort"><a href={to('')} aria-current={!sort ? 'true' : undefined}>Our order</a>{kind && <a href={to('price')} aria-current={sort === 'price' ? 'true' : undefined}>Lowest price</a>}<a href={to('stars')} aria-current={sort === 'stars' ? 'true' : undefined}>Best reviews</a></nav></div>
      {list.length ? <><ul class="list">{list.map(w => <Row w={w} kind={kind} />)}</ul><form id="cmp" action="/compare" class="cmpbar">{kind && <input type="hidden" name="kind" value={kind} />}<span data-cmpsay>Tick 2 or 3 workshops to compare them.</span><button class="btn">Compare</button></form></> : <div class="none"><h2>No workshop there yet</h2><p>Try a bigger town close to you, or look at <a href="/workshops">all workshops</a>.</p><p>Do you know a good mechanic there? Send them <a href="/join">this page</a>.</p></div>}</div></Page>);
});
market.get('/compare', async c => {
  const want = [...new Set(c.req.queries('w') ?? [])].slice(0, 3), kind = kinds.find(k => k === c.req.query('kind'));
  const list = await forAll(async q => (await Promise.resolve(q(`SELECT ${COLS} ${FROM} AND w.slug = ANY($1)`, [want])))); if (list.length < 2) return c.html(<Page title="Compare" {...base(c)}><div class="w small"><h1>Choose 2 or 3 workshops</h1><p class="lead">Tick Compare next to the ones you like, then press Compare.</p><a class="btn" href="/workshops">Back to workshops</a></div></Page>);
  const rows = kinds.filter(k => list.some(w => w.services?.some((s: any) => s.kind === k))).sort((a, b) => Number(b === kind) - Number(a === kind));
  return c.html(<Page title="Compare workshops" {...base(c)}><div class="w band"><h1>Compare workshops</h1><div class="scroll" tabindex={0} role="region" aria-label="Comparison"><table class="cmp"><thead><tr><td></td>{list.map(w => <th scope="col"><Board w={w} tag="span" href={'/workshop/' + w.slug} /></th>)}</tr></thead><tbody>
    <tr><th scope="row">Reviews</th>{list.map(w => <td><Eg w={w} /><Stars n={w.stars} of={w.reviews} /></td>)}</tr><tr><th scope="row">Today</th>{list.map(w => <td><Open w={w} /></td>)}</tr><tr><th scope="row">Saturday</th>{list.map(w => <td>{w.sat.replace('-', ' to ') || 'Closed'}</td>)}</tr>
    {rows.map(k => <tr class={k === kind ? 'hit' : ''}><th scope="row">{k}</th>{list.map(w => { const s = w.services?.find((x: any) => x.kind === k); return <td>{s ? <Price cents={s.from} /> : <span class="soft">Does not do this</span>}</td>; })}</tr>)}
    <tr><td></td>{list.map(w => <td><a class="btn" href={`/workshop/${w.slug}/book`}>Book<span class="vh"> {w.name}</span></a></td>)}</tr></tbody></table></div><p class="soft">Prices marked “from” are a guide. The workshop sends you the full price after it has looked at your car.</p></div></Page>);
});

market.get('/pic/:id', async c => { const [p] = await forAll(q => q("SELECT p.type, p.bytes FROM picture p JOIN workshop w ON w.picture_id = p.id WHERE p.id = $1", [uuid(c.req.param('id'))])); return p ? c.body(new Uint8Array(p.bytes), 200, { 'Content-Type': p.type, 'Cache-Control': 'public, max-age=2592000, immutable' }) : c.notFound(); });
const Hours = ({ w }: { w: any }) => <dl class="hours">{[['Monday to Friday', w.week], ['Saturday', w.sat], ['Sunday', w.sun], ['Public holidays', w.holiday]].map(([n, h]) => <div><dt>{n}</dt><dd>{h ? h.replace('-', ' to ') : 'Closed'}</dd></div>)}</dl>;
market.get('/workshop/:slug', async c => {
  const d = await forAll(async q => { const w = await oneOpen(q, c.req.param('slug')); return w && { w, r: await q('SELECT * FROM review WHERE workshop_id = $1 AND NOT hidden ORDER BY created_at DESC LIMIT 30', [w.id]) }; }); if (!d) return c.notFound(); const { w } = d;
  return c.html(<Page title={w.name} index={!w.example} {...base(c)} note={w.about}><div class={`front ${w.colour}`}><div class="w"><h1>{w.name}</h1><p>{w.address && !w.example ? `${w.address}, ` : ''}{w.town}, {w.province}</p></div></div>
    <div class="w shopv"><div>{w.example && <p class="msg">This is a made-up workshop, to show how a page looks. You can book here to try the site.</p>}<p class="facts"><Stars n={w.stars} of={w.reviews} /><Open w={w} /></p><p class="lead pre">{w.about}</p>{w.picture_id && <img class="photo" src={'/pic/' + w.picture_id} alt={`Photo from ${w.name}`} width="1200" height="800" loading="lazy" />}
      <h2>What we do</h2><ul class="menu big">{(w.services ?? []).map((s: any) => <li><a href={`/workshop/${w.slug}/book?kind=${encodeURIComponent(s.kind)}`}>{s.kind}</a><span><Price cents={s.from} /></span></li>)}</ul><p class="soft">Prices marked “from” are a guide. You get the full price to approve after we have looked at your car.</p>
      <h2>Reviews</h2>{d.r.length ? <ul class="revs">{d.r.map(r => <li><b aria-label={`${r.stars} out of 5 stars`}>{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></b>{r.words && <p class="pre">{r.words}</p>}<small>{r.name}, {r.kind.toLowerCase()}, {day(r.created_at)}</small></li>)}</ul> : <p class="none">No reviews yet. Only customers who collected their car can write one.</p>}</div>
      <aside class="side"><a class="btn big" href={`/workshop/${w.slug}/book`}>Book a repair</a>{!w.example && <div class="row"><a class="btn line" href={tel(w.phone)}>Call {w.phone}</a><a class="btn line" target="_blank" rel="noopener" href={wa(w.phone, `Hi ${w.name}, I would like some help with my car.`)}>WhatsApp</a></div>}<h2>Opening hours</h2><Hours w={w} />{!w.example && <a target="_blank" rel="noopener" href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([w.address, w.town, w.province].filter(Boolean).join(', '))}>Open in Google Maps</a>}</aside></div></Page>);
});
market.get('/workshop/:slug/book', async c => {
  const w = await forAll(q => oneOpen(q, c.req.param('slug'))); if (!w) return c.notFound(); const own = (w.services ?? []).map((s: any) => s.kind) as string[];
  return c.html(<Page title={`Book ${w.name}`} {...base(c)}><div class="w small"><Board w={w} tag="p" href={'/workshop/' + w.slug} /><h1>Book a repair</h1><p class="lead">This is a request. The workshop will contact you to agree on a day.</p>{w.example && <p class="msg">A made-up workshop. Nobody will phone you, but you can try every step.</p>}
    <form method="post" class="stackf" data-once><Guard /><Select label="What does your car need?" name="kind" options={[...own, NOT_SURE]} value={own.find(k => k === c.req.query('kind'))} /><label>What is wrong?<textarea name="problem" rows={4} maxlength={1500} required placeholder="It makes a noise when I brake"></textarea></label>
      <div class="pair"><Field label="Car" name="car" maxlength={80} placeholder="Toyota Corolla 2019" /><Field label="Number plate" name="plate" maxlength={15} optional autocapitalize="characters" /></div><div class="pair"><Field label="Your name" name="name" maxlength={80} autocomplete="name" /><Field label="Phone or WhatsApp" name="phone" type="tel" maxlength={24} autocomplete="tel" /></div>
      <Field label="Which day suits you?" name="want" type="date" min={today()} optional /><p class="soft">{w.name} sees what you type here. Read our <a href="/privacy">privacy page</a>.</p><button class="btn big">Send request</button></form></div></Page>);
});
market.post('/workshop/:slug/book', async c => {
  if (!(await allow('book:' + ip(c), 10, 3600))) throw new Oops('Too many requests from this connection. Try again in an hour, or phone the workshop.');
  const f = await c.req.parseBody(); notSpam(f);
  const id = await forAll(async q => {
    const w = await oneOpen(q, c.req.param('slug')); if (!w) throw new Oops('That workshop is not taking bookings now.');
    const kind = String(f.kind); if (kind !== NOT_SURE && !w.services?.some((s: any) => s.kind === kind)) throw new Oops('Choose what your car needs.');
    const v = [text(f.name, 'Your name', 80), phoneOf(f.phone), text(f.car, 'Car', 80), maybe(f.plate, 'Number plate', 15).toUpperCase(), kind, long(f.problem, 'What is wrong', 1500), f.want ? dayOf(f.want, 'Day') : null];
    const [{ n }] = await q('UPDATE workshop SET next_job = next_job + 1 WHERE id = $1 RETURNING next_job - 1 AS n', [w.id]);
    return (await q('INSERT INTO job (workshop_id, number, name, phone, car, plate, kind, problem, want) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [w.id, n, ...v]))[0].id as string;
  });
  return c.redirect(`/job/${id}?new=1`, 303);
});

// The customer's private page. The link is the key, so it is never shown to search engines or other sites.
const path = ['requested', 'booked', 'in', 'quoted', 'approved', 'ready', 'collected'], names = ['Sent', 'Booked', 'Dropped off', 'Price sent', 'Approved', 'Ready', 'Collected'];
export const Bars = ({ state }: { state: string }) => { const at = path.indexOf(state === 'declined' ? 'quoted' : state); return state === 'cancelled' ? null : <ol class="bars" aria-label="Progress">{names.map((n, i) => <li class={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><span>{n}</span></li>)}</ol>; };
export const QuoteBox = ({ x, title }: { x: any; title: string }) => <div class="quote"><h2>{title}</h2><dl>{x.lines.map((l: any) => <div><dt>{l.what}</dt><dd>{rand(l.cents)}</dd></div>)}<div class="tot"><dt>Total</dt><dd>{rand(x.total_cents)}</dd></div></dl>{x.note && <p class="pre">{x.note}</p>}{x.state === 'yes' && <p class="said yes">Approved on {dayTime(x.answered_at)}</p>}{x.state === 'no' && <p class="said no">Not approved, {dayTime(x.answered_at)}</p>}{x.state === 'replaced' && <p class="said">Replaced by a newer price</p>}</div>;
const jobOf = async (q: Q, id: string) => (await q('SELECT j.*, w.name AS shop, w.phone AS shop_phone, w.town, w.address, w.slug, w.example, w.colour FROM job j JOIN workshop w ON w.id = j.workshop_id WHERE j.id = $1', [id]))[0];
const sayNow = (j: any): [string, string] => ({
  requested: ['Your request is with the workshop', `${j.shop} will contact you on ${j.phone} to agree on a day.`], booked: [`Bring your car on ${day(j.day)}`, j.hour ? `Be there at ${j.hour}.` : 'Ask the workshop what time suits it.'],
  in: ['The workshop has your car', 'A mechanic is looking at it. The price will show here for you to approve.'], quoted: ['Your price is ready', 'Read it, then say yes or no. Nothing happens before you answer.'], approved: ['You said yes. The repair can go ahead.', 'We show it here when your car is ready.'],
  declined: ['You said no. No repair will start.', 'Phone the workshop to talk about it or to collect your car.'], ready: ['Your car is ready', 'You can collect it during opening hours.'], collected: ['All done', 'Thank you. Drive safely.'], cancelled: ['This request was cancelled', 'You can book again at any time.'],
} as Record<string, [string, string]>)[j.state];
market.get('/job/:id', async c => {
  const id = uuid(c.req.param('id')), d = await forAll(async q => { const j = await jobOf(q, id); return j && { j, qs: await q('SELECT * FROM quote WHERE job_id = $1 ORDER BY created_at DESC', [id]), r: (await q('SELECT * FROM review WHERE job_id = $1', [id]))[0] }; }); if (!d) return c.notFound();
  const { j, qs, r } = d, open = qs.find(x => x.state === 'sent'), old = qs.filter(x => x !== open), yes = qs.filter(x => x.state === 'yes'), owed = yes.reduce((a, x) => a + x.total_cents, 0), [h, p] = sayNow(j), link = `${site(c)}/job/${id}`;
  const again = open && yes.length > 0;
  return c.html(<Page title={`Job ${j.number}`} {...base(c)}><div class="jobtop"><div class="w small"><p class="who"><a href={'/workshop/' + j.slug}>{j.shop}</a>, job {j.number}</p><p class="mycar">{j.plate && <span class="plate">{j.plate}</span>}<b>{j.car}</b></p><Bars state={j.state} /></div></div><div class="w small job"><Note bad={c.req.query('late') ? 'The price changed before you answered. Please look at it again.' : null} />
    <h1>{h}</h1><p class="lead">{p}</p>
    {c.req.query('new') && <div class="msg ok"><p><b>Keep this page.</b> It is the only way to follow your car and approve the price.</p><div class="row"><button type="button" class="btn" data-copy={link} hidden>Copy the link</button><a class="btn line" target="_blank" rel="noopener" href={'https://wa.me/?text=' + encodeURIComponent(`My repair at ${j.shop}: ${link}`)}>Send it to myself on WhatsApp</a></div></div>}
    {open && <form method="post" action={`/job/${id}/answer`} class="ask" data-once><QuoteBox x={open} title={again ? 'Extra work' : 'Your price'} />{again && <p>This is on top of the {rand(owed)} you already approved.</p>}<input type="hidden" name="quote" value={open.id} /><div class="answer"><button class="btn big" name="say" value="yes">Approve {rand(open.total_cents)}</button><button class="btn line big" name="say" value="no">Say no</button></div></form>}
    {owed > 0 && !open && <p class="owed">You approved <b>{rand(owed)}</b>{j.state === 'collected' ? '.' : ', to pay the workshop when you collect.'}</p>}
    {j.state === 'collected' && (r ? <p class="msg ok">Thank you for your review: {many(r.stars, 'star')}.</p> : <form method="post" action={`/job/${id}/review`} class="stackf box" data-once><h2>How was {j.shop}?</h2><fieldset class="rate"><legend>Your stars</legend>{[5, 4, 3, 2, 1].map(n => <><input type="radio" name="stars" id={'s' + n} value={String(n)} required /><label for={'s' + n}><span aria-hidden="true">★</span><span class="vh">{many(n, 'star')}</span></label></>)}</fieldset><label>What should other drivers know?<span class="opt"> (optional)</span><textarea name="words" rows={3} maxlength={600}></textarea></label><p class="soft">We show your first name with it.</p><button class="btn">Send review</button></form>)}
    {old.map(x => <QuoteBox x={x} title={`Price from ${day(x.created_at)}`} />)}
    {j.example && inPractice() && !['collected', 'cancelled', 'quoted'].includes(j.state) && <form method="post" action={`/job/${id}/play`} class="box play"><h2>Try it out</h2><p>This workshop is made up. Press the button to see what happens when the workshop does the next step.</p><button class="btn">{({ requested: 'Confirm my booking', booked: 'Drop my car off', in: 'Send me the price', approved: 'Finish the repair', declined: 'Send me a lower price', ready: 'Collect my car' } as any)[j.state]}</button></form>}
    <section class="det"><h2>What you asked for</h2><p><b>{j.kind}</b></p><p class="pre">{j.problem}</p><p class="soft">Sent on {dayTime(j.created_at)}{j.want && `. You asked for ${day(j.want)}`}.</p>{!j.example && <div class="row"><a class="btn line" href={tel(j.shop_phone)}>Call the workshop</a><a class="btn line" target="_blank" rel="noopener" href={wa(j.shop_phone, `Hi, this is ${j.name} about job ${j.number}, ${j.car}.`)}>WhatsApp</a></div>}{['requested', 'booked'].includes(j.state) && <form method="post" action={`/job/${id}/cancel`}><button class="as-link">Cancel this request</button></form>}</section></div></Page>);
});
const log = (q: Q, j: any, what: string) => q('INSERT INTO log (workshop_id, who, what) VALUES ($1,$2,$3)', [j.workshop_id, j.name, what]);
market.post('/job/:id/answer', async c => {
  const id = uuid(c.req.param('id')), f = await c.req.parseBody(), yes = f.say === 'yes'; if (!yes && f.say !== 'no') throw new Oops('Press Approve or Say no.');
  const ok = await forAll(async q => {
    // The customer answers one exact price. If the workshop replaced it in the meantime, nothing is approved.
    const [j] = await q('SELECT * FROM job WHERE id = $1 FOR UPDATE', [id]); if (!j) throw new Oops('We cannot find that.');
    const [x] = await q("UPDATE quote SET state = $3, answered_at = now() WHERE id = $1 AND job_id = $2 AND state = 'sent' RETURNING total_cents", [uuid(f.quote), id, yes ? 'yes' : 'no']); if (!x) return false;
    const [{ n }] = await q("SELECT count(*) AS n FROM quote WHERE job_id = $1 AND state = 'yes'", [id]);
    await q('UPDATE job SET state = $2, changed_at = now() WHERE id = $1', [id, n ? 'approved' : 'declined']); await log(q, j, `Job ${j.number}: ${yes ? 'approved' : 'said no to'} ${rand(x.total_cents)}`); return true;
  });
  return c.redirect(`/job/${id}${ok ? '' : '?late=1'}`, 303);
});
market.post('/job/:id/cancel', async c => { const id = uuid(c.req.param('id')); await forAll(async q => { const [j] = await q("UPDATE job SET state = 'cancelled', changed_at = now() WHERE id = $1 AND state IN ('requested','booked') RETURNING *", [id]); if (!j) throw new Oops('The workshop already has your car. Phone them instead.'); await log(q, j, `Job ${j.number}: cancelled by the customer`); }); return c.redirect('/job/' + id, 303); });
market.post('/job/:id/review', async c => {
  const id = uuid(c.req.param('id')), f = await c.req.parseBody(), stars = Number(f.stars), words = long(f.words, 'Your review', 600, false); if (![1, 2, 3, 4, 5].includes(stars)) throw new Oops('Choose 1 to 5 stars.');
  await forAll(async q => { const [j] = await q("SELECT * FROM job WHERE id = $1 AND state = 'collected'", [id]); if (!j) throw new Oops('You can write a review once you have collected your car.'); await q('INSERT INTO review (job_id, workshop_id, stars, words, name, kind) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', [id, j.workshop_id, stars, words, j.name.split(' ')[0], j.kind === NOT_SURE ? 'Repair' : j.kind]); });
  return c.redirect('/job/' + id, 303);
});
/** On the practice site, a made-up workshop moves one step when the visitor asks. */
market.post('/job/:id/play', async c => {
  const id = uuid(c.req.param('id'));
  await forAll(async q => {
    const [j] = await q('SELECT j.*, w.example FROM job j JOIN workshop w ON w.id = j.workshop_id WHERE j.id = $1 FOR UPDATE OF j', [id]); if (!j?.example || !inPractice()) throw new Oops('You cannot do that here.');
    const go = (s: string) => q('UPDATE job SET state = $2, changed_at = now(), day = coalesce(day, want, $3::date) WHERE id = $1', [id, s, today()]);
    if (j.state === 'in' || j.state === 'declined') { const low = j.state === 'declined', lines = low ? [{ what: 'Labour', cents: 48000 }, { what: 'Parts, cheaper make', cents: 62000 }] : [{ what: 'Labour, 2 hours', cents: 60000 }, { what: 'Parts', cents: 89000 }, { what: 'Workshop materials', cents: 6500 }]; await q('INSERT INTO quote (workshop_id, job_id, lines, total_cents, note) VALUES ($1,$2,$3,$4,$5)', [j.workshop_id, id, JSON.stringify(lines), lines.reduce((a, l) => a + l.cents, 0), 'Example prices only.']); await go('quoted'); }
    else { const next = ({ requested: 'booked', booked: 'in', approved: 'ready', ready: 'collected' } as any)[j.state]; if (next) await go(next); }
  });
  return c.redirect('/job/' + id, 303);
});
