import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { raw } from 'hono/html';
import { secureHeaders } from 'hono/secure-headers';
import QRCode from 'qrcode';
import { allow, hash, ip, matches, signIn, signOut, useCode, whoIs, type User } from './auth.ts';
import { control } from './control.tsx';
import { forAll } from './db.ts';
import { demo } from './demo.tsx';
import { desk } from './desk.tsx';
import { base, market } from './market.tsx';
import { encryptSecret, generateRecoveryCodes, generateSecret, otpauthUri } from './mfa.ts';
import { type C, emailOf, type Env, long, newPassword, notSpam, Oops, phoneOf, provinceOf, provinces, slugOf, text } from './rules.ts';
import { Board, Field, Guard, Note, Page, Select } from './ui.tsx';
import { Help, Privacy, RULES, Terms } from './words.tsx';

export const app = new Hono<Env>();
// A job's or demo's address is its key, so it is never sent to other sites. Not 'no-referrer': that blanks Origin and the approve button would be refused.
// First in the list, so it is the last to write the header.
for (const p of ['/job/*', '/demo/*']) app.use(p, async (c, next) => { await next(); c.header('Referrer-Policy', 'same-origin'); });
app.use(secureHeaders({
  contentSecurityPolicy: { defaultSrc: ["'none'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], fontSrc: ["'self'"], connectSrc: ["'self'"], formAction: ["'self'"], baseUri: ["'none'"], frameAncestors: ["'none'"] },
  xFrameOptions: 'DENY', referrerPolicy: 'strict-origin-when-cross-origin', permissionsPolicy: { camera: [], microphone: [], geolocation: [], payment: [] },
}));
// Behind Vercel the request arrives as http, so compare the host.
app.use(csrf({ origin: (o, c) => { try { return new URL(o).host === (c.req.header('host') ?? new URL(c.req.url).host); } catch { return false; } } }));
const small = bodyLimit({ maxSize: 64 * 1024 }), withPicture = bodyLimit({ maxSize: 2 * 1024 * 1024 });
app.use((c, next) => (c.req.path === '/desk/details' ? withPicture : small)(c, next));
app.use(async (c, next) => { c.set('user', await whoIs(c)); await next(); if (!c.req.path.startsWith('/pic/')) c.header('Cache-Control', 'private, no-store'); });
const FREE = ['/login/code', '/logout', '/password', '/security', '/security/start'];
app.use(async (c, next) => {
  const u = c.get('user'), path = c.req.path;
  if (u && /^\/(desk|control|password|security)/.test(path)) {
    if (!u.checked) return c.redirect('/login/code');
    if (u.must_change && !FREE.includes(path)) return c.redirect('/password');
    if (u.role === 'platform' && !u.mfa_on && !u.must_change && !FREE.includes(path)) return c.redirect('/security'); // the control page is never open with only a password
  }
  await next();
});
app.onError((e, c) => {
  if (e instanceof HTTPException) return e.getResponse();
  const known = e instanceof Oops; if (!known) console.error(e);
  return c.html(<Page title="Something went wrong" user={c.get('user')}><div class="w small"><h1>{known ? 'Not done yet' : 'Something went wrong'}</h1><Note bad={known ? e.message : 'We could not do that. Try again in a minute.'} /><p>Go back in your browser. What you typed should still be there.</p></div></Page>, known ? 400 : 500);
});
app.notFound(c => c.html(<Page title="Page not found" user={c.get('user')}><div class="w small"><h1>We cannot find that page</h1><p class="lead">The link may be old, or the workshop may have left.</p><a class="btn" href="/workshops">Find a workshop</a></div></Page>, 404));
app.get('/help', c => c.html(<Help {...base(c)} />)); app.get('/privacy', c => c.html(<Privacy {...base(c)} />)); app.get('/terms', c => c.html(<Terms {...base(c)} />));

app.get('/join', c => c.html(<Page title="List your workshop" index {...base(c)}><div class="head"><div class="w"><h1>List your workshop</h1><p>Drivers near you compare workshops here and book the one they like. Want to see it first? <a href="/demo">Book a demo</a>.</p></div></div>
  <div class="w shopv join"><div><form method="post" class="stackf" data-once><Guard /><fieldset><legend>Your workshop</legend><Field label="Workshop name" name="shop" maxlength={40} hint="It goes on your board" /><Field label="Registered business name, or your own full name" name="legal" maxlength={120} hint="Only we see this" /><div class="pair"><Field label="Town or area" name="town" maxlength={80} /><Select label="Province" name="province" options={provinces} /></div><label>What are you good at?<textarea name="about" rows={4} maxlength={600} required></textarea></label></fieldset>
    <fieldset><legend>You</legend><div class="pair"><Field label="Your name" name="name" maxlength={80} autocomplete="name" /><Field label="Phone or WhatsApp" name="phone" type="tel" maxlength={24} autocomplete="tel" /></div><Field label="Email" name="email" type="email" maxlength={254} autocomplete="email" /><Field label="Choose a password" name="password" type="password" minlength={12} maxlength={200} autocomplete="new-password" hint="At least 12 characters. Three or four random words work well." /></fieldset>
    <label class="chk"><input type="checkbox" name="agree" value="yes" required /><span>I may sign up this workshop, and we agree to the <a href="/terms" target="_blank">terms</a> and <a href="/privacy" target="_blank">privacy rules</a>.</span></label><button class="btn big">Send</button></form></div>
    <aside class="side"><Board w={{ name: 'Your name here', town: 'Your town', colour: 'yellow' }} tag="p" /><h2>What happens next</h2><ol class="steps"><li><b>Set up your page</b><p>Add your repairs, prices and hours straight away.</p></li><li><b>We phone you</b><p>We check who you are before customers can see your page.</p></li><li><b>Take bookings</b><p>Agree on a day, send the price, and start when the customer says yes.</p></li></ol></aside></div></Page>));
const taken = ['admin', 'control', 'desk', 'libotech', 'lithabo', 'support', 'help'];
app.post('/join', async c => {
  if (!(await allow('join:' + ip(c), 5, 3600))) throw new Oops('Too many tries from this connection. Try again in an hour.');
  const f = await c.req.parseBody(); notSpam(f); if (f.agree !== 'yes') throw new Oops('Tick the box to agree to the terms.');
  const name = text(f.shop, 'Workshop name', 40), slug = slugOf(name); if (slug.length < 2) throw new Oops('Use a workshop name with letters.'); if (taken.includes(slug) || /^(mfana|example)/.test(slug)) throw new Oops('Please choose another workshop name.');
  const v = { legal: text(f.legal, 'Registered business name'), town: text(f.town, 'Town', 80), province: provinceOf(f.province), about: long(f.about, 'What you are good at', 600), who: text(f.name, 'Your name', 80), phone: phoneOf(f.phone), email: emailOf(f.email) }, pw = await hash(newPassword(f.password));
  const id = await forAll(async q => {
    if ((await q('SELECT 1 FROM person WHERE email = $1', [v.email])).length) throw new Oops('That email already has an account. Log in instead.');
    if ((await q('SELECT 1 FROM workshop WHERE slug = $1 OR lower(name) = lower($2)', [slug, name])).length) throw new Oops('A workshop already uses that name. Add your town to it.');
    const [w] = await q('INSERT INTO workshop (slug, name, about, town, province, phone, email, legal_name, agreed_version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id', [slug, name, v.about, v.town, v.province, v.phone, v.email, v.legal, RULES]);
    const [p] = await q("INSERT INTO person (workshop_id, role, name, email, password_hash) VALUES ($1,'owner',$2,$3,$4) RETURNING id", [w.id, v.who, v.email, pw]);
    await q('INSERT INTO log (workshop_id, who, what) VALUES ($1,$2,$3)', [w.id, v.who, 'Asked to join']); return p.id as string;
  });
  await signIn(c, id, true); return c.redirect('/desk', 303);
});

const home = (u: User) => u.role === 'platform' ? '/control' : '/desk';
const Login = ({ c, bad }: { c: C; bad?: string }) => <Page title="Log in" {...base(c)}><div class="w small"><h1>Log in</h1><p class="lead">For workshops on Mfana's Mechanic. Drivers do not need an account.</p><Note bad={bad} /><form method="post" action="/login" class="stackf"><Field label="Email" name="email" type="email" autocomplete="username" maxlength={254} /><Field label="Password" name="password" type="password" autocomplete="current-password" maxlength={200} /><button class="btn big">Log in</button></form><p class="soft">Forgot your password? Phone or WhatsApp us on 076 474 6836. New here? <a href="/join">List your workshop</a>.</p></div></Page>;
app.get('/login', c => { const u = c.get('user'); return u ? c.redirect(u.checked ? home(u) : '/login/code') : c.html(<Login c={c} />); });
app.post('/login', async c => {
  const f = await c.req.parseBody(), email = String(f.email ?? '').trim().toLowerCase().slice(0, 254), pw = String(f.password ?? '').slice(0, 200);
  if (!(await allow('login:' + email, 8, 900)) || !(await allow('login-ip:' + ip(c), 40, 900))) return c.html(<Login c={c} bad="Too many tries. Wait 15 minutes, then try again." />, 429);
  const [p] = await forAll(q => q('SELECT id, role, password_hash, mfa_on FROM person WHERE email = $1', [email]));
  if (!(await matches(pw, p?.password_hash))) return c.html(<Login c={c} bad="That email and password do not match." />, 401);
  if (!p.mfa_on) await forAll(q => q('DELETE FROM hit WHERE key = $1', ['login:' + email]));
  await signIn(c, p.id, !p.mfa_on); return c.redirect(p.mfa_on ? '/login/code' : p.role === 'platform' ? '/control' : '/desk', 303);
});
const Code = ({ c, bad }: { c: C; bad?: string }) => <Page title="Your code" {...base(c)}><div class="w small"><h1>Type your code</h1><p class="lead">Open your authenticator app and type the 6 numbers for Mfana's Mechanic.</p><Note bad={bad} /><form method="post" action="/login/code" class="stackf"><Field label="Code" name="code" autocomplete="one-time-code" maxlength={20} autofocus hint="No phone with you? Type one of your recovery codes." /><button class="btn big">Continue</button></form><form method="post" action="/logout"><button class="as-link">Log in as somebody else</button></form></div></Page>;
app.get('/login/code', c => { const u = c.get('user'); return !u ? c.redirect('/login') : u.checked ? c.redirect(home(u)) : c.html(<Code c={c} />); });
app.post('/login/code', async c => {
  const u = c.get('user'); if (!u) return c.redirect('/login'); if (u.checked) return c.redirect(home(u));
  if (!(await allow('code:' + u.id, 6, 900))) { await signOut(c); return c.html(<Login c={c} bad="Too many wrong codes. Wait 15 minutes, then log in again." />, 429); }
  if (!(await useCode(u.id, String((await c.req.parseBody()).code ?? '')))) return c.html(<Code c={c} bad="That code did not work. Wait for a new one and try again." />, 401);
  await forAll(q => q('DELETE FROM hit WHERE key = ANY($1)', [['code:' + u.id, 'login:' + u.email]])); await signIn(c, u.id, true); return c.redirect(home(u), 303);
});
app.post('/logout', async c => { await signOut(c); return c.redirect('/', 303); });

const Password = ({ c, u, bad, ok }: { c: C; u: User; bad?: string; ok?: string }) => <Page title="Password" {...base(c)}><div class="w small"><h1>{u.must_change ? 'Choose your own password' : 'Change your password'}</h1><Note bad={bad} ok={ok} /><form method="post" action="/password" class="stackf"><Field label="Password now" name="now" type="password" autocomplete="current-password" maxlength={200} /><Field label="New password" name="next" type="password" minlength={12} maxlength={200} autocomplete="new-password" hint="At least 12 characters. Three or four random words work well." /><button class="btn big">Save password</button></form>{ok && <a href={home(u)}>Continue</a>}</div></Page>;
app.get('/password', c => { const u = c.get('user'); return u ? c.html(<Password c={c} u={u} />) : c.redirect('/login'); });
app.post('/password', async c => {
  const u = c.get('user'); if (!u) return c.redirect('/login'); if (!(await allow('password:' + u.id, 8, 900))) throw new Oops('Too many tries. Wait 15 minutes.');
  const f = await c.req.parseBody(), [p] = await forAll(q => q('SELECT password_hash FROM person WHERE id = $1', [u.id]));
  if (!(await matches(String(f.now ?? ''), p.password_hash))) return c.html(<Password c={c} u={u} bad="That is not your password now." />, 400);
  const next = newPassword(f.next); if (next === f.now) throw new Oops('Choose a password that is different from the old one.'); const h = await hash(next);
  await forAll(async q => { await q('UPDATE person SET password_hash = $1, must_change = false WHERE id = $2', [h, u.id]); await q('DELETE FROM session WHERE person_id = $1 AND id <> $2', [u.id, u.session]); });
  return c.html(<Password c={c} u={{ ...u, must_change: false }} ok="Password changed. Everywhere else you were logged in is logged out." />);
});

// The second step: a code from an authenticator app.
app.get('/security', async c => {
  const u = c.get('user'); if (!u) return c.redirect('/login');
  if (u.mfa_on) return c.html(<Page title="Security" {...base(c)}><div class="w small"><h1>Your account is protected</h1><p class="lead">Each time you log in, we ask for your password and then a code from your phone.</p><p>New phone? Set it up again with a code from the old one, or with a recovery code.</p><form method="post" action="/security/start" class="stackf"><Field label="Code now" name="code" maxlength={20} autocomplete="one-time-code" /><button class="btn">Set up a new phone</button></form><p><a href={home(u)}>Back</a></p></div></Page>);
  return c.html(<Page title="Security" {...base(c)}><div class="w small"><h1>Protect your account</h1><p class="lead">{u.role === 'platform' ? 'The control page needs a second lock.' : 'Add a second lock, so that a stolen password is not enough to get into your account.'} You need a free authenticator app on your phone, like Google Authenticator or Microsoft Authenticator.</p><form method="post" action="/security/start"><button class="btn big">Start</button></form></div></Page>);
});
app.post('/security/start', async c => {
  const u = c.get('user'); if (!u) return c.redirect('/login');
  if (u.mfa_on) { if (!(await allow('code:' + u.id, 6, 900)) || !(await useCode(u.id, String((await c.req.parseBody()).code ?? '')))) throw new Oops('That code did not work. Wait for a new one and try again.'); }
  const secret = generateSecret(); // the old phone keeps working until the new one is confirmed
  await forAll(q => q("INSERT INTO setting VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value = excluded.value", ['mfa-new:' + u.id, encryptSecret(secret, u.id)]));
  return c.html(await scan(c, u, secret));
});
async function scan(c: C, u: User, secret: string, bad?: string) {
  const qr = await QRCode.toString(otpauthUri(secret, u.email), { type: 'svg', margin: 0 });
  return <Page title="Scan this" {...base(c)}><div class="w small"><h1>Scan this with your app</h1><Note bad={bad} /><div class="qr">{raw(qr)}</div><p>Cannot scan? Type this key into the app: <b class="code">{secret.match(/.{1,4}/g)!.join(' ')}</b></p><form method="post" action="/security" class="stackf"><Field label="The 6 numbers your app shows" name="code" inputmode="numeric" maxlength={8} autocomplete="one-time-code" /><button class="btn big">Turn it on</button></form></div></Page>;
}
app.post('/security', async c => {
  const u = c.get('user'); if (!u) return c.redirect('/login'); if (!(await allow('code:' + u.id, 12, 900))) throw new Oops('Too many tries. Wait 15 minutes.');
  const { decryptSecret, verifyTotp } = await import('./mfa.ts'), [n] = await forAll(q => q('SELECT value FROM setting WHERE key = $1', ['mfa-new:' + u.id])); if (!n) return c.redirect('/security');
  const secret = decryptSecret(n.value, u.id), step = verifyTotp(secret, String((await c.req.parseBody()).code ?? ''));
  if (step === null) return c.html(await scan(c, u, secret, 'Those numbers did not match. Wait for new ones and try again.'), 400);
  const codes = generateRecoveryCodes(8);
  await forAll(async q => { await q('UPDATE person SET mfa_secret = $2, mfa_on = true, mfa_step = $3, backup = $4 WHERE id = $1', [u.id, encryptSecret(secret, u.id), step, codes.hashed]); await q('DELETE FROM setting WHERE key = $1', ['mfa-new:' + u.id]); await q('DELETE FROM hit WHERE key = $1', ['code:' + u.id]); await q('DELETE FROM session WHERE person_id = $1 AND id <> $2', [u.id, u.session]); await q('INSERT INTO log (workshop_id, who, what) VALUES ($1,$2,$3)', [u.workshop_id, u.name, 'Turned on the second lock']); });
  return c.html(<Page title="Recovery codes" {...base(c)}><div class="w small"><h1>Write these down</h1><p class="lead">If you lose your phone, one of these gets you in. Each works once. We cannot show them again.</p><ul class="codes">{codes.plain.map(x => <li class="code">{x}</li>)}</ul><a class="btn big" href={home(u)}>I have written them down</a></div></Page>);
});
app.route('/', market);
app.route('/demo', demo);
app.route('/desk', desk);
app.route('/control', control);
export default app;
