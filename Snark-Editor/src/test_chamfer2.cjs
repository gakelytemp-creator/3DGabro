// node Snark-Editor/src/test_chamfer2.cjs [Snark_editor_81.html] — a chamfer with two setbacks on a cylinder: (CHAMFER, t, t2) and (CHAMFER, t, ANGLE, deg).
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
  const sceneInfo = () => page.evaluate(() => { const sc = window.__snark.scene, out = []; sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && o.geometry) { const g = o.geometry, a = g.getAttribute('position'), ix = g.index; let v = 0, rTop = 0, zmax = -1e9; const P = i => [a.getX(i), a.getY(i), a.getZ(i)]; const n = ix ? ix.count : a.count; for (let i = 0; i < n; i += 3) { const A = P(ix ? ix.getX(i) : i), B = P(ix ? ix.getX(i + 1) : i + 1), C = P(ix ? ix.getX(i + 2) : i + 2); v += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; } for (let i = 0; i < a.count; i++) zmax = Math.max(zmax, a.getZ(i)); for (let i = 0; i < a.count; i++) if (Math.abs(a.getZ(i) - zmax) < 1e-6) rTop = Math.max(rTop, Math.hypot(a.getX(i), a.getY(i))); const b = o.userData.body; out[b] = { v: (out[b] ? out[b].v : 0) + v, rTop: Math.max(rTop, out[b] ? out[b].rTop : 0), zmax }; } }); return out; });
  const volOf = async cmds => { await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CYLINDER(20, 10);'); const k = (await page.evaluate(() => window.SNARK.objects.list()))[0].key; for (const c of cmds) await run(c.replace('#', k)); return { k, i: (await sceneInfo())[0], e: (await page.evaluate(() => window.SNARK.objects.list()))[0].edge }; };
  const sharp = await volOf(['OBJECT.EDGE.#(SHARP);']); const full = Math.PI * 100 * 10; ok(Math.abs(sharp.i.v - full) / full < 0.02, 'sharp cylinder volume ' + sharp.i.v.toFixed(1) + ' ~ ' + full.toFixed(1));
  const sym = await volOf(['OBJECT.EDGE.#(CHAMFER, 2, TOP);']); console.log('sym', JSON.stringify(sym.i), sym.e);
  const asym = await volOf(['OBJECT.EDGE.#(CHAMFER, 2, 1.15, TOP);']); console.log('asym', JSON.stringify(asym.i), asym.e);
  const area = 0.5 * 2 * 1.15, pap = area * 2 * Math.PI * (10 - 2 / 3 * 1) ; // centroid radius: vertices at r, r-2, r
  const cen = (10 + 8 + 10) / 3, exp = full - area * 2 * Math.PI * cen;
  ok(Math.abs(asym.i.v - exp) / exp < 0.01, 'asymmetric 2 × 1.15 top chamfer: volume ' + asym.i.v.toFixed(1) + ' vs ' + exp.toFixed(1) + ' (Pappus)');
  ok(Math.abs(asym.i.rTop - 8) < 0.05, 'top face radius 8 (retreat 2 across the cap): ' + asym.i.rTop.toFixed(3));
  ok(/× 1.15 mm/.test(String(asym.e)), 'edge text shows both distances: ' + asym.e);
  const ang = await volOf(['OBJECT.EDGE.#(CHAMFER, 2, ANGLE, 30, TOP);']); ok(Math.abs((asym.i.v - ang.i.v) - 0.0047 * 2 * Math.PI * cen) < 0.6 && Math.abs(ang.e.length) > 0 && /30/.test(ang.e), 'ANGLE 30 → t2 = 1.1547: ' + ang.e);
  const both = await volOf(['OBJECT.EDGE.#(CHAMFER, 2, 1.15);']); ok(both.i.v < asym.i.v - 50, 'top and bottom both chamfered: ' + both.i.v.toFixed(1));
  // save → load: the two numbers survive
  const text = await page.evaluate(() => window.__snark.PIPE.text); ok(/chamfer:2,1\.15/.test(text), 'file text: ' + (text.match(/#@edge.*chamfer[^\n]*/) || ['?'])[0]);
  await run('CLEAR.SCENE;'); await page.evaluate(t => window.__snark.loadText(t), text); await page.waitForTimeout(500);
  const back = await page.evaluate(() => window.SNARK.objects.list()[0]); ok(back && /× 1.15 mm/.test(back.edge), 'after save → load: ' + (back && back.edge));
  await run('UNDO;'); await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(30, 30, 30);'); const kc = (await page.evaluate(() => window.SNARK.objects.list()))[0].key; await run('OBJECT.EDGE.' + kc + '(CHAMFER, 2, 1);');
  ok((await page.evaluate(() => window.SNARK.objects.list()))[0].edge.indexOf('×') < 0, 'a cube refuses two setbacks');
  // a cut through the chamfered cylinder as a tool
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(60, 60, 10);'); await run('OBJECT.ADD.CYLINDER(20, 30);');
  const K = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key)); await run('OBJECT.EDGE.' + K[1] + '(CHAMFER, 2, 1.15);'); await run('OBJECT.PLACE.' + K[0] + '(0, 0, 5);'); await run('OBJECT.CONDITION.TOOL.' + K[1] + ';'); await run('OBJECT.PLACE.' + K[1] + '(0, 0, 5);');
  const b4 = (await sceneInfo())[0].v; await run('OBJECT.CUT.' + K[1] + '(' + K[0] + ');'); const af = (await sceneInfo())[0].v; console.log('cut', b4, af);
  ok(Math.abs((b4 - af) - Math.PI * 100 * 10) / (Math.PI * 100 * 10) < 0.01, 'a cut by the chamfered tool takes away a cylinder of the plate height: ' + (b4 - af).toFixed(1));
  console.log(errs.join('\n') || 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
