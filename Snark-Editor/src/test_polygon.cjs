// node Snark-Editor/src/test_polygon.cjs [Snark_editor_81.html] — OBJECT.ADD.CYLINDER(d, h, N): 0 = cylinder, N>=3 = regular N-gon prism.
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
  await run('CLEAR.SCENE;');
  await run('OBJECT.ADD.CYLINDER(20, 10, 6);'); let I = await info();
  ok(I.objs.length === 1 && I.objs[0].kind === 'cyl' && I.objs[0].n === 6 && I.objs[0].size[0] === 20 && I.objs[0].size[1] === 10, 'ADD.CYLINDER(20,10,6) → hexagonal prism: ' + JSON.stringify(I.objs[0]));
  const pn = await page.evaluate(() => [...window.__snark.PIPE.text.matchAll(/^#@patch (\S+)/gm)].map(m => m[1]));
  ok(pn.length === 8 && pn.filter(n => /side\d$/.test(n)).length === 6, '8 patches: top, bottom, side1..side6: ' + pn.join(' '));
  const sceneVol = () => page.evaluate(() => { const sc = window.__snark.scene; if (!sc) return 'no scene'; const out = []; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && o.geometry) { const g = o.geometry, a = g.getAttribute('position'), ix = g.index; let v = 0; const P = i => [a.getX(i), a.getY(i), a.getZ(i)]; const n = ix ? ix.count : a.count; for (let i = 0; i < n; i += 3) { const A = P(ix ? ix.getX(i) : i), B = P(ix ? ix.getX(i + 1) : i + 1), C = P(ix ? ix.getX(i + 2) : i + 2); v += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; } out[o.userData.body] = (out[o.userData.body] || 0) + v; } }); return out; });
  const vols = () => page.evaluate(() => window.__snark.PIPE.ev.bodies.map(B => { const pos = [], idx = []; for (const pc of B.pieces) { const b0 = pos.length / 3; for (const v of pc.pos) pos.push(v); for (const i of pc.idx) idx.push(i + b0); } const m = window.__snark.meshStats({ pos, idx }); const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], pos[i + a]); hi[a] = Math.max(hi[a], pos[i + a]); } return { vol: m.volume, open: m.open, lo, hi }; }));
  let V = await vols(); const hex = 3 * Math.sqrt(3) / 2 * 100 * 10;
  ok(Math.abs(V[0].vol - hex) < 0.01 , 'hexagonal prism: volume ' + V[0].vol.toFixed(3) + ' = ' + hex.toFixed(3));
  ok(Math.abs(V[0].hi[0] - V[0].lo[0] - 20) < 1e-6 && Math.abs(V[0].hi[1] - V[0].lo[1] - 17.3205) < 1e-3 && Math.abs(V[0].hi[2] - V[0].lo[2] - 10) < 1e-6, 'bbox 20 × 17.32 × 10 (corner on X, flats on Y)');
  ok((await info()).bodies[0].obj === 0, 'the body is tied to its object');
  const L0 = await page.evaluate(() => window.SNARK.objects.list()); console.log(JSON.stringify(L0));
  await run('OBJECT.ADD.CYLINDER(20, 10);'); I = await info(); ok(I.objs.length === 2 && !I.objs[1].n, 'N missing → ordinary cylinder');
  await run('OBJECT.ADD.CYLINDER(20, 10, 0);'); I = await info(); ok(I.objs.length === 3 && !I.objs[2].n, 'N = 0 → ordinary cylinder');
  await run('OBJECT.ADD.CYLINDER(20, 10, 2);'); I = await info(); ok(I.objs.length === 3, 'N = 2 refused');
  await run('OBJECT.ADD.CYLINDER(20, 10, 4.5);'); I = await info(); ok(I.objs.length === 3, 'N = 4.5 refused');
  // a polygon tool cuts a hexagonal hole (compared with a round tool of the same size)
  const cutVol = async spec => {
    await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(60, 60, 10);'); await run('OBJECT.ADD.CYLINDER(' + spec + ');');
    const K = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key));
    await run('OBJECT.PLACE.' + K[0] + '(0, 0, 5);'); await run('OBJECT.CONDITION.TOOL.' + K[1] + ';'); await run('OBJECT.PLACE.' + K[1] + '(0, 0, 5);');
    const before = await sceneVol(); await run('OBJECT.CUT.' + K[1] + '(' + K[0] + ');');
    const after = await sceneVol(); return { before, after, K };
  };
  let R = await cutVol('20, 30'); console.log('round', JSON.stringify(R));
  R = await cutVol('20, 30, 6'); console.log('hex', JSON.stringify(R));
  ok(Array.isArray(R.after) && Math.abs(R.before[0] - R.after[0] - hex) < 2, 'plate with a hexagonal hole: ' + JSON.stringify(R.before) + ' → ' + JSON.stringify(R.after) + ', hole = ' + hex.toFixed(1));
  // the object survives a save → load as a mesh body (no recipe line)
  const text = await page.evaluate(() => window.__snark.PIPE.text); ok(/recipe .* cyl .* n=6 /.test(text), 'a recipe line carries the polygon (n=6): it is an object again after loading');
  // list, undo, edge, save → load
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CYLINDER(20, 10, 8);');
  ok((await page.evaluate(() => window.SNARK.objects.list()))[0].n === 8, 'objects.list() shows n = 8');
  const k8 = (await page.evaluate(() => window.SNARK.objects.list()))[0].key; await run('OBJECT.EDGE.' + k8 + '(ROUND, 2);');
  ok((await info()).objs[0].n === 8, 'OBJECT.EDGE on a polygon does nothing (refused), object intact');
  const oct = 2 * Math.SQRT2 * 100 * 10;
  let VV = await sceneVol(); ok(Math.abs(VV[0] - oct) < 0.01, 'octagonal prism volume ' + VV[0].toFixed(3) + ' = ' + oct.toFixed(3));
  const saved = await page.evaluate(() => window.__snark.PIPE.text);
  await run('CLEAR.SCENE;'); await page.evaluate(t => window.__snark.loadText(t), saved); await page.waitForTimeout(500);
  VV = await sceneVol(); ok(VV.length >= 1 && Math.abs(VV[0] - oct) < 0.01, 'after save → load the octagon is the same: ' + VV[0].toFixed(3));
  ok((await info()).objs.length === 1 && (await info()).objs[0].n === 8, 'after save → load it is still an object with n = 8');
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CYLINDER(20, 10, 6);'); await run('UNDO;'); ok((await info()).objs.length === 0, 'UNDO takes the polygon back');
  await run('REDO;'); I = await info(); ok(I.objs.length === 1 && I.objs[0].n === 6, 'REDO brings it back with n = 6');
  await run('OBJECT.ADD.CYLINDER(20, 10, 6);'); await run('OBJECT.ADD.CYLINDER(20, 10, 6);'); I = await info(); ok(I.objs.length === 3, 'three polygons side by side (no overlap refusal)');
  { const bx = await page.evaluate(() => { const sc = window.__snark.scene, bb = []; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined) { o.geometry.computeBoundingBox(); bb[o.userData.body] = o.geometry.boundingBox.clone(); } }); return bb.map(b => [b.min.x, b.max.x]); });
    let clash = false; for (let i = 0; i < bx.length; i++) for (let j = i + 1; j < bx.length; j++) if (bx[i][0] < bx[j][1] - 1e-6 && bx[j][0] < bx[i][1] - 1e-6) clash = true; ok(!clash, 'they were put apart: ' + JSON.stringify(bx.map(b => b.map(v => +v.toFixed(1))))); }
  console.log('bodies', JSON.stringify(I.bodies));
  console.log(errs.join('\n') || 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
