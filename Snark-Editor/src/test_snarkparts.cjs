// node Snark-Editor/src/test_snarkparts.cjs [Snark_editor_84.html] — v84: the fastener generator makes Snark objects (every kind), fast,
// in one step of the history; names, saving and loading, REPLACE, FIT, collisions (a bolt goes through a hole, not through a plate).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_84.html');
const NM = process.env.SNARK_NODE_MODULES || null;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  if (NM) await page.route('https://cdn.jsdelivr.net/npm/**', route => { const p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1'), f = path.join(NM, p);
    if (!fs.existsSync(f)) { errs.push('MISSING ' + p); return route.abort(); } route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto('file://' + PAGE); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(500);
  const run = async (cmd, ms = 400) => { await page.evaluate(c => window.SNARK.exec(c), cmd); await page.waitForTimeout(ms); };
  const call = (name, args) => page.evaluate(async ([n, a]) => { const t0 = performance.now(); try { const r = await window.SNARK.commands[n](a); return { ms: performance.now() - t0, info: r.info, collision: r.collision, key: r.key }; } catch (e) { return { ms: performance.now() - t0, err: e.message }; } }, [name, args]);
  const parts = () => page.evaluate(() => window.SNARK.part.list());
  const objs = () => page.evaluate(() => window.__snark.S.objects.map(o => ({ id: o.id, name: o.name, kind: o.kind, size: o.size, p: o.p, n: o.n, role: o.role || null, xthread: o.xthread || null })));
  const hist = () => page.evaluate(() => document.querySelectorAll('#histList .row, #history .row').length || null);
  const box = names => page.evaluate(ns => { const T = window.__snark.THREE, B = new T.Box3(); window.__snark.scene.traverse(m => { if (!m.isMesh || m.userData.body === undefined) return; const b = window.__snark.PIPE.rec.bodies[m.userData.body], o = b && b.obj >= 0 ? window.__snark.S.objects[b.obj] : null; if (o && ns.includes(o.name)) B.union(new T.Box3().setFromObject(m)); }); return [B.min.toArray(), B.max.toArray()]; }, names);
  await run('RENDER.IDLE(OFF);'); await run('CLEAR.SCENE;');

  /* 1. every kind, as Snark objects; fast */
  const make = [['PART BOLT', 'ISO4017 M8 40'], ['PART BOLT', 'ISO4762 M8 30'], ['PART NUT', 'M8'], ['PART WASHER', 'ISO7089 M8'], ['PART WASHER', 'DIN127B M8'], ['PART ROD', 'M8 60']], times = [];
  for (const [c, a] of make) { const r = await call(c, a); times.push(Math.round(r.ms)); ok(!r.err && !r.collision && r.key, `${c}(${a}) → ${r.key || r.err || r.collision} (${Math.round(r.ms)} ms)`); }
  let O = await objs(), L = await parts();
  ok(L.length === 6 && L.every(p => !/MESH/.test(p.patch)), 'six parts known to PART.LIST: ' + L.map(p => p.patch).join(', '));
  ok(await page.evaluate(() => (window.__snark.S.foreign.bodies || []).length) === 0, 'no stored meshes: everything is Snark objects');
  const by = n => O.find(o => o.name === n);
  ok(by('ISO4017_M8x40_head').n === 6 && by('ISO4017_M8x40_shank').xthread && by('ISO4017_M8x40_chamfer').role === 'tool', 'ISO4017: hexagonal head, threaded shank, chamfer tool');
  ok(!by('ISO4762_M8x30_head').n && by('ISO4762_M8x30_socket').n === 6 && by('ISO4762_M8x30_socket').role === 'tool', 'ISO4762: round head, hexagonal socket tool');
  ok(by('ISO4032_M8').n === 6 && by('ISO4032_M8_drill').role === 'tool', 'ISO4032: hexagonal nut, tap drill');
  ok(by('ISO7089_M8_hole') && by('DIN127B_M8_slit').kind === 'box', 'washers: a hole; the spring washer also a slit');
  ok(by('DIN975_M8x60').xthread && by('DIN975_M8x60').xthread.len === 60, 'rod: thread over its 60 mm');
  const joins = await page.evaluate(() => window.__snark.S.joins.map(j => ({ k: j.kind || 'join', t: !!j.thread })));
  ok(joins.filter(j => j.t).length === 1 && joins.filter(j => j.k === 'cut').length === 5 && joins.filter(j => j.k === 'common').length === 2 && joins.filter(j => j.k === 'join').length === 2, 'joins: 2 head+shank, 2 chamfer commons, 5 cuts (socket, drill, 2 holes, slit), one internal thread: ' + JSON.stringify(joins));
  ok(Math.max(...times) < 2000, 'each part in one rebuild: ' + times.join(', ') + ' ms (before v84 each was ~15 rebuilds)');
  { const b = await box(['ISO4017_M8x40_head', 'ISO4017_M8x40_shank']); ok(Math.abs(b[1][2] - b[0][2] - 45.3) < 0.05, 'the bolt is 40 + head 5.3 high: ' + (b[1][2] - b[0][2]).toFixed(3)); }
  let r = await call('PART BOLT', 'ISO4017 M8 40'); ok(r.key === 'ISO4017_M8x40_2', 'a second one of the same is ISO4017_M8x40_2: ' + r.key);
  r = await call('PART BOLT', 'M8 40 L'); ok(/right-hand only/.test(r.err || ''), 'left-hand refused (MESH has it): ' + r.err);
  r = await call('PART ROD', 'M8'); ok(/length/.test(r.err || ''), 'a rod needs its length: ' + r.err);
  /* 2. one step in the history; saving and loading */
  const n0 = (await objs()).length; await run('UNDO;'); ok((await objs()).length === n0 - 3, 'one UNDO takes a whole bolt away (3 objects)'); await run('REDO;');
  const saved = await page.evaluate(() => window.__snark.PIPE.text); await run('CLEAR.SCENE;'); await page.evaluate(t => window.__snark.loadText(t), saved); await page.waitForTimeout(600);
  L = await parts(); O = await objs(); ok(L.length === 7 && O.length === n0, 'saved and read again: 7 parts, ' + O.length + ' objects');
  ok(O.find(o => o.name === 'ISO4017_M8x40_shank').xthread, 'the thread comes back too');
  /* 3. through holes, not through plates; REPLACE and FIT */
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(60, 60, 10);'); await run('OBJECT.ADD.CUBE(60, 60, 8);');
  const k = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key)); await run(`OBJECT.PLACE.${k[0]}(0, 0, 5);`); await run(`OBJECT.PLACE.${k[1]}(0, 0, 14);`);
  r = await call('PART BOLT', 'ISO4017 M8 40 AT 0 0 -22'); ok(r.collision && r.collision.length === 2, 'no holes: the bolt would cross both plates — refused: ' + JSON.stringify(r.collision));
  await run('OBJECT.ADD.CYLINDER(9, 40);'); const drill = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key).pop());
  await run(`OBJECT.CONDITION.TOOL(${drill});`); await run(`OBJECT.PLACE.${drill}(0, 0, 9);`); await run(`OBJECT.CUT.${drill}(${k[0]});`); await run(`OBJECT.CUT.${drill}(${k[1]});`);
  r = await call('PART BOLT', 'ISO4017 M8 40 AT 0 0 -22'); ok(!r.collision && r.key, 'with ⌀9 holes the bolt goes through: ' + (r.key || JSON.stringify(r)));
  const f = await call('PART FIT', r.key); ok(/grip 18\.0/.test(f.info || '') && /standard length 30/.test(f.info || ''), 'PART.FIT on a Snark bolt: ' + (f.info || f.err));
  r = await call('PART FIT', r.key + ' APPLY'); L = await parts(); ok(L.length === 1 && L[0].l === 30, 'PART.FIT(…, APPLY): the 30 mm bolt is in: ' + (r.info || r.err));
  { const b = await box(['ISO4017_M8x30_head', 'ISO4017_M8x30_shank']); ok(Math.abs(b[0][2] + 30 - 18) < 0.05, 'its head still on the stack: underside z = ' + (b[0][2] + 30).toFixed(3)); }
  await run('UNDO;'); L = await parts(); ok(L.length === 1 && L[0].l === 40, 'one UNDO brings the 40 mm bolt back');
  r = await call('PART NUT', 'M8 AT 0 0 -10'); ok(!r.collision && r.key, 'a nut on the bolt under the plates (the threads go into each other: allowed between parts): ' + (r.key || JSON.stringify(r.collision)));
  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
