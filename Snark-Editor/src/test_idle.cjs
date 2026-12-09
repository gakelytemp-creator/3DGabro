// node Snark-Editor/src/test_idle.cjs [Snark_editor_82.html] — v82: the quiet loupe, the knock, Shift takes several bodies.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_82.html');
const NM = process.env.SNARK_NODE_MODULES || null, SHOTS = process.env.SHOTS || null;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  if (NM) await page.route('https://cdn.jsdelivr.net/npm/**', route => { const p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1'), f = path.join(NM, p);
    if (!fs.existsSync(f)) { errs.push('MISSING ' + p); return route.abort(); } route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto('file://' + PAGE); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(500);
  const run = async cmd => { const r = await page.evaluate(c => window.SNARK.exec(c), cmd); await page.waitForTimeout(400); return r; };
  const st = () => page.evaluate(() => ({ ...window.SNARK.refine, overlay: undefined, idle: { on: window.SNARK.idle.on, top: window.SNARK.idle.top, level: window.SNARK.idle.level, done: window.SNARK.idle.done, busy: window.SNARK.idle.busy },
    ov: document.getElementById('refineView').style.display, fade: document.getElementById('refineFade').style.display, bar: document.getElementById('renderBar').style.display, seg: document.getElementById('renderBar').classList.contains('seg'),
    w: document.getElementById('renderBar').firstChild.style.width }));
  // the view's pixels, as on the screen (the overlay included): a grey picture of the middle, to compare
  const shot = async name => { const b = await page.screenshot({ clip: { x: 300, y: 150, width: 700, height: 500 } }); if (SHOTS) fs.writeFileSync(path.join(SHOTS, name + '.png'), b); return b; };
  const diff = (a, b) => page.evaluate(async ([a, b]) => { const im = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const A = await im(a), B = await im(b); let d = 0, n = 0, lit = 0; for (let i = 0; i < A.length; i += 16) { d += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n++; if (B[i] + B[i + 1] + B[i + 2] > 120) lit++; } return { mean: d / n / 3, lit: lit / n }; }, [a.toString('base64'), b.toString('base64')]);

  /* 1. the quiet loupe */
  let r = await run('RENDER.IDLE(OFF);'); ok(/off/.test(await page.evaluate(() => window.SNARK.commands['RENDER IDLE']('').info)), 'RENDER.IDLE(OFF)');
  await page.waitForTimeout(2500); let s = await st(); ok(!s.busy && !s.shown, 'off: nothing happens after 2.5 s of stillness');
  const A = await shot('a_live');
  await run('RENDER.IDLE(2);'); s = await st(); ok(s.idle.on && s.idle.top === 2, 'RENDER.IDLE(2): on, up to level 2');
  await page.waitForFunction(() => window.SNARK.idle.busy, null, { timeout: 8000 }).catch(() => {});
  s = await st(); ok(s.idle.busy && s.seg && s.bar === 'block', 'after a second of stillness it works by itself; the bar is cut into parts: ' + JSON.stringify(s));
  const widths = []; for (let i = 0; i < 40 && !(await page.evaluate(() => window.SNARK.idle.done)); i++) { const x = await st(); widths.push(parseFloat(x.w) || 0);
    if (i === 1) { const B = await shot('b_working'), d = await diff(A, B); ok(d.mean < 12 && d.lit > 0.2, 'while it works, the picture stays on the screen (mean difference ' + d.mean.toFixed(1) + ', lit ' + (d.lit * 100).toFixed(0) + '%)'); }
    await page.waitForTimeout(150); }
  ok(widths.length > 1 && widths.every((w, i) => !i || w >= widths[i - 1]), 'the bar only grows: ' + widths.join(' '));
  await page.waitForFunction(() => window.SNARK.idle.done, null, { timeout: 60000 }).catch(() => {});
  s = await st(); ok(s.idle.done && s.shown && s.level === 2 && s.ov === 'block' && s.fade === 'none', 'done: level 2 on the screen: ' + JSON.stringify(s));
  { const C = await shot('c_refined'), d = await diff(A, C); ok(d.mean < 12 && d.lit > 0.2, 'the refined picture is the same view (mean difference ' + d.mean.toFixed(1) + ')'); }
  await page.waitForTimeout(1600); s = await st(); ok(s.shown && !s.busy, 'stillness again: it is not drawn again (done once per view)');
  await page.mouse.move(700, 400); await page.waitForTimeout(300); s = await st(); ok(s.shown, 'the mouse only passing over: the refined picture stays');
  // a press: the live view at once
  const t = await page.evaluate(() => new Promise(res => { const c = document.querySelector('canvas'), t0 = performance.now(); c.parentElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 50, clientY: 820, button: 0 }));
    const x = { shown: window.SNARK.refine.shown, ov: document.getElementById('refineView').style.display, ms: performance.now() - t0 }; c.parentElement.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 50, clientY: 820, button: 0 })); res(x); }));
  ok(!t.shown && t.ov === 'none' && t.ms < 20, 'a press: the live view at once (' + t.ms.toFixed(1) + ' ms)');
  { await page.waitForTimeout(100); const D = await shot('d_live_again'), d = await diff(A, D); ok(d.lit > 0.2, 'after the press the live view is drawn (lit ' + (d.lit * 100).toFixed(0) + '%)'); }
  // it starts again after a second; a key stops it in the middle
  await page.waitForFunction(() => window.SNARK.idle.busy, null, { timeout: 8000 }).catch(() => {}); s = await st(); ok(s.idle.busy, 'still again: it starts again');
  await page.keyboard.press('Shift'); s = await st(); ok(!s.busy && !s.shown && s.bar === 'none', 'a key in the middle: stopped, the live view');
  await run('RENDER.IDLE.WAIT(3);'); r = await page.evaluate(() => window.SNARK.commands['RENDER IDLE']('').info); ok(/after 3 s/.test(r), 'RENDER.IDLE.WAIT(3): ' + r);
  await page.keyboard.press('Shift'); await page.waitForTimeout(1800); s = await st(); ok(!s.busy && !s.shown, 'with WAIT 3, nothing yet 1.8 s after a key: ' + JSON.stringify(s));
  r = await page.evaluate(() => { try { window.SNARK.commands['RENDER IDLE']('11'); return 'accepted'; } catch (e) { return e.message; } }); ok(/1 … 10/.test(r), 'RENDER.IDLE(11) refused: ' + r);
  await run('RENDER.IDLE(OFF);');

  /* 2. the knock: small high, big low */
  const k = await page.evaluate(() => { window.SNARK.knock(5); const a = window.SNARK.lastKnock.f; window.SNARK.lastKnock = null; return new Promise(r => setTimeout(() => { window.SNARK.knock(200); r([a, window.SNARK.lastKnock.f]); }, 100)); });
  ok(k[0] > k[1] * 4, 'the knock: a 5 mm body ' + k[0] + ' Hz, a 200 mm body ' + k[1] + ' Hz');
  ok([k[0], k[1]].every(f => { const s = Math.round(12 * Math.log2(f / 220)); return [0, 3, 5, 7, 10].includes(((s % 12) + 12) % 12); }), 'both on the notes of A minor pentatonic');
  r = await run('SOUND(OFF);'); ok(await page.evaluate(() => { window.SNARK.lastKnock = null; window.SNARK.knock(20); return window.SNARK.lastKnock === null; }), 'SOUND(OFF): silent');
  await run('SOUND(ON);');

  /* 3. Shift: several bodies, moved together by the handle; a drag that meets a body knocks */
  await run('CLEAR.SCENE;'); for (let i = 0; i < 3; i++) await run('OBJECT.ADD.CUBE(10, 10, 10);'); await page.waitForTimeout(800);
  const P0 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice()));
  await page.click('#objectStrip .chip:nth-child(1)'); await page.click('#objectStrip .chip:nth-child(2)', { modifiers: ['Shift'] }); await page.click('#objectStrip .chip:nth-child(3)', { modifiers: ['Shift'] });
  let chips = await page.evaluate(() => [...document.querySelectorAll('#objectStrip .chip')].map(c => c.className)); ok(chips.every(c => /\bsel\b/.test(c)), 'three chips taken: ' + chips.join(' | '));
  await page.click('#objectStrip .chip:nth-child(2)', { modifiers: ['Shift'] }); chips = await page.evaluate(() => [...document.querySelectorAll('#objectStrip .chip')].map(c => c.className));
  ok(/sel/.test(chips[0]) && !/sel/.test(chips[1]) && /sel/.test(chips[2]), 'Shift again on the second: it is let go: ' + chips.join(' | '));
  await page.click('#objectStrip .chip:nth-child(2)', { modifiers: ['Shift'] });
  await run('VIEW.FIT;'); await page.waitForTimeout(600);
  const drag = async (axis, px) => { const g = await page.evaluate(ax => { const sc = window.__snark.scene, cam = window.__snark.camera, cv = window.__snark.canvas, r = cv.getBoundingClientRect(); let tip = null, ctr = null;
      sc.traverse(o => { if (o.userData && o.userData.gz && o.userData.gz.kind === 'move' && o.userData.gz.axis === ax && o.geometry.type === 'ConeGeometry') tip = o; if (o.userData && o.userData.gz && o.userData.gz.kind === 'role') ctr = o; });
      const P = o => { const v = o.getWorldPosition(new window.__snark.THREE.Vector3()).project(cam); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
      return tip && ctr ? { tip: P(tip), c: P(ctr) } : null; }, axis);
    if (!g) return false; const dx = g.tip[0] - g.c[0], dy = g.tip[1] - g.c[1], L = Math.hypot(dx, dy);
    await page.mouse.move(g.tip[0], g.tip[1]); await page.mouse.down(); for (let i = 1; i <= 10; i++) { await page.mouse.move(g.tip[0] + dx / L * px * i / 10, g.tip[1] + dy / L * px * i / 10); await page.waitForTimeout(30); } await page.mouse.up(); await page.waitForTimeout(1200); return true; };
  ok(await drag(1, 80), 'the handle dragged along +Y');
  const P1 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice())), dY = P1.map((p, i) => +(p[1] - P0[i][1]).toFixed(3));
  ok(dY[0] > 1 && dY.every(v => Math.abs(v - dY[0]) < 1e-6) && P1.every((p, i) => p[0] === P0[i][0] && p[2] === P0[i][2]), 'all three moved together along Y: ' + dY.join(', '));
  r = await run('UNDO;'); const P2 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice())); ok(JSON.stringify(P2) === JSON.stringify(P0), 'one UNDO takes the whole move back');
  // a single body dragged into its neighbour: it stops and knocks
  await page.evaluate(() => window.__snark.select(null)); await page.click('#objectStrip .chip:nth-child(1)'); await page.waitForTimeout(400);
  await page.evaluate(() => { window.SNARK.lastKnock = null; });
  const px0 = P0[0][0], px1 = P0[1][0]; await drag(0, 400);
  const P3 = await page.evaluate(() => window.__snark.S.objects.map(o => o.p.slice())), kn = await page.evaluate(() => window.SNARK.lastKnock);
  ok(P3[0][0] > px0 && P3[0][0] <= px1 - 10 + 1e-6, 'the first cube stopped at its neighbour: x ' + px0 + ' → ' + P3[0][0] + ' (neighbour at ' + px1 + ')');
  ok(kn && kn.size > 10 && kn.size < 25, 'it knocked: ' + JSON.stringify(kn));
  await page.evaluate(() => window.__snark.select(null)); await page.click('#objectStrip .chip:nth-child(1)'); await page.click('#objectStrip .chip:nth-child(2)', { modifiers: ['Shift'] }); console.log('before delete', JSON.stringify(await page.evaluate(() => ({ SEL: window.__snark.SEL, n: window.__snark.S.objects.length, chips: [...document.querySelectorAll('#objectStrip .chip')].map(c => c.className) })))); await page.click('#tDel');
  ok(await page.evaluate(() => window.__snark.S.objects.length) === 1, 'Delete with two taken: both go');

  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
