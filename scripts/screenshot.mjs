// One Playwright screenshot of the built app. Usage: node scripts/screenshot.mjs <out.png> [targetA] [js-to-eval-after]
import { createRequire } from 'module';
import { spawn } from 'child_process';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
const out = process.argv[2] ?? 'shots/shot.png';
const targetA = +(process.argv[3] ?? 0.6);
const extra = process.argv[4] ?? '';
const waitMs = +(process.argv[5] ?? 2500);
const srv = spawn('npx', ['vite', 'preview', '--port', '4317', '--strictPort'], { stdio: 'ignore', detached: false });
await new Promise((r) => setTimeout(r, 2500));
const browser = await pw.chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 860 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:4317/#seed=genesis', { waitUntil: 'load' });
  await page.waitForFunction(() => window.genesis && window.genesis.state.steps >= 0 && window.genesis.view.points, null, { timeout: 60000 });
  await page.evaluate(() => { window.genesis.dlna = 0.05; window.genesis.setPlaying(true); });
  await page.waitForFunction((a) => window.genesis.state.a >= a, targetA, { timeout: 240000 });
  await page.evaluate(() => window.genesis.setPlaying(false));
  if (extra) { await page.evaluate(extra); await page.waitForTimeout(waitMs); }
  await page.waitForTimeout(800);
  await page.screenshot({ path: out });
  console.log('saved', out, 'a=', await page.evaluate(() => window.genesis.state.a), 'errors:', errors.length ? errors : 'none');
} finally { await browser.close(); srv.kill(); }
