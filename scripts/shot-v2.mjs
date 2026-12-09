// v2 visual check: ONE screenshot, ?test=1, software GL. Always run under `timeout 60`.
// Usage: node scripts/shot-v2.mjs out.png ["js to eval"] [waitMs] [query]
import { createRequire } from 'module';
import { spawn } from 'child_process';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const [out = 'shots/v2.png', js = '', wait = '1500', query = ''] = process.argv.slice(2);
const srv = spawn('npx', ['vite', 'preview', '--port', '4321', '--strictPort'], { stdio: 'ignore' });
const kill = () => { try { srv.kill(); } catch {} };
setTimeout(() => { console.log('self-timeout'); kill(); process.exit(2); }, 55000);
await new Promise((r) => setTimeout(r, 2000));
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:4321/?test=1${query}#seed=genesis`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.genesis && window.genesis.view.points, null, { timeout: 20000 });
  await page.evaluate(() => { localStorage.setItem('genesis.v2.tutorialSeen', '1'); genesis.dlna = 0.08; genesis.setPlaying(true); });
  await page.waitForFunction(() => genesis.state.a > 0.9 || !genesis.playing, null, { timeout: 20000 }).catch(() => {});
  if (js) await page.evaluate(js);
  await page.waitForTimeout(+wait);
  await page.screenshot({ path: out });
  console.log('saved', out, 'errors:', errors.length ? errors.slice(0, 5) : 'none');
} finally { await browser.close(); kill(); }
process.exit(0);
