// node tools/shot.mjs "<path or url>" out.png [width height] : screenshot once the page title is 'ready' (or after WAIT ms)
import puppeteer from 'puppeteer-core';
const [,, path, out, w = 1100, h = 750] = process.argv;
const url = path.startsWith('http') ? path : `http://localhost:5310/${path.replace(/^\//, '')}`;
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio'] });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
p.on('console', (m) => console.log('[page]', m.text())); p.on('pageerror', (e) => console.log('[error]', e.message));
await p.goto(url); const wait = +(process.env.WAIT ?? 30000);
await p.waitForFunction(() => document.title === 'ready', { timeout: wait }).catch(() => console.log('[shot] not ready after', wait, 'ms'));
if (process.env.EVAL) console.log('[eval]', JSON.stringify(await p.evaluate(process.env.EVAL)));
if (process.env.AFTER) await new Promise((r) => setTimeout(r, +process.env.AFTER));
await p.screenshot({ path: out }); await b.close(); console.log('saved', out);
