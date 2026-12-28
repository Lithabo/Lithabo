{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], top = $('.top'), mb = $('#mb');
mb.onclick = () => { const o = top.classList.toggle('open'); mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; };
$('#nav').addEventListener('click', e => { if (e.target.closest('a') && top.classList.contains('open')) mb.click(); });
// The example price on the front page.
const demo = $('#demo');
if (demo) { const first = demo.innerHTML, say = $('#demo-say'); demo.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const a = b.dataset.a; if (!a) { demo.innerHTML = first; say.textContent = 'Waiting for your answer'; $('button', demo).focus(); return; } demo.innerHTML = `<p class="said ${a}">${a === 'yes' ? 'You approved this' : 'You said no'}</p><button type="button" class="as-link">Start again</button>`; say.textContent = a === 'yes' ? 'Approved. The repair can start.' : 'No repair will start.'; $('button', demo).focus(); }); }
// Compare: 2 or 3 at a time.
const ticks = $$('[data-cmp]'), bar = $('.cmpbar');
if (bar) { const f = () => { const n = ticks.filter(t => t.checked).length; ticks.forEach(t => { t.disabled = !t.checked && n >= 3; }); bar.classList.toggle('on', n > 0); $('[data-cmpsay]').textContent = n === 0 ? 'Tick 2 or 3 workshops to compare them.' : n === 1 ? 'Tick one more to compare.' : `${n} workshops ticked.`; $('button', bar).disabled = n < 2; }; ticks.forEach(t => t.addEventListener('change', f)); addEventListener('pageshow', f); f(); }
for (const b of $$('[data-copy]')) if (navigator.clipboard) { b.hidden = false; b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Link copied'; } catch { b.textContent = 'Hold the address bar to copy it'; } }); }
// Adds up a price while the workshop types it. The server adds it up again.
for (const f of $$('[data-sum]')) { const out = $('[data-total]', f); f.addEventListener('input', () => { const t = $$('[name=cost]', f).reduce((a, i) => a + (Number(i.value.replace(/^R/i, '').replace(/\s/g, '').replace(',', '.')) || 0), 0); out.textContent = t ? 'Total R' + t.toFixed(t % 1 ? 2 : 0).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') : ''; }); }
// Demo times: one day at a time. Without this script every day is listed.
const slots = $('[data-slots]');
if (slots) {
  const days = $$('.slotday', slots), bar = document.createElement('div'), said = $('[data-picked]'); bar.className = 'days'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-labelledby', 'pick');
  const open = n => { days.forEach((d, i) => { d.hidden = i !== n; }); $$('button', bar).forEach((b, i) => b.setAttribute('aria-pressed', i === n)); };
  const say = () => { const r = $('[name=slot]:checked', slots); said.textContent = r ? 'You chose ' + r.dataset.say : ''; };
  days.forEach((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.dataset.day.replace(/,? /, '\n'); b.addEventListener('click', () => open(i)); bar.append(b); });
  $('#pick').after(bar); open(Math.max(0, days.findIndex(d => $(':checked', d)))); say(); slots.addEventListener('change', say);
  slots.addEventListener('submit', e => { if ($('[name=slot]:checked', slots)) return; e.preventDefault(); e.stopPropagation(); said.textContent = 'Choose a time first.'; bar.scrollIntoView({ block: 'center' }); $('button', bar).focus({ preventScroll: true }); });
}
for (const r of $$('.paints input')) r.addEventListener('change', () => { $('[data-board] .board').className = 'board ' + r.value; });
document.addEventListener('submit', e => { const f = e.target; if (!f.matches('[data-once]')) return; if (f.dataset.sent) return e.preventDefault(); f.dataset.sent = '1'; const b = e.submitter; b?.setAttribute('aria-busy', 'true'); setTimeout(() => { delete f.dataset.sent; b?.removeAttribute('aria-busy'); }, 8000); });
// Show or hide what you typed in a password box.
for (const i of $$('input[type=password][autocomplete$="-password"]')) {
  const w = document.createElement('span'), b = document.createElement('button'), l = i.closest('label'), name = l?.firstChild?.textContent.trim() || 'Password', h = l && $('small', l);
  const set = on => { i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-label', (on ? 'Hide: ' : 'Show: ') + name); };
  w.className = 'pw'; b.type = 'button'; i.setAttribute('aria-label', name); if (h) { h.id ||= 'hint-' + i.name; i.setAttribute('aria-describedby', h.id); }
  i.autocapitalize = 'none'; i.spellcheck = false; i.replaceWith(w); w.append(i, b); set(false);
  b.addEventListener('click', () => set(i.type === 'password')); i.form?.addEventListener('submit', () => set(false));
}
// Makes a phone photo small enough to load fast, and drops hidden details like where it was taken.
for (const i of $$('[data-shrink]')) i.addEventListener('change', async () => {
  const f = i.files[0]; if (!f) return;
  try {
    const b = await createImageBitmap(f), w = Math.min(1200, b.width), h = Math.round(w * b.height / b.width), c = Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').drawImage(b, 0, 0, w, h);
    const out = await new Promise(r => c.toBlob(r, 'image/webp', .82)), ok = out?.type === 'image/webp' ? out : await new Promise(r => c.toBlob(r, 'image/jpeg', .84));
    const d = new DataTransfer(); d.items.add(new File([ok], ok.type === 'image/webp' ? 'photo.webp' : 'photo.jpg', { type: ok.type })); i.files = d.files;
    const g = new Image(); g.alt = ''; g.src = URL.createObjectURL(ok); document.getElementById(i.dataset.shrink).replaceChildren(g);
  } catch { /* the server checks the file as well */ }
});
}
