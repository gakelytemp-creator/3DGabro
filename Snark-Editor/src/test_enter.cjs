// node Snark-Editor/src/test_enter.cjs [Snark_editor_81.html] — Enter runs a line that ends with ";" (the other lines get their ";" too); Numpad Enter still runs.
// Needs Playwright with Chromium; three@0.180.0 from SNARK_NODE_MODULES (or installed next to the repo), as in test_page.cjs.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_81.html');
const NM = process.env.SNARK_NODE_MODULES || (() => { try { return path.resolve(path.dirname(require.resolve('three/package.json', { paths: [__dirname, process.cwd()] })), '..'); } catch { return null; } })();
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  if (NM) await page.route('https://cdn.jsdelivr.net/npm/**', route => { const p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1'), f = path.join(NM, p);
    if (!fs.existsSync(f)) { errs.push('MISSING ' + p); return route.abort(); } route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto('file://' + PAGE); await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(500);
  const run = async cmd => { await page.evaluate(c => window.SNARK.exec(c), cmd); await page.waitForTimeout(350); };
  const text = () => page.evaluate(() => window.__snark.PIPE.text);
  const parts = () => page.evaluate(() => window.SNARK.part.list());
  const bodies = () => page.evaluate(() => (window.__snark.S.foreign.bodies||[]).length);
  const boxOf = n => page.evaluate(n => { const b = window.__snark.S.foreign.bodies.find(b => b.patches.some(p => p.name.startsWith(n))); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < b.pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b.pos[i + a]); hi[a] = Math.max(hi[a], b.pos[i + a]); } return { lo, hi }; }, n);
  console.log('ERRS', errs.join(' | '));
  await run('CLEAR.SCENE;');
  const n0 = async () => (await page.evaluate(() => window.SNARK.objects.list().length));
  const val = () => page.evaluate(() => document.getElementById('termInput').value);
  await page.focus('#termInput');
  await page.keyboard.type('OBJECT.ADD.CUBE(20, 20, 20)'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  ok(await n0() === 0 && (await val()) === 'OBJECT.ADD.CUBE(20, 20, 20)\n', 'no ";": Enter only makes a new line, nothing added: ' + JSON.stringify(await val()));
  await page.keyboard.type('OBJECT.ADD.CYLINDER(10, 10);'); await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
  ok(await n0() === 2, 'a line with ";" + Enter runs the whole text (first line got ";" too): objects ' + await n0());
  await page.focus('#termInput'); await page.keyboard.type('HISTORY;'); await page.keyboard.press('NumpadEnter'); await page.waitForTimeout(600);
  ok(await val() === '', 'Numpad Enter still runs, the line is cleared');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
