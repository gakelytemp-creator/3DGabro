// node Snark-Editor/src/test_part.cjs (v84: the MESH form — the Snark form is test_snarkparts.cjs) [Snark_editor_81.html] — the PART commands in a headless browser.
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
  const bodies = () => page.evaluate(() => window.__snark.S.foreign.bodies.length);
  const boxOf = n => page.evaluate(n => { const b = window.__snark.S.foreign.bodies.find(b => b.patches.some(p => p.name.startsWith(n))); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < b.pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b.pos[i + a]); hi[a] = Math.max(hi[a], b.pos[i + a]); } return { lo, hi }; }, n);
  await run('CLEAR.SCENE;');
  await run('PART.BOLT(ISO4017, M8, 40, MESH);'); let L = await parts();
  ok(L.length === 1 && L[0].std === 'ISO4017' && L[0].size === 'M8' && L[0].l === 40, 'PART.BOLT put a bolt in the scene with its metadata: ' + JSON.stringify(L[0]));
  ok(/#@fastener ISO4017_M8x40 /.test(await text()), 'the #@fastener line is in the Snark text (so in the saved file)');
  let b = await boxOf('ISO4017_M8x40'); ok(Math.abs(b.hi[2] - b.lo[2] - 45.3) < 0.01, 'height = 40 + head 5.3: ' + (b.hi[2] - b.lo[2]).toFixed(3));
  await run('PART.NUT(M8, MESH);'); await run('PART.WASHER(M8, MESH);'); await run('PART.WASHER(DIN127B, M8, MESH);'); await run('PART.ROD(M8, 1000, MESH);'); await run('PART.BOLT(ISO4762, M10, 30, L, MESH);');
  L = await parts(); ok(L.length === 6 && L.some(p => p.hand === 'L' && p.std === 'ISO4762'), '6 parts: ' + L.map(p => p.std + ' ' + p.size + (p.l ? '×' + p.l : '')).join(', '));
  ok(await bodies() === 6, 'six separate bodies, no overlap by construction (each stepped past the last)');
  // save → clear → load: the metadata comes back
  const saved = await text(); await run('CLEAR.SCENE;'); ok((await parts()).length === 0, 'cleared');
  await page.evaluate(t => window.__snark.loadText(t), saved); await page.waitForTimeout(400); L = await parts(); ok(L.length === 6, 'after saving and loading again the 6 parts still know what they are');
  // replace: the head stays, the tip moves
  await run('CLEAR.SCENE;'); await run('PART.BOLT(ISO4017, M8, 40, MESH);'); b = await boxOf('ISO4017_M8x40'); const under = b.lo[2] + 40;
  await run('PART.REPLACE(ISO4017_M8x40, 50);'); L = await parts(); ok(L.length === 1 && L[0].l === 50, 'PART.REPLACE → length 50 in the metadata');
  b = await boxOf('ISO4017_M8x50'); ok(Math.abs(b.lo[2] + 50 - under) < 1e-6, 'the head underside stayed at z=' + under + ' (tip moved down)');
  await run('PART.REPLACE(ISO4017_M8x50, M10, 60);'); L = await parts(); ok(L[0].size === 'M10' && L[0].l === 60, 'size and length changed together');
  await run('UNDO(2);'); L = await parts(); ok(L.length === 1 && L[0].size === 'M8' && L[0].l === 50, 'UNDO(2) takes the replace back');
  // fit: two plates, a bolt on top
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(60, 60, 10);'); await run('OBJECT.ADD.CUBE(60, 60, 8);');
  const keys = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key)); ok(keys.length === 2, 'two plates: ' + keys.join(', '));
  await run(`OBJECT.PLACE.${keys[0]}(0, 0, 5);`); await run(`OBJECT.PLACE.${keys[1]}(0, 0, 14);`);
  await run('PART.BOLT(ISO4017, M8, 40, AT, 0, 0, -22, MESH);');            // underside at z = 18, the top of the stack
  L = await parts(); const nm = L[0].patch; const info = await page.evaluate(n => window.SNARK.commands['PART FIT'](n).info, nm); console.log('     ' + info);
  ok(/grip 18\.0/.test(info), 'PART.FIT measured the grip: 10 + 8 = 18 mm');
  ok(/standard length 30/.test(info), 'grip 18 + nut 6.8 + 2×1.25 = 27.3 → standard length 30');
  await run(`PART.FIT(${nm}, APPLY);`); L = await parts(); ok(L.length === 1 && L[0].l === 30, 'PART.FIT(..., APPLY) replaced the bolt by the 30 mm one');
  b = await boxOf('ISO4017_M8x30'); ok(Math.abs(b.lo[2] + 30 - 18) < 1e-6, 'its head still sits on the stack (underside z=18)');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
