// node Snark-Editor/src/test_select.cjs [Snark_editor_83.html] — v83: Shift takes stored bodies (parts as meshes) together with Snark objects; the handle moves them all; Delete takes them all.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_83.html');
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
  const run = async (cmd, ms = 700) => { const r = await page.evaluate(c => window.SNARK.exec(c), cmd); await page.waitForTimeout(ms); return r; };
  await run('RENDER.IDLE(OFF);');
  await run('CLEAR.SCENE;'); await run('OBJECT.ADD.CUBE(20, 20, 10);'); await run('PART.BOLT(ISO4017, M8, 40, MESH);', 2500); await run('PART.NUT(M8, MESH);', 2500); await run('VIEW.FIT;', 800);
  // where each drawn body is on the screen: the middle of its box
  const spots = await page.evaluate(() => { const T = window.__snark.THREE, cam = window.__snark.camera, r = window.__snark.canvas.getBoundingClientRect(), sc = window.__snark.scene, box = {};
    sc.traverse(o => { if (o.isMesh && o.userData && o.userData.body !== undefined && !o.userData.seam) { const b = new T.Box3().setFromObject(o); (box[o.userData.body] = box[o.userData.body] || new T.Box3()).union(b); } });
    const ray = new T.Raycaster(), out = [];
    for (const [bi, b] of Object.entries(box)) { const c = b.getCenter(new T.Vector3()), v = c.clone().project(cam), x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
      // take a point of the screen that really hits this body first (the middle of a bolt may be covered)
      let best = null; for (let dx = -40; dx <= 40 && !best; dx += 4) for (let dy = -40; dy <= 40 && !best; dy += 4) { const n = new T.Vector2(((x + dx) - r.left) / r.width * 2 - 1, -(((y + dy) - r.top) / r.height) * 2 + 1); ray.setFromCamera(n, cam);
        const h = ray.intersectObjects(sc.children, true).find(h => h.object.isMesh && h.object.userData && h.object.userData.body !== undefined); if (h && String(h.object.userData.body) === bi) best = [x + dx, y + dy]; }
      out.push({ bi: +bi, kind: window.__snark.PIPE.rec.bodies[bi].kind, obj: window.__snark.PIPE.rec.bodies[bi].obj, at: best }); }
    return out; });
  console.log(JSON.stringify(spots));
  const stored = spots.filter(s => s.obj < 0 && s.at), cube = spots.find(s => s.obj >= 0 && s.at);
  ok(stored.length >= 2 && cube, 'a cube and the stored parts are on the screen: ' + stored.length + ' stored');
  await page.mouse.click(...cube.at); await page.waitForTimeout(400);
  for (const s of stored) { await page.keyboard.down('Shift'); await page.mouse.click(...s.at); await page.keyboard.up('Shift'); await page.waitForTimeout(400); }
  let T = await page.evaluate(() => window.__snark.taken()); ok(T.length === 1 + stored.length && T.filter(t => t.startsWith('stored')).length === stored.length, 'Shift took the cube and every part: ' + T.join(', '));
  await page.keyboard.down('Shift'); await page.mouse.click(...stored[0].at); await page.keyboard.up('Shift'); await page.waitForTimeout(400);
  T = await page.evaluate(() => window.__snark.taken()); ok(T.length === stored.length, 'Shift again on the one with the handle: it is let go, the others stay: ' + T.join(', '));
  await page.keyboard.down('Shift'); await page.mouse.click(...stored[0].at); await page.keyboard.up('Shift'); await page.waitForTimeout(400);
  T = await page.evaluate(() => window.__snark.taken()); ok(T.length === 1 + stored.length, 'and taken again: ' + T.length);
  // the handle along +Z: all of them go up by the same amount
  const pos0 = await page.evaluate(() => ({ cube: window.__snark.S.objects.map(o => o.p[2]), stored: window.__snark.S.foreign.bodies.map(b => Math.min(...b.pos.filter((_, i) => i % 3 === 2))) }));
  const g = await page.evaluate(() => { const sc = window.__snark.scene, cam = window.__snark.camera, r = window.__snark.canvas.getBoundingClientRect(); let tip = null, ctr = null;
    sc.traverse(o => { if (o.userData && o.userData.gz && o.userData.gz.kind === 'move' && o.userData.gz.axis === 2 && o.geometry.type === 'ConeGeometry') tip = o; if (o.userData && o.userData.gz && o.userData.gz.kind === 'role') ctr = o; });
    const P = o => { const v = o.getWorldPosition(new window.__snark.THREE.Vector3()).project(cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }; return tip && ctr ? { tip: P(tip), c: P(ctr) } : null; });
  ok(!!g, 'the handle is there');
  if (g) { const dx = g.tip[0] - g.c[0], dy = g.tip[1] - g.c[1], L = Math.hypot(dx, dy); await page.mouse.move(...g.tip); await page.mouse.down();
    for (let i = 1; i <= 30; i++) { await page.mouse.move(g.tip[0] + dx / L * 2 * i, g.tip[1] + dy / L * 2 * i); await page.waitForTimeout(20); } await page.mouse.up(); await page.waitForTimeout(1500); }
  const pos1 = await page.evaluate(() => ({ cube: window.__snark.S.objects.map(o => o.p[2]), stored: window.__snark.S.foreign.bodies.map(b => Math.min(...b.pos.filter((_, i) => i % 3 === 2))) }));
  const d = [...pos1.cube.map((z, i) => z - pos0.cube[i]), ...pos1.stored.map((z, i) => z - pos0.stored[i])].map(v => +v.toFixed(3));
  ok(d[0] > 1 && d.every(v => Math.abs(v - d[0]) < 1e-3), 'all went up together: ' + d.join(', '));
  await page.click('#tDel'); await page.waitForTimeout(800);
  const left = await page.evaluate(() => ({ o: window.__snark.S.objects.length, f: window.__snark.S.foreign.bodies.length, parts: window.SNARK.commands['PART LIST'] ? window.SNARK.commands['PART LIST']().info : '' }));
  ok(left.o === 0 && left.f === 0, 'Delete: all of them went: ' + JSON.stringify(left));
  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
