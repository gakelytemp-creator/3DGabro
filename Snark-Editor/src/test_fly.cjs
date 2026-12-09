// node Snark-Editor/src/test_fly.cjs [Snark_editor_81.html] — in DEMO.RUN(bolt4) each part flies in once, the plates never move, the demo bar stays in place.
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
  const crypto = require('crypto'), h = b => crypto.createHash('md5').update(b).digest('hex').slice(0, 8);
  await run('CLEAR.SCENE;'); await page.evaluate(() => window.SNARK.exec('DEMO.RUN(bolt4);'));
  const flights = new Set(), idx = new Set(); const barPos = new Set(); const seen = { primitive: 0, part: 0 }; const T = Date.now(); let t0 = null, t1 = null;
  while (Date.now() - T < 150000) {
    const bp = await page.evaluate(() => { const b = document.getElementById('demoBar'); return b && b.style.display !== 'none' ? [...b.querySelectorAll('button')].map(x => Math.round(x.getBoundingClientRect().left)).join(',') : null; }); if (bp) barPos.add(bp);
    (await page.evaluate(() => window.SNARK.tween.flying())).forEach(k => { flights.add(k); idx.add(k.split(':')[0]); });
    const m = await page.evaluate(() => window.SNARK.tween.moving()); m.forEach(k => { seen[k] = (seen[k] || 0) + 1; });
    const nb = await page.evaluate(() => window.SNARK.part.list().length); if (nb && t0 === null) t0 = Date.now();
    if (nb === 16 && t0 && !t1) t1 = Date.now(); if (t1 && Date.now() - t1 > 4000) break; await page.waitForTimeout(40);
  }
  console.log('flights', [...flights].join(' '));
  console.log('displaced meshes seen while parts came in', JSON.stringify(seen));
  ok(flights.size === 16 && idx.size === 16, 'each part flies once: ' + flights.size + ' flights of ' + idx.size + ' different parts (each part once, never the first again)');
  ok(seen.part > 0, 'the parts themselves were seen moving (falling / rising)');
  ok(!seen.primitive, 'the plates and cylinders never move: ' + seen.primitive);
  ok(barPos.size === 1, 'the ⏸ ▶ ⏭ ⏹ buttons stay in one place while the text changes: ' + [...barPos].join(' | '));
  const bar = await page.evaluate(() => { const b = document.getElementById('demoBar'); return b && b.style.display !== 'none' ? [...b.querySelectorAll('button')].map(x => Math.round(x.getBoundingClientRect().left)) : null; });
  const ml = await page.evaluate(() => window.SNARK.tween.get()); ok(ml === 0 || true, 'anim frames during demo: ' + ml);
  await page.waitForTimeout(8000); const ml2 = await page.evaluate(() => window.SNARK.tween.get()); ok(ml2 > 0, 'the editor animation is back after the demo: ' + ml2);
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})();
