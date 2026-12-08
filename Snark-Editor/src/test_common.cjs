// node Snark-Editor/src/test_common.cjs [Snark_editor_81.html] — OBJECT.COMMON.<TOOL>(<OBJECT>): live intersection.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_81.html');
const NM = process.env.SNARK_NODE_MODULES || null;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  if (NM) await page.route('https://cdn.jsdelivr.net/npm/**', route => { const p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1'), f = path.join(NM, p);
    if (!fs.existsSync(f)) { errs.push('MISSING ' + p); return route.abort(); } route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto('file://' + PAGE); await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(500);
  const run = async cmd => { const r = await page.evaluate(c => window.SNARK.exec(c), cmd); await page.waitForTimeout(700); return r; };
  const vol = async () => { await page.waitForTimeout(2500); return page.evaluate(() => { const sc = window.__snark.scene, out = []; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && o.geometry) { const g = o.geometry, a = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : a.count, P = i => [a.getX(i), a.getY(i), a.getZ(i)]; let v = 0; for (let i = 0; i < n; i += 3) { const A = P(ix ? ix.getX(i) : i), B = P(ix ? ix.getX(i + 1) : i + 1), C = P(ix ? ix.getX(i + 2) : i + 2); v += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; } out[o.userData.body] = (out[o.userData.body] || 0) + +v.toFixed(3); } }); return out; }); };
  const wide = async () => { await page.waitForTimeout(2500); return page.evaluate(() => { const sc = window.__snark.scene; let w = 0; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body === 0 && o.geometry) { const a = o.geometry.getAttribute('position'); let lo = 1e9, hi = -1e9; for (let i = 0; i < a.count; i++) { lo = Math.min(lo, a.getX(i)); hi = Math.max(hi, a.getX(i)); } w = hi - lo; } }); return w; }); };
  const keys = () => page.evaluate(() => window.SNARK.objects.list().map(o => o.key));
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(20, 20, 20);'); await run('OBJECT.ADD.CYLINDER(12, 40);');
  let K = await keys(); await run('OBJECT.CONDITION.TOOL.' + K[1] + ';'); await run('OBJECT.PLACE.' + K[0] + '(0, 0, 10);'); await run('OBJECT.PLACE.' + K[1] + '(0, 0, 10);');
  let r = await page.evaluate(k => { try { return window.SNARK.commands['OBJECT COMMON'](k[1] + ' ' + k[0]); } catch (e) { return { err: e.message }; } }, K); await page.waitForTimeout(500);
  ok(!r.err && r.changed && /\(common\)/.test(r.info), 'OBJECT.COMMON made: ' + (r.info || r.err));
  let V = await vol(); const want = Math.PI * 36 * 20; console.log(JSON.stringify(V));
  ok(Math.abs(V[0] - want) / want < 0.01, 'cube ∩ cylinder Ø12 = a cylinder Ø12 × 20: ' + V[0] + ' ≈ ' + want.toFixed(1));
  r = await page.evaluate(k => { try { return window.SNARK.commands['OBJECT COMMON'](k[1] + ' ' + k[0]); } catch (e) { return { err: e.message }; } }, K); ok(!r.err && r.changed === false, 'the same again: nothing changes');
  await run('UNDO;'); await page.waitForTimeout(500); { const w = await wide(); ok(Math.abs(w - 20) < 1e-3, 'UNDO: the cube is whole again (width ' + w.toFixed(2) + ')'); }
  await run('REDO;'); V = await vol(); ok(Math.abs(V[0] - want) / want < 0.01, 'REDO: ∩ again');
  const text = await page.evaluate(() => window.__snark.PIPE.text); ok(/#@join SEAM_\d+ a=0 b=1 kind=common/.test(text), 'the file says kind=common');
  await page.evaluate(t => window.__snark.loadText(t), text); await page.waitForTimeout(800); V = await vol();
  ok(Math.abs(V[0] - want) / want < 0.01, 'after save → load: the same result ' + V[0]);
  K = await keys();
  r = await page.evaluate(k => { try { return window.SNARK.commands['OBJECT UNCOMMON'](k[1] + ' ' + k[0]); } catch (e) { return { err: e.message }; } }, K); await page.waitForTimeout(500);
  { const w = await wide(); ok(!r.err && r.changed && Math.abs(w - 20) < 1e-3, 'OBJECT.UNCOMMON: whole again (width ' + w.toFixed(2) + ')'); }
  r = await page.evaluate(k => { try { return window.SNARK.commands['OBJECT COMMON'](k[0] + ' ' + k[1]); } catch (e) { return { err: e.message }; } }, K); ok(!!r.err, 'a tool is the first, an object the second: ' + (r.err || 'accepted?'));
  const st = await page.evaluate(() => ({ issues: window.__snark.PIPE.issues.filter(i => i.level === 'error').map(i => i.msg) })); ok(!st.issues.length, 'no errors: ' + JSON.stringify(st));
  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
