// Bake the shop interiors (path traced on the GPU).
//   node tools/bake_shops.mjs cafe rest1 ... [--spp=1024] [--dn=1] [--sf=1]  render cells (kind or kind+variant) into data/shops/*.png
//   node tools/bake_shops.mjs --pack [--qb=.8] [--qf=.8]                     cells -> public/tex/shops_back.webp, shops_front.webp, shots/shops_sheet.png
// The page is served from here, so it works without vite and is not reloaded by edits in src/.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'data/shops'), arg = process.argv.slice(2), opt = (k, d) => { const a = arg.find((v) => v.startsWith(`--${k}=`)); return a ? +a.split('=')[1] : d; };
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.gltf': 'model/gltf+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); fs.mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, protocolTimeout: 600000, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--mute-audio'] });
const base = `http://127.0.0.1:${srv.address().port}`, p = await b.newPage(); p.on('console', (m) => { if (!/favicon|404/.test(m.text())) console.log('[page]', m.text()); }); p.on('pageerror', (e) => console.log('[error]', e.message)); let fail = 0;
try {
  await p.goto(`${base}/dev/bake_shops.html`); await p.waitForFunction(() => document.title === 'ready', { timeout: 30000 }); const kinds = await p.evaluate(() => window.kinds), cells = kinds.flatMap((k) => [k + 0, k + 1]);
  if (!arg.includes('--pack')) {
    const want = arg.filter((a) => !a.startsWith('--')).flatMap((a) => a === 'all' ? cells : kinds.includes(a) ? [a + 0, a + 1] : [a]);
    for (const c of want) { try { const r = await p.evaluate((n, v, o) => window.bake(n, v, o), c.slice(0, -1), +c.slice(-1), { spp: opt('spp', 1024), dn: opt('dn', 1), sf: opt('sf', 1) }); for (const k in r) fs.writeFileSync(path.join(out, `${c}_${k}.png`), Buffer.from(r[k], 'base64')); } catch (e) { fail = 1; console.log('[fail]', c, e.message.slice(0, 600)); } }
  } else {
    const rd = (c, k) => fs.readFileSync(path.join(out, `${c}_${k}.png`)).toString('base64'), r = await p.evaluate((c, a, f) => window.pack(c, a, f), cells.map((c) => ({ back: rd(c, 'back'), rgb: rd(c, 'rgb'), alpha: rd(c, 'alpha') })), opt('qb', .8), opt('qf', .8));
    const back = Buffer.from(r.back, 'base64'); fs.writeFileSync(path.join(root, 'public/tex/shops_back.webp'), back); const front = mux(Buffer.from(r.rgb, 'base64'), Buffer.from(r.alpha, 'base64')); fs.writeFileSync(path.join(root, 'public/tex/shops_front.webp'), front); console.log('back', back.length, 'front', front.length, 'sum', ((back.length + front.length) / 1e6).toFixed(2), 'MB');
    const s = await b.newPage(); await s.setViewport({ width: 4 * 524 + 12, height: 100 }); await s.goto(base + '/dev/shops/none'); await s.setContent(`<style>body{margin:0;background:#23262a;color:#eee;font:600 17px "Avenir Next",sans-serif;display:grid;grid-template-columns:repeat(4,512px);gap:12px;padding:12px}figure{margin:0;position:relative;height:408px}figcaption{height:24px}div{position:relative;width:512px;height:384px;background:url(${base}/public/tex/shops_back.webp) 0 0/512px auto}div:after{content:'';position:absolute;inset:0;background:url(${base}/public/tex/shops_front.webp) 0 0/512px auto;background-position:inherit}</style>` + cells.map((c, i) => `<figure><figcaption>${i} &nbsp; ${c.slice(0, -1)} ${c.slice(-1)}</figcaption><div style="background-position:0 -${i * 384}px"></div></figure>`).join(''), { waitUntil: 'networkidle0' }); await s.screenshot({ path: path.join(root, 'shots/shops_sheet.png'), fullPage: true });
  }
} finally { await b.close(); srv.close(); }
process.exitCode = fail;
/** VP8X container: lossy VP8 colour from one file, the lossless VP8L stream of a grey image as ALPH, so colour under alpha 0 survives */
function mux(rgb, al) {
  const ch = (f) => { const o = {}; for (let i = 12; i + 8 <= f.length;) { const n = f.readUInt32LE(i + 4); o[f.toString('latin1', i, i + 4)] = f.subarray(i + 8, i + 8 + n); i += 8 + n + (n & 1); } return o; }, V = ch(rgb)['VP8 '], L = ch(al).VP8L; if (!V || !L) throw new Error('unexpected webp chunks'); const w = V.readUInt16LE(6) & 0x3fff, h = V.readUInt16LE(8) & 0x3fff;
  const x = Buffer.alloc(10); x[0] = 0x10; x.writeUIntLE(w - 1, 4, 3); x.writeUIntLE(h - 1, 7, 3); const c = (t, d) => { const k = Buffer.alloc(8); k.write(t, 'latin1'); k.writeUInt32LE(d.length, 4); return Buffer.concat([k, d, Buffer.alloc(d.length & 1)]); }, body = Buffer.concat([Buffer.from('WEBP'), c('VP8X', x), c('ALPH', Buffer.concat([Buffer.from([1]), L.subarray(5)])), c('VP8 ', V)]), k = Buffer.alloc(8); k.write('RIFF'); k.writeUInt32LE(body.length, 4); return Buffer.concat([k, body]);
}
