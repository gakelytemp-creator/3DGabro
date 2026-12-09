// node Snark-Editor/src/test_carry.cjs [Snark_editor_85.html] — v85: the loupe button (one press finer, a double press pins / unpins the quiet loupe);
// what is moved carries what belongs to it (a bolt by its head: shank, chamfer, thread; a nut: its tap drill; a drill of two plates stays with one plate).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_85.html');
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
  const st = () => page.evaluate(() => ({ pin: document.getElementById('bLoupe').classList.contains('pin'), on: window.SNARK.idle.on, busy: window.SNARK.refine.busy, shown: window.SNARK.refine.shown, level: window.SNARK.refine.level }));

  /* 1. the loupe button */
  let s = await st(); ok(!s.on && !s.pin, 'at first the quiet loupe is off (the loupe is not red)');
  await page.waitForTimeout(2200); s = await st(); ok(!s.busy && !s.shown, 'standing still 2 s: nothing refines by itself');
  await page.click('#bLoupe');
  await page.waitForFunction(() => window.SNARK.refine.busy || window.SNARK.refine.shown, null, { timeout: 8000 }).catch(() => {}); s = await st(); ok((s.busy || s.shown) && !s.pin, 'one press: this view is drawn finer, the loupe is not red');
  await page.waitForFunction(() => window.SNARK.refine.shown && !window.SNARK.refine.busy, null, { timeout: 60000 }).catch(() => {});
  await page.mouse.click(700, 120); await page.waitForTimeout(300);
  await page.dblclick('#bLoupe'); await page.waitForTimeout(200); s = await st(); ok(s.pin && s.on, 'a double press: pinned, the loupe is red');
  ok(!(await page.evaluate(() => window.SNARK.refine.busy && !window.SNARK.idle.busy)), 'the double press did not start the one-press loupe');
  await page.waitForFunction(() => window.SNARK.idle.busy || window.SNARK.idle.done, null, { timeout: 8000 }).catch(() => {}); s = await st(); ok(await page.evaluate(() => window.SNARK.idle.busy || window.SNARK.idle.done), 'pinned: standing still, it refines by itself');
  await page.reload(); await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(500); s = await st(); ok(s.pin && s.on, 'pinned is remembered after a reload');
  await page.mouse.click(700, 120); await page.dblclick('#bLoupe'); await page.waitForTimeout(200); s = await st(); ok(!s.pin && !s.on, 'a double press again: unpinned');
  const log = await page.evaluate(() => document.body.textContent); ok(/RENDER\.IDLE[.(]OFF/i.test(log), 'the double press is in the log as a command (RENDER.IDLE(OFF))' + (/IDLE/.test(log) ? ' … ' + log.slice(log.indexOf('IDLE') - 80, log.indexOf('IDLE') + 80) : ' (no IDLE in the page)') + (/RENDER\.IDLE/i.test(log) ? '' : ' — log: ' + log.slice(-400)));

  /* 2. what is moved carries what belongs to it */
  await run('CLEAR.SCENE;'); await run('PART.BOLT(ISO4017, M8, 30, AT, 0, 0, 0);', 800); await run('PART.BOLT(ISO4762, M8, 30, AT, 60, 0, 0);', 800); await run('PART.NUT(M8, AT, 0, 0, 2);', 800); await run('PART.WASHER(M8, AT, 0, 0, 10);', 600);
  const before = await page.evaluate(() => Object.fromEntries(window.__snark.S.objects.map(o => [o.name, o.p.slice()])));
  const meshes = () => page.evaluate(() => { const T = window.__snark.THREE, out = {}; window.__snark.scene.traverse(m => { if (!m.isMesh || m.userData.body === undefined) return; const b = window.__snark.PIPE.rec.bodies[m.userData.body], o = b && b.obj >= 0 ? window.__snark.S.objects[b.obj] : null; if (!o) return; const B = new T.Box3().setFromObject(m); out[o.name] = [+(B.max.x - B.min.x).toFixed(2), +(B.max.z - B.min.z).toFixed(2), +B.min.x.toFixed(2)]; }); return out; });
  const m0 = await meshes();
  // the head alone is taken and moved along +X by the handle (the socket bolt, standing apart)
  await page.evaluate(() => window.__snark.select(window.__snark.S.objects.find(o => o.name === 'ISO4762_M8x30_head').id));
  await run('VIEW.FIT;', 800);
  const drag = async (axis, px) => { const g = await page.evaluate(ax => { const sc = window.__snark.scene, cam = window.__snark.camera, r = window.__snark.canvas.getBoundingClientRect(); let tip = null, ctr = null;
      sc.traverse(o => { if (o.userData && o.userData.gz && o.userData.gz.kind === 'move' && o.userData.gz.axis === ax && o.geometry.type === 'ConeGeometry') tip = o; if (o.userData && o.userData.gz && o.userData.gz.kind === 'role') ctr = o; });
      const P = o => { const v = o.getWorldPosition(new window.__snark.THREE.Vector3()).project(cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }; return tip && ctr ? { tip: P(tip), c: P(ctr) } : null; }, axis);
    if (!g) return false; const dx = g.tip[0] - g.c[0], dy = g.tip[1] - g.c[1], L = Math.hypot(dx, dy); await page.mouse.move(...g.tip); await page.mouse.down();
    for (let i = 1; i <= 25; i++) { await page.mouse.move(g.tip[0] + dx / L * px * i / 25, g.tip[1] + dy / L * px * i / 25); await page.waitForTimeout(20); } await page.mouse.up(); await page.waitForTimeout(1500); return true; };
  ok(await drag(0, 120), 'the head dragged along +X');
  const after = await page.evaluate(() => Object.fromEntries(window.__snark.S.objects.map(o => [o.name, o.p.slice()])));
  const dx = n => +(after[n][0] - before[n][0]).toFixed(4), D = dx('ISO4762_M8x30_head');
  ok(D > 1 && ['ISO4762_M8x30_shank', 'ISO4762_M8x30_socket'].every(n => dx(n) === D), 'the bolt went whole: head, shank, socket tool all by ' + D);
  ok(['ISO4017_M8x30_head', 'ISO4032_M8', 'ISO4032_M8_drill', 'ISO7089_M8', 'ISO7089_M8_hole'].every(n => dx(n) === 0), 'the other bolt, the nut and the washer (not taken) stayed');
  const m1 = await meshes(); ok(m1.ISO4762_M8x30_head && Math.abs(m1.ISO4762_M8x30_head[0] - m0.ISO4762_M8x30_head[0]) < 0.01 && Math.abs(m1.ISO4762_M8x30_head[1] - m0.ISO4762_M8x30_head[1]) < 0.01, 'the head is still drawn, the same size: ' + JSON.stringify([m0.ISO4762_M8x30_head, m1.ISO4762_M8x30_head]));
  await run('UNDO;'); const back = await page.evaluate(() => Object.fromEntries(window.__snark.S.objects.map(o => [o.name, o.p.slice()]))); ok(JSON.stringify(back) === JSON.stringify(before), 'one UNDO brings the whole bolt back');
  // all taken with Shift (bolt, nut, washer) and moved: everything with them, the thread hole of the nut too
  const idx = nm => page.evaluate(n => window.__snark.S.objects.findIndex(o => o.name === n), nm);
  await page.evaluate(() => window.__snark.select(null)); await page.click(`#objectStrip .chip:nth-child(${(await idx('ISO4017_M8x30_head')) + 1})`);
  for (const nm of ['ISO4032_M8', 'ISO7089_M8']) await page.click(`#objectStrip .chip:nth-child(${(await idx(nm)) + 1})`, { modifiers: ['Shift'] });
  const T = await page.evaluate(() => window.__snark.taken()); ok(T.length === 3, 'Shift took the bolt, the nut and the washer: ' + T.join(', '));
  ok(await drag(1, 150), 'dragged along +Y');
  const a2 = await page.evaluate(() => Object.fromEntries(window.__snark.S.objects.map(o => [o.name, o.p.slice()]))), dy = n => +(a2[n][1] - before[n][1]).toFixed(4);
  const all = Object.keys(before).filter(n => !n.startsWith('ISO4762')); ok(dy(all[0]) > 1 && all.every(n => dy(n) === dy(all[0])), 'every object of the three parts moved the same, tools too: ' + all.map(n => n + ' ' + dy(n)).join(', '));
  const m2 = await meshes(); ok(['ISO4017_M8x30_head', 'ISO4032_M8', 'ISO7089_M8'].every(n => m2[n] && Math.abs(m2[n][0] - m0[n][0]) < 0.01), 'all still drawn whole');
  // a drill that cuts two plates stays when one plate moves
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(40, 40, 10);'); await run('OBJECT.ADD.CUBE(40, 40, 10);');
  const k = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key)); await run(`OBJECT.PLACE.${k[0]}(0, 0, 5);`); await run(`OBJECT.PLACE.${k[1]}(0, 0, 15);`);
  await run('OBJECT.ADD.CYLINDER(9, 30);'); const dr = await page.evaluate(() => window.SNARK.objects.list().map(o => o.key).pop());
  await run(`OBJECT.CONDITION.TOOL(${dr});`); await run(`OBJECT.PLACE.${dr}(0, 0, 10);`); await run(`OBJECT.CUT.${dr}(${k[0]});`); await run(`OBJECT.CUT.${dr}(${k[1]});`);
  const p0 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice()));
  await page.evaluate(() => window.__snark.select(window.__snark.S.objects[1].id)); await run('VIEW.FIT;', 800); ok(await drag(0, 100), 'the upper plate dragged along +X');
  const p1 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice()));
  ok(p1[1][0] > p0[1][0] + 1 && p1[0][0] === p0[0][0] && p1[2][0] === p0[2][0], 'the plate moved; the other plate and their common drill stayed: ' + JSON.stringify([p0.map(p => p[0]), p1.map(p => p[0])]));
  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
