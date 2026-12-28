// Builds the site in Vercel's Build Output format: one function, plus the font, styles and pictures.
import { build } from 'esbuild';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const out = '.vercel/output', fn = `${out}/functions/index.func`, only = process.argv[2] === 'assets';
for (const d of ['public/img', 'public/fonts']) mkdirSync(d, { recursive: true });
copyFileSync('node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2', 'public/fonts/figtree.woff2');
// The photos are kept outside the code. Each one is saved in two sizes.
const cdn = process.env.PICTURES ?? 'https://d8j0ntlcm91z4.cloudfront.net/user_3MISz8wrnMecKoC3Gvu0ygP5u5m/';
const load = async f => { const r = await fetch(cdn + f); if (!r.ok) throw new Error(`Photo ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const photos = {
  mechanic: 'hf_20261228_152802_3a54d269-e6e3-474b-8e52-a654f7a4a99e.png', driver: 'hf_20261228_152802_72971eaa-4637-41d9-b6a6-0545c321a334.png', owner: 'hf_20261228_152802_a9655565-0057-4710-b9a1-5f1107c73ad8.png',
  oil: 'hf_20261228_153045_751d9fb4-1419-4c20-aa52-1a1e4ff3a4e5.png', tyres: 'hf_20261228_152804_b99b7770-b0e8-44d9-907d-f893d50244a5.png', battery: 'hf_20261228_152807_6e00e295-57a7-414c-947c-11a31128269e.png', suspension: 'hf_20261228_152805_157a8334-44d5-4887-8981-f7566530f992.png',
  scanner: 'hf_20261228_153234_e53b7239-8773-4cb7-9f54-49123f453195.png', brakes: 'hf_20261224_153550_472549e6-7359-4327-bcdb-b35f061c439c.0e51bb83f139e5626630ebb547717de513b752c4cbf1c6526b7a3afbde5f7b9f.png',
};
await Promise.all(Object.entries(photos).filter(([n]) => !existsSync(`public/img/${n}-800.webp`)).map(async ([n, f]) => { const b = await load(f); for (const w of [800, 1400]) await sharp(b).resize(w).webp({ quality: 76 }).toFile(`public/img/${n}-${w}.webp`); }));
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
