// Shared by the browser tests: a Chrome with the real graphics card, one tidy page, and a firm end.
import puppeteer from 'puppeteer-core'; export const BASE = process.env.BASE ?? 'http://localhost:5310/', wait = (ms) => new Promise((r) => setTimeout(r, ms)); let B; const MAXS = +(process.env.MAXS ?? 85); setTimeout(() => { console.log(`stopped after ${MAXS} s`); bye(2); }, MAXS * 1000).unref?.();
export const launch = async (extra = []) => (B = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...extra] }));
export async function page(q = '', { w = 1200, h = 750, phone = false, dpr = 1, errs = [] } = {}) {
  const p = await B.newPage(); await p.setViewport({ width: w, height: h, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : dpr }); p.errs = errs; p.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(`${e.message} ${e.stack?.split('\n')[1] ?? ''}`)); p.on('response', (r) => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`)); await p.goto(BASE + (q ? '?' + q : '')); return p;
}
export const ready = (p, what = 'ready', ms = 60000) => p.waitForFunction((k) => window.__stats?.[k] > 0, { timeout: ms }, what).then(() => true, () => false);
/** Leaves for sure, even if Chrome hangs while closing. */
export async function bye(code = 0) { setTimeout(() => { B?.process()?.kill('SIGKILL'); process.exit(code); }, 3000); await B?.close().catch(() => {}); process.exit(code); }
