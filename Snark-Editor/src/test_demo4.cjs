// node Snark-Editor/src/test_demo4.cjs [Snark_editor_81.html] — DEMO.RUN(bolt4): four bolts, the pause card, 16 parts at the end.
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
  const logTxt = () => page.evaluate(() => document.body.innerText);
  await run('CLEAR.SCENE;');
  await run('DEMO.RUN(bolt4);'); await page.waitForTimeout(2500);
  await run('DEMO.PAUSE;'); const card = await page.evaluate(() => document.getElementById('demoTxt').textContent); ok(/⏸/.test(card), 'bar shows pause: ' + card);
  const info = await page.evaluate(() => window.SNARK.commands['DEMO PAUSE']().info); console.log(info); ok(/by voice you would say: “/.test(info), 'the pause card tells the expected phrase');
  await run('DEMO.NEXT;'); await page.waitForTimeout(1500);
  await run('DEMO.PLAY;'); await page.waitForTimeout(90000);
  const dump = await page.evaluate(() => { const el = [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /🎬|cut|CUT|grip|hole/i.test(e.textContent)); return el.map(e => e.textContent.trim().slice(0, 160)); }); console.log(dump.slice(-30).join('\n'));
  const L = await parts(); console.log('parts', L.length, 'objects', (await page.evaluate(() => window.SNARK.objects.list().map(o => o.key + ':' + JSON.stringify(o.size||'') + '@' + JSON.stringify(o.p)))).join(' '));
  ok(L.length === 16, '16 standard parts (4 × bolt, 2 washers, nut)');
  console.log('SEAMS', await page.evaluate(() => JSON.stringify(window.SNARK.objects.seams().map(s => [s.key, s.info || s.d || s.name]).slice(0, 10)))); await run('VIEW(TOP);'); await page.waitForTimeout(1200); await page.screenshot({ path: process.env.SHOT || '/tmp/demo4.png' });
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
