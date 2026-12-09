// node Snark-Editor/src/test_snarkpart.cjs [Snark_editor_81.html] — PART.BOLT(…, SNARK) and PART.NUT(…, SNARK): fasteners made of Snark objects.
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
  const run = async cmd => { const r = await page.evaluate(c => window.SNARK.exec(c), cmd); if (process.env.V) console.log('  >', cmd, JSON.stringify(r)); await page.waitForTimeout(400); };
  const info = () => page.evaluate(() => { const S = window.__snark.S; return { objs: S.objects.map(o => ({ kind: o.kind, n: o.n, size: o.size })), nb: window.__snark.PIPE.rec.bodies.length,
    bodies: window.__snark.PIPE.rec.bodies.map(b => ({ kind: b.kind, obj: b.obj })) }; });
  const vol = () => page.evaluate(() => { let V = 0; for (const m of window.__snark.PIPE.group ? [] : []) ; const out = []; window.__snark.scene && 0; return null; });
  const log = () => page.evaluate(() => (window.SNARK.lastLog || []).slice(-3));
  const sceneInfo = () => page.evaluate(() => { const sc = window.__snark.scene, out = {}; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && o.geometry) { const g = o.geometry, a = g.getAttribute('position'), ix = g.index; let v = 0; const P = i => [a.getX(i), a.getY(i), a.getZ(i)]; const n = ix ? ix.count : a.count; for (let i = 0; i < n; i += 3) { const A = P(ix ? ix.getX(i) : i), B = P(ix ? ix.getX(i + 1) : i + 1), C = P(ix ? ix.getX(i + 2) : i + 2); v += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; } out[o.userData.body] = (out[o.userData.body] || 0) + v; } }); return out; });
  const exec = async c => { const r = await page.evaluate(c => { try { return window.SNARK.commands[c.name](c.args); } catch (e) { return { err: e.message }; } }, c); await page.waitForTimeout(500); return r; };
  await run('CLEAR.SCENE;');
  let r = await exec({ name: 'PART BOLT', args: 'ISO4017 M8 40 SNARK' }); console.log(JSON.stringify(r));
  ok(!r.err && r.changed, 'PART.BOLT(ISO4017, M8, 40, SNARK) made: ' + (r.info || r.err));
  const objs = () => page.evaluate(() => window.SNARK.objects.list().map(o => [o.key, o.p, o.size, o.n, o.tool]));
  let O = await objs(); console.log(JSON.stringify(O));
  ok(O.length === 3 && O.some(o => o[3] === 6) && O.filter(o => o[4]).length === 1, 'three objects: a hexagonal prism, a cylinder and the chamfer tool');
  const sm = await page.evaluate(() => window.SNARK.objects.seams()); console.log(JSON.stringify(sm));
  ok(sm.length === 2 && /1 contour/.test(sm[0].text) && /\(common\)/.test(sm[1].text), 'head and shank are joined, the head is the common part with the chamfer tool: ' + sm[0].text);
  let V = await sceneInfo(); const vals = Object.values(V); console.log(JSON.stringify(vals));
  const head = 3 * Math.sqrt(3) / 2 * Math.pow(13 / Math.cos(Math.PI / 6) / 2 * 1, 2) * 5.3, shank = Math.PI * 16 * 40 * 0.85;      /* v81: the external thread takes away about 15 % of the shank */
  ok(vals.length >= 1 && Math.abs(vals.reduce((s, x) => s + x, 0) - (head + shank)) / (head + shank) < 0.06, 'bolt volume ' + vals.reduce((s, x) => s + x, 0).toFixed(0) + ' ~ ' + (head + shank).toFixed(0));
  r = await exec({ name: 'PART NUT', args: 'M8 SNARK' }); console.log(JSON.stringify(r)); ok(!r.err && r.changed, 'PART.NUT(M8, SNARK): ' + (r.info || r.err));
  const sm2 = await page.evaluate(() => window.SNARK.objects.seams()); console.log(JSON.stringify(sm2.map(s => s.text)));
  ok(sm2.length === 4 && /thread M8/.test(sm2[2].text) && /2 contours/.test(sm2[2].text) && /\(common\)/.test(sm2[3].text), 'the nut has a hole with a thread and a chamfer: ' + sm2[2].text);
  O = await objs(); ok(O.length === 6 && O.filter(o => o[4]).length === 3, 'six objects (three are tools: chamfer of the head, drill and chamfer of the nut)');
  { const prof = await page.evaluate(() => { const sc = window.__snark.scene, res = {}; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && o.geometry && [0, 3].includes(o.userData.body)) { const a = o.geometry.getAttribute('position'), cx = o.userData.body === 0 ? 0 : 40; let zc = 1e9, zt = -1e9, zb = 1e9; for (let i = 0; i < a.count; i++) { const r = Math.hypot(a.getX(i) - cx, a.getY(i)); if (r > 7.4 && a.getZ(i) > 42) { zc = Math.min(zc, a.getZ(i)); zt = Math.max(zt, a.getZ(i)); } } res[o.userData.body] = { zc, zt }; } }); return res; });
    console.log(JSON.stringify(prof)); ok(Math.abs(prof[0].zt - 44.53) < 0.02 && Math.abs(prof[0].zc - 44.53) < 0.02, 'head: the corners are cut — the top of the corner at z ≈ 44.53 while the flats stay at 45.3 (30° cone)'); }
  r = await exec({ name: 'PART BOLT', args: 'ISO4017 M10 30 AT 60 0 0 SNARK' }); ok(!r.err, 'a second bolt AT 60 0 0 : ' + (r.info || r.err));
  O = await objs(); const bolt2 = O.filter(o => Math.abs(o[1][0] - 60) < 1e-6); ok(bolt2.length === 3 && bolt2.some(o => Math.abs(o[1][2] - (30 + 6.4 / 2 + 3.2 * 0.5 + 0.0)) < 3.3), 'standing at x = 60: ' + JSON.stringify(bolt2.map(o => o[1])));
  r = await exec({ name: 'PART BOLT', args: 'ISO4762 M8 30 SNARK' }); ok(!r.err && /socket/.test(r.info || ''), 'v84: ISO4762 is made in Snark too: ' + (r.info || r.err));
  r = await exec({ name: 'PART WASHER', args: 'M8 SNARK' }); ok(!r.err && /ring/.test(r.info || ''), 'v84: the washer is made in Snark too: ' + (r.info || r.err));
  const st = await page.evaluate(() => ({ same: window.__snark.PIPE.objectsSame, issues: window.__snark.PIPE.issues.filter(i => i.level === 'error').map(i => i.msg) })); ok(st.same === true && !st.issues.length, 'write ⇄ read agrees, no errors: ' + JSON.stringify(st));
  console.log(errs.join('\n') || 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
