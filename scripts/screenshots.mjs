// Screenshots of every screen at 360px in English and Telugu, from web exports.
// Usage: CHROME=/path/to/chrome-headless-shell node scripts/screenshots.mjs
// Exports expected in ~/workspace/.exports/export-{farmer,shop,delivery}
// and admin dist in apps/admin/dist. Uses playwright-core (dev tool, not a
// runtime dependency):  npm i -D playwright-core  in a scratch dir, or set
// PLAYWRIGHT_CORE to its path.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';

import { createRequire } from 'node:module';
const require2 = createRequire(import.meta.url);
const { chromium } = require2(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const CHROME = process.env.CHROME;
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EXPORTS = path.join(os.homedir(), 'workspace', '.exports');

const APPS = {
  farmer: ['/', '/setup', '/home', '/product/p2', '/product/p1', '/shop/s1', '/cart', '/checkout',
    '/orders', '/order/o1', '/order/o2', '/profile', '/addresses', '/help', '/privacy', '/terms',
    '/support', '/delete-account'],
  shop: ['/', '/register', '/waiting', '/home', '/stock', '/orders', '/order/o3', '/history',
    '/profile', '/privacy', '/terms', '/support', '/delete-account'],
  delivery: ['/', '/register', '/waiting', '/home', '/trip/o1', '/history', '/profile',
    '/privacy', '/terms', '/support', '/delete-account'],
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

function serve(dir) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = path.join(dir, urlPath);
      if (!existsSync(file) || !path.extname(file)) file = path.join(dir, 'index.html'); // SPA fallback
      try {
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      } catch { res.writeHead(404); res.end('not found'); }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
let count = 0;
for (const [app, routes] of Object.entries(APPS)) {
  const { server, port } = await serve(path.join(EXPORTS, `export-${app}`));
  for (const lang of ['en', 'te']) {
    const dir = path.join(ROOT, 'screenshots', app, lang);
    await mkdir(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    for (const route of routes) {
      const name = route === '/' ? 'index' : route.replace(/^\//, '').replace(/\//g, '-');
      await page.goto(`http://127.0.0.1:${port}${route}?lang=${lang}`, { waitUntil: 'networkidle', timeout: 30000 }).catch(() => undefined);
      await page.waitForTimeout(1800);
      await page.screenshot({ path: path.join(dir, `${name}.png`) });
      count++;
      console.log(app, lang, route);
    }
    await page.close();
  }
  server.close();
}
// Admin (English internal tool): login + panel if demo button present.
{
  const { server, port } = await serve(path.join(ROOT, 'apps', 'admin', 'dist'));
  const dir = path.join(ROOT, 'screenshots', 'admin', 'en');
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: path.join(dir, 'login.png') }); count++;
  await page.locator('input').nth(1).fill('123456').catch(() => undefined);
  const btn = page.locator('button').first();
  if (await btn.count()) {
    await btn.click().catch(() => undefined);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(dir, 'panel.png') }); count++;
  }
  await page.close(); server.close();
}
await browser.close();
console.log(`TOTAL ${count} screenshots`);
