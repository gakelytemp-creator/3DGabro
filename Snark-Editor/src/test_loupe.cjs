// node Snark-Editor/src/test_loupe.cjs [Snark_editor_86.html] — v86: the loupe button, calm: one level a press (from 1); while it works the
// screen keeps the picture it had (sampled again and again: never blank, never another picture); the bar fills smoothly; the result fades in.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const PAGE = path.resolve(__dirname, '..', process.argv[2] || 'Snark_editor_86.html');
const NM = process.env.SNARK_NODE_MODULES || null, SHOTS = process.env.SHOTS || null;
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 860 } })).newPage(), errs = [];
  page.on('pageerror', e => errs.push('PAGEERROR ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  if (NM) await page.route('https://cdn.jsdelivr.net/npm/**', route => { const p = new URL(route.request().url()).pathname.replace('/npm/', '').replace(/^((?:@[^/]+\/)?[^/@]+)@[^/]+/, '$1'), f = path.join(NM, p);
    if (!fs.existsSync(f)) { errs.push('MISSING ' + p); return route.abort(); } route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }); });
  await page.goto('file://' + PAGE); await page.evaluate(() => localStorage.clear()); await page.evaluate(() => localStorage.setItem('snark00.refMsPerMP', '0.5')); await page.reload();
  await page.waitForFunction(() => window.__snark && window.__snark.PIPE, null, { timeout: 60000 }); await page.waitForTimeout(1500);
  const shot = async name => { const b = await page.screenshot({ clip: { x: 300, y: 150, width: 700, height: 500 } }); if (SHOTS) fs.writeFileSync(path.join(SHOTS, name + '.png'), b); return b; };
  const diff = (a, b) => page.evaluate(async ([a, b]) => { const im = async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const A = await im(a), B = await im(b); let d = 0, n = 0, lit = 0; for (let i = 0; i < A.length; i += 16) { d += Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]); n++; if (B[i] + B[i + 1] + B[i + 2] > 120) lit++; } return { mean: d / n / 3, lit: lit / n }; }, [a.toString('base64'), b.toString('base64')]);
  const st = () => page.evaluate(() => ({ busy: window.SNARK.refine.busy, shown: window.SNARK.refine.shown, level: window.SNARK.refine.level, w: parseFloat(document.getElementById('renderBar').firstChild.style.width) || 0, bar: document.getElementById('renderBar').style.display }));
  // one press, watched: the screen against the picture before it, again and again until done
  const press = async (tag, want) => { const before = await shot(tag + '_before'); await page.click('#bLoupe'); const seen = [], ws = [];
    for (let i = 0; i < 400; i++) { const s = await st(); if (s.busy) { ws.push(s.w); const d = await diff(before, await shot(tag + '_during' + i)); seen.push(d); } else if (s.shown && s.level === want) break; await page.waitForTimeout(60); }
    const after = await shot(tag + '_after'); return { before, seen, ws, after, s: await st() }; };
  let r = await press('p1', 1);
  ok(r.s.shown && r.s.level === 1, 'the first press: level 1 (not a jump): ' + JSON.stringify(r.s));
  ok(r.seen.length > 0 && r.seen.every(d => d.mean < 4 && d.lit > 0.2), 'while it worked the screen kept its picture (' + r.seen.length + ' looks, the largest mean difference ' + Math.max(...r.seen.map(d => d.mean)).toFixed(2) + ')');
  ok(r.ws.every((w, i) => !i || w >= r.ws[i - 1]) && r.ws.length > 0, 'the bar only grew: ' + r.ws.join(' '));
  { const d = await diff(r.before, r.after); ok(d.mean < 12 && d.lit > 0.2, 'the finished picture is the same view (mean difference ' + d.mean.toFixed(2) + ')'); }
  r = await press('p2', 2);
  ok(r.s.shown && r.s.level === 2, 'the second press: level 2 (its mesh 1.5× finer): ' + JSON.stringify(r.s));
  ok(r.seen.length > 0 && r.seen.every(d => d.mean < 4 && d.lit > 0.2), 'while the finer mesh and the passes were made, the screen kept the level-1 picture (' + r.seen.length + ' looks, largest ' + Math.max(...r.seen.map(d => d.mean)).toFixed(2) + ')');
  ok(r.ws.every((w, i) => !i || w >= r.ws[i - 1]), 'the bar only grew: ' + r.ws.join(' '));
  await page.mouse.click(700, 120); await page.waitForTimeout(400); r = await st(); ok(!r.shown && !r.busy && r.bar === 'none', 'a touch: the live view');
  console.log(errs.length ? errs.join('\n') : 'no page errors'); ok(!errs.length, 'no page errors');
  await browser.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
