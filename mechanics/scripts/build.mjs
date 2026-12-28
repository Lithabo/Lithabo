// Builds the site in Vercel's Build Output format: one function, plus the font, styles and pictures.
import { build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const out = '.vercel/output', fn = `${out}/functions/index.func`, only = process.argv[2] === 'assets';
for (const d of ['public/img', 'public/fonts']) mkdirSync(d, { recursive: true });
copyFileSync('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', 'public/fonts/archivo.woff2');
// The two photos from the first Mfana's Mechanic site.
const cdn = process.env.PICTURES ?? 'https://d8j0ntlcm91z4.cloudfront.net/user_3MISz8wrnMecKoC3Gvu0ygP5u5m/';
const load = async f => { const r = await fetch(cdn + f); if (!r.ok) throw new Error(`Photo ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const save = (img, name, quality = 78) => img.webp({ quality }).toFile(`public/img/${name}.webp`);
if (!existsSync('public/img/brakes-800.webp')) {
  const shop = await load('hf_20261224_153549_6d331b9f-22f6-45f4-ab3e-1dfb4368a06b.c7b19e213213951e62417c5a168c5c7af5b7f36acde1e092298c496f90882c30.png');
  await save(sharp(shop).resize(2400), 'workshop-2400', 74); await save(sharp(shop).resize(1400), 'workshop-1400'); await save(sharp(shop).extract({ left: 1189, top: 137, width: 1429, height: 1270 }).resize(1000, 889), 'workshop-phone');
  const brakes = await load('hf_20261224_153550_472549e6-7359-4327-bcdb-b35f061c439c.0e51bb83f139e5626630ebb547717de513b752c4cbf1c6526b7a3afbde5f7b9f.png');
  await save(sharp(brakes).resize(1400), 'brakes-1400'); await save(sharp(brakes).resize(800), 'brakes-800');
}
if (only) process.exit(0);
rmSync(out, { recursive: true, force: true }); mkdirSync(fn, { recursive: true });
cpSync('public', `${out}/static`, { recursive: true });
await build({ entryPoints: ['scripts/vercel.ts'], outfile: `${fn}/index.mjs`, bundle: true, platform: 'node', target: 'node22', format: 'esm', jsx: 'automatic', jsxImportSource: 'hono/jsx', external: ['pg-native'], define: { 'process.env.NODE_ENV': '"production"' }, banner: { js: "import { createRequire } from 'node:module'; import { fileURLToPath as f_ } from 'node:url'; import { dirname as d_ } from 'node:path'; const require = createRequire(import.meta.url), __filename = f_(import.meta.url), __dirname = d_(__filename);" } });
writeFileSync(`${fn}/.vc-config.json`, JSON.stringify({ runtime: 'nodejs22.x', handler: 'index.mjs', launcherType: 'Nodejs', shouldAddHelpers: false, regions: ['fra1'], maxDuration: 30 }));
writeFileSync(`${out}/config.json`, JSON.stringify({ version: 3, routes: [
  { src: '/(fonts|img)/.*', headers: { 'Cache-Control': 'public, max-age=2592000' }, continue: true },
  { src: '/.*', headers: { 'X-Content-Type-Options': 'nosniff', 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains', ...(process.env.REVIEW === '1' ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}) }, continue: true },
  { handle: 'filesystem' }, { src: '/.*', dest: '/index' }] }));
console.log('Built');
