// Runs against an empty local database: sh scripts/testdb.sh first.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
process.env.NODE_ENV = 'test'; process.env.REVIEW = '1'; process.env.DATABASE_URL ??= 'postgres://mechanic_app:test@localhost/mechanic_test'; process.env.APP_KEY = randomBytes(32).toString('base64');
const { app } = await import('../src/app.tsx'); const { forAll, forWorkshop, closeDb } = await import('../src/db.ts'); const { hash } = await import('../src/auth.ts'); const { hotp, base32Decode, currentStep } = await import('../src/mfa.ts'); const { isHoliday, openWords, today } = await import('../src/rules.ts');
before(async () => { const h = await hash('owner pass word 1'); await forAll(q => q("INSERT INTO person (workshop_id, role, name, email, password_hash) SELECT id, 'platform', 'Thabo', 'thabo@test.za', $1 FROM workshop WHERE house", [h])); });
after(closeDb);
class Browser {
  jar = new Map<string, string>(); ip = `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  async go(path: string, form?: Record<string, any> | URLSearchParams | FormData, headers: Record<string, string> = {}) {
    const init: RequestInit = { headers: { host: 'localhost', 'x-forwarded-for': this.ip, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers } };
    if (form) { init.method = 'POST'; (init.headers as any).origin ??= 'http://localhost'; init.body = form instanceof FormData || form instanceof URLSearchParams ? form : new URLSearchParams(form); }
    const r = await app.request('http://localhost' + path, init);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='); if (/max-age=0/i.test(c)) this.jar.delete(kv.slice(0, i)); else this.jar.set(kv.slice(0, i), decodeURIComponent(kv.slice(i + 1))); }
    return { status: r.status, to: r.headers.get('location') ?? '', h: r.headers, body: await r.text() };
  }
}
const join = { shop: 'Sipho & Sons', legal: 'Sipho Dlamini', town: 'Pinetown', province: 'KwaZulu-Natal', about: 'Brakes.', name: 'Sipho Dlamini', phone: '083 555 0102', email: 'Sipho@example.com', password: 'spanner river stone tree', agree: 'yes' };
const ask = { kind: 'Brakes', problem: 'It <b>squeals</b>', car: 'Toyota Corolla 2019', plate: 'nd 123', name: 'Zanele Dube', phone: '082 555 0101', want: today() };
const owner = new Browser(), shop = new Browser(), driver = new Browser(); let shopId = '', job = '', jid = '';
const price = (rows: [string, string][], note = '') => { const p = new URLSearchParams(); for (const [a, b] of rows) { p.append('what', a); p.append('cost', b); } p.set('note', note); return p; };
const quoteId = async () => (await driver.go(job)).body.match(/name="quote" value="([^"]+)"/)![1];

test('every public page opens, with safe headers and the footer', async () => {
  for (const p of ['/', '/workshops', '/workshops?kind=Brakes&sort=price&q=um&province=KwaZulu-Natal', '/workshops?q=%25', '/workshops?sort=stars', '/compare?w=example-kasi-brakes&w=example-south-coast&kind=Brakes', '/compare', '/workshop/mfanas-umgababa', '/workshop/example-vuka-auto/book', '/join', '/help', '/privacy', '/terms', '/login']) {
    const r = await driver.go(p); assert.equal(r.status, 200, p); assert.match(r.body, /© 2017 Lithabo Holdings\. Developed by/, p); assert.match(r.h.get('content-security-policy')!, /default-src 'none'/); assert.doesNotMatch(r.body, /undefined|NaN|\[object/, p);
  }
  assert.equal((await driver.go('/workshop/none')).status, 404); assert.equal((await driver.go('/job/not-an-id')).status, 400); assert.equal((await driver.go('/job/00000000-0000-4000-8000-000000000000')).status, 404);
  assert.match((await driver.go('/workshops?q=%25')).body, /No workshop there yet/);
});
test('sorting by price puts the lowest first and "ask" last', async () => { const b = (await driver.go('/workshops?kind=Brakes&sort=price')).body, at = (s: string) => b.indexOf(`href="/workshop/${s}"`); assert.ok(at('example-sis-thandi') > 0 && at('example-sis-thandi') < at('example-kasi-brakes') && at('example-kasi-brakes') < at('example-south-coast') && at('example-south-coast') < at('mfanas-umgababa')); });
test('closed doors: desk, control, other sites, robots', async () => {
  for (const p of ['/desk', '/desk/prices', '/control', '/control/jobs']) assert.equal((await new Browser().go(p)).to, '/login', p);
  assert.equal((await driver.go('/workshop/mfanas-umgababa/book', ask, { origin: 'https://evil.example' })).status, 403); assert.equal((await driver.go('/workshop/mfanas-umgababa/book', { ...ask, website: 'x' })).status, 400);
});
test('a workshop joins, sets up, and stays hidden until the owner opens it', async () => {
  assert.equal((await shop.go('/join', { ...join, agree: '' })).status, 400); assert.equal((await shop.go('/join', { ...join, shop: 'Mfana Two' })).status, 400);
  assert.equal((await shop.go('/join', join)).to, '/desk'); [{ id: shopId }] = await forAll(q => q("SELECT id FROM workshop WHERE slug = 'sipho-sons'"));
  assert.match((await shop.go('/desk')).body, /We are checking your workshop/); assert.equal((await shop.go('/control')).status, 404); assert.equal((await driver.go('/workshop/sipho-sons')).status, 404);
  assert.equal((await shop.go('/desk/prices', { on1: 'yes', from1: 'R 650' })).to, '/desk/prices?ok=1');
  const f = new FormData(); for (const [k, v] of Object.entries({ colour: 'green', about: 'Brakes and more', address: '4 Old Main Road', town: 'Pinetown', province: 'KwaZulu-Natal', phone: '083 555 0102', email: 's@example.com', weeka: '08:00', weekb: '17:00', sata: '', satb: '', suna: '', sunb: '', holidaya: '', holidayb: '' })) f.set(k, v);
  f.set('picture', new File([new Uint8Array([0xff, 0xd8, 0xff, 1, 2])], 'a.jpg')); assert.equal((await shop.go('/desk/details', f)).to, '/desk/details?ok=1'); f.set('picture', new File(['<svg/>'], 'a.jpg')); assert.equal((await shop.go('/desk/details', f)).status, 400);
  for (const p of ['/desk', '/desk/prices', '/desk/details', '/desk/reviews', '/desk/account']) { const r = await shop.go(p); assert.equal(r.status, 200, p); assert.doesNotMatch(r.body, /undefined|NaN|\[object/, p); }
});
test('the owner needs the second lock, then opens the workshop', async () => {
  assert.equal((await owner.go('/login', { email: 'thabo@test.za', password: 'wrong' })).status, 401); assert.equal((await owner.go('/login', { email: 'thabo@test.za', password: 'owner pass word 1' })).to, '/control'); assert.equal((await owner.go('/control')).to, '/security');
  const s = (await owner.go('/security/start', {})).body.match(/class="code">([A-Z2-7 ]+)</)![1].replace(/ /g, ''); assert.match((await owner.go('/security', { code: hotp(base32Decode(s), currentStep()) })).body, /Write these down/);
  for (const p of ['/control', '/control/jobs', '/control/log', '/control/workshop/' + shopId, '/desk']) assert.equal((await owner.go(p)).status, 200, p);
  await owner.go('/control/workshop/' + shopId, { to: 'open' }); assert.match((await driver.go('/workshop/sipho-sons')).body, /from <b>R650/);
  const again = new Browser(); assert.equal((await again.go('/login', { email: 'thabo@test.za', password: 'owner pass word 1' })).to, '/login/code'); assert.equal((await again.go('/control')).to, '/login/code');
});
test('a repair goes from request to review, and only the exact price shown can be approved', async () => {
  assert.equal((await driver.go('/workshop/sipho-sons/book', { ...ask, kind: 'Exhaust' })).status, 400); assert.equal((await driver.go('/workshop/sipho-sons/book', { ...ask, want: '2020-01-01' })).status, 400);
  const r = await driver.go('/workshop/sipho-sons/book', ask); assert.match(r.to, /^\/job\/[0-9a-f-]{36}\?new=1$/); job = r.to.split('?')[0]; jid = job.slice(5);
  const page = await driver.go(r.to); assert.match(page.body, /Keep this page/); assert.match(page.body, /ND 123/); assert.doesNotMatch(page.body, /<b>squeals/); assert.equal(page.h.get('referrer-policy'), 'same-origin'); assert.match(page.h.get('content-security-policy')!, /default-src 'none'/);
  assert.equal((await shop.go(`/desk/job/${jid}/price`, price([['Pads', '500']]))).status, 400, 'no price before the car is there');
  await shop.go('/desk/job/' + jid, { to: 'booked', day: today(), hour: '09:00' }); await shop.go('/desk/job/' + jid, { to: 'in' }); assert.equal((await shop.go('/desk/job/' + jid, { to: 'ready' })).status, 400, 'cannot finish without a yes');
  assert.equal((await shop.go(`/desk/job/${jid}/price`, price([['Pads', '']]))).status, 400); await shop.go(`/desk/job/${jid}/price`, price([['Pads', '890'], ['', ''], ['Labour', '450,50']])); assert.match((await driver.go(job)).body, /R1\u00a0340\.50/);
  const old = await quoteId(); await shop.go(`/desk/job/${jid}/price`, price([['Pads', '1500']]));
  assert.match((await driver.go(job + '/answer', { quote: old, say: 'yes' })).to, /late=1/); assert.match((await driver.go(job)).body, /Your price is ready/);
  await driver.go(job + '/answer', { quote: await quoteId(), say: 'no' }); assert.match((await driver.go(job)).body, /You said no/);
  await shop.go(`/desk/job/${jid}/price`, price([['Pads', '1000']])); await driver.go(job + '/answer', { quote: await quoteId(), say: 'yes' }); assert.match((await driver.go(job)).body, /You approved <b>R1\u00a0000/);
  await shop.go(`/desk/job/${jid}/price`, price([['Brake fluid', '100']])); assert.match((await driver.go(job)).body, /Extra work/); await driver.go(job + '/answer', { quote: await quoteId(), say: 'no' });
  assert.match((await driver.go(job)).body, /You approved <b>R1\u00a0000/); assert.equal((await driver.go(job + '/review', { stars: '5' })).status, 400, 'no review before collecting');
  await shop.go('/desk/job/' + jid, { to: 'ready' }); await shop.go('/desk/job/' + jid, { to: 'collected' }); await driver.go(job + '/review', { stars: '4', words: 'Good & fair' }); await driver.go(job + '/review', { stars: '1', words: 'twice' });
  const p = (await driver.go('/workshop/sipho-sons')).body; assert.match(p, /4\.0 <small>from 1 customer/); assert.match(p, /Good &amp; fair/); assert.doesNotMatch(p, /Dube|twice/);
  await owner.go('/control/review/' + jid, {}); assert.doesNotMatch((await driver.go('/workshop/sipho-sons')).body, /Good &amp; fair/); assert.equal((await shop.go('/desk/job/' + jid)).status, 200);
});
test('one workshop can never see or change another one\'s jobs', async () => {
  const mfana = (await driver.go('/workshop/mfanas-umgababa/book', { ...ask, kind: 'I am not sure' })).to.slice(5, 41);
  assert.equal((await shop.go('/desk/job/' + mfana)).status, 404); assert.equal((await shop.go('/desk/job/' + mfana, { to: 'cancelled' })).status, 400); assert.doesNotMatch((await shop.go('/desk?show=all')).body, new RegExp(mfana)); assert.match((await owner.go('/desk')).body, new RegExp(mfana));
  const seen = await forWorkshop(shopId, async q => [await q('SELECT id FROM workshop'), await q('SELECT * FROM setting'), await q('SELECT * FROM session'), await q('SELECT id FROM job')]); assert.deepEqual(seen.map(x => x.length), [1, 0, 0, 1]);
  await assert.rejects(forWorkshop(shopId, q => q('DELETE FROM log')), /permission denied/);
});
test('a made-up workshop can be played to the end, a real one cannot', async () => {
  const j = (await driver.go('/workshop/example-kasi-brakes/book', ask)).to.split('?')[0]; for (let i = 0; i < 3; i++) await driver.go(j + '/play', {});
  const b = (await driver.go(j)).body; assert.match(b, /Your price is ready/); await driver.go(j + '/answer', { quote: b.match(/name="quote" value="([^"]+)"/)![1], say: 'yes' }); await driver.go(j + '/play', {}); await driver.go(j + '/play', {}); assert.match((await driver.go(j)).body, /How was Kasi/);
  assert.equal((await driver.go(job + '/play', {})).status, 400);
  assert.equal((await shop.go('/control/examples', {})).status, 404); await owner.go('/control/examples', {}); assert.deepEqual(await forAll(q => q('SELECT count(*) AS n FROM workshop WHERE example')), [{ n: 0 }]); assert.equal((await driver.go('/')).status, 200);
});
test('a demo time can be booked once, cancelled, and is seen only by the owner', async () => {
  const v = new Browser(), page = (await v.go('/demo')).body, slots = [...page.matchAll(/name="slot" value="([^"]+)"/g)].map(x => x[1]), slot = slots.at(-1)!, f = { slot, name: 'Bongani Zulu', phone: '083 555 0177', shop: 'Zulu <Motors>', town: 'Durban', note: '' };
  assert.ok(slots.length > 50); for (const s of slots) { const d = s.slice(0, 10); assert.ok(!isHoliday(d) && ![0, 6].includes(new Date(d).getUTCDay()), s); }
  for (const s of ['', '2020-01-06T09:00', slot.slice(0, 11) + '03:00', 'x']) assert.equal((await new Browser().go('/demo', { ...f, slot: s })).status, 400, s);
  const both = await Promise.all([v.go('/demo', f), new Browser().go('/demo', f)]); assert.deepEqual(both.map(r => r.status).sort(), [303, 400]);
  const lost = both.find(r => r.status === 400)!.body; assert.match(lost, /just taken that time/); assert.match(lost, /value="Bongani Zulu"/); assert.doesNotMatch(lost, new RegExp(`value="${slot}"`));
  const to = both.find(r => r.status === 303)!.to, mine = await v.go(to); assert.match(mine.body, /Your demo is booked/); assert.equal(mine.h.get('referrer-policy'), 'same-origin');
  assert.match((await v.go(to + '/calendar.ics')).body, new RegExp('DTSTART:' + new Date(slot + ':00+02:00').toISOString().replace(/[-:]|\.\d{3}/g, '')));
  assert.equal((await new Browser().go('/control/demos')).to, '/login'); assert.equal((await shop.go('/control/demos')).status, 404); assert.deepEqual(await forWorkshop(shopId, q => q('SELECT * FROM demo')), []);
  const seen = (await owner.go('/control/demos')).body; assert.match(seen, /Zulu &lt;Motors&gt;/); assert.match((await owner.go('/control')).body, /demo booked/);
  await v.go(to + '/cancel', {}); assert.match((await v.go(to)).body, /was cancelled/); assert.equal((await v.go(to + '/cancel', {})).status, 400); assert.match((await v.go('/demo')).body, new RegExp(`value="${slot}"`));
  const again = (await new Browser().go('/demo', f)).to; assert.equal((await owner.go('/control/demos/' + again.slice(6), { to: 'done' })).to, '/control/demos?ok=1'); assert.match((await v.go(again)).body, /Thank you/);
});
test('opening hours know South African time and holidays', () => {
  for (const d of ['2026-04-03', '2026-04-06', '2026-08-10', '2026-12-26', '2027-03-26', '2027-12-27']) assert.ok(isHoliday(d), d); for (const d of ['2026-12-28', '2026-04-07', '2026-08-11']) assert.ok(!isHoliday(d), d);
  const w = { week: '08:00-16:00', sat: '', sun: '', holiday: '' }; assert.equal(openWords(w, new Date('2026-12-28T06:30:00Z')).say, 'Open now until 16:00'); assert.equal(openWords(w, new Date('2026-12-28T14:00:00Z')).say, 'Closed for today'); assert.equal(openWords(w, new Date('2026-12-25T08:00:00Z')).say, 'Closed today');
});
