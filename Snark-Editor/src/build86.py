#!/usr/bin/env python3
"""Snark_editor_86 = Snark_editor_85 + the loupe, calm:
  1. every press goes one level up: the first press is level 1 (it used to jump to the level the computer's speed allowed, often 4);
  2. while it works, the picture on the screen does not change: the view is frozen as it is (what you saw stays), the finer mesh and
     the passes are made behind it, no half-done pictures are shown; the finished picture fades in (as the quiet loupe does);
  3. the bar fills smoothly with the work for the loupe button too (the finer mesh is its first part).
Run from Snark-Editor/src:  python3 build86.py   (reads ../Snark_editor_85.html)"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '..', 'Snark_editor_85.html'), encoding='utf8').read()
def sub(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:80]!r}')
    s = s.replace(old, new)

sub('<title>Snark_editor_85</title>', '<title>Snark_editor_86</title>')
sub('<span class="brand">Snark_editor_85</span>', '<span class="brand">Snark_editor_86</span>')
sub("'SNARK terminal v85 | mode: '", "'SNARK terminal v86 | mode: '")
sub('/* SNARK terminal v85 (from v02).', '/* SNARK terminal v86 (from v02).')

# 1. one level a press
sub("const L = Math.max(0, Math.min(10, level == null ? (REF.shown || REF.busy ? Math.min(10, REF.level + 1) : refFirstLevel()) : level));",
    "const L = Math.max(0, Math.min(10, level == null ? (REF.shown || REF.busy ? Math.min(10, REF.level + 1) : 1) : level));      // v86: one level a press, from 1")
# 2. freeze what is on the screen: the overlay that is there stays; else the live frame is copied into it
sub("  { REF.token++; REF.busy = false; REF.shown = false; refOverlay.style.display = 'none'; idleStop(); } if (L === 0) { refCancel(); return { info: 'the live view' }; }",
    "  if (L === 0) { refCancel(); return { info: 'the live view' }; }\n"
    "  { const had = REF.shown && refOverlay.style.display === 'block'; REF.token++; REF.busy = false; idleStop(); refFreeze(had); }      // v86: the picture on the screen stays while the loupe works")
sub("async function refineGo(level) {",
    "/* v86: what is on the screen is kept as a still picture while the loupe works behind it (no blinking, no half-done pictures) */\n"
    "/* the pictures of the loupe are made opaque on the view's own background: one laid over another (a fade) then shows only the top one —\n"
    "   half-transparent floors and lines no longer add up darker while a picture fades in, and nothing brightens when the lower one goes */\n"
    "const refBg = () => getComputedStyle(document.getElementById('viewWrap') || canvas.parentElement).backgroundColor || '#e9ecf1';\n"
    "function refPut(cv, W, H, px) {      // px: the rows from the bottom up, as WebGL reads them\n"
    "  const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = t.getContext('2d'), im = tx.createImageData(W, H);\n"
    "  for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); tx.putImageData(im, 0, 0);\n"
    "  cv.width = W; cv.height = H; const cx = cv.getContext('2d'); cx.fillStyle = refBg(); cx.fillRect(0, 0, W, H); cx.drawImage(t, 0, 0);\n"
    "}\n"
    "function refFreeze(had) {\n"
    "  refFade.style.display = 'none';\n"
    "  if (!had) { const db = renderer.getDrawingBufferSize(new THREE.Vector2()); renderer.setRenderTarget(null); refDraw();      // the live frame, drawn now and copied at once\n"
    "    refOverlay.width = db.x; refOverlay.height = db.y; const cx = refOverlay.getContext('2d'); cx.fillStyle = refBg(); cx.fillRect(0, 0, db.x, db.y); cx.drawImage(renderer.domElement, 0, 0); }\n"
    "  else { const cx = refOverlay.getContext('2d'); cx.globalCompositeOperation = 'destination-over'; cx.fillStyle = refBg(); cx.fillRect(0, 0, refOverlay.width, refOverlay.height); cx.globalCompositeOperation = 'source-over'; }\n"
    "  refOverlay.style.display = 'block'; REF.shown = true; renderer.setRenderTarget(null); renderer.clear();      // the live frame under it: cleared (half-transparent floors are not counted twice)\n"
    "  refBar.classList.add('seg'); refBar.style.setProperty('--seg', '100%'); refProgress(0.01);\n"
    "}\n"
    "async function refineGo(level) {")
# 3. the bar: the finer mesh is its first part; no half-done pictures
sub("    refProgress(0.02); window.SNARK.note?.('🔍 the mesh ' + D + '× finer first …', 'dim'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));",
    "    refProgress(0.04); window.SNARK.note?.('🔍 the mesh ' + D + '× finer first …', 'dim'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));")
sub("    const tm = performance.now(); refDetail(D); meshMs = performance.now() - tm;",
    "    const tm = performance.now(); REF.selfDraw = true; try { refDetail(D); } finally { REF.selfDraw = false; } meshMs = performance.now() - tm; refProgress(0.2);")
sub("      refProgress((i + 1) / n);\n      const now = performance.now();\n      if (now - tShow > 500 && i + 1 < n) { show(); tShow = performance.now(); }",
    "      refProgress((meshMs ? 0.2 : 0) + (meshMs ? 0.8 : 1) * (i + 1) / n);      // v86: smoothly, and no half-done picture on the screen")
# the finished picture: into the fading canvas, then faded in over the frozen one
sub("    refOverlay.width = W; refOverlay.height = H; const cx = refOverlay.getContext('2d'), im = cx.createImageData(W, H);\n"
    "    for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);\n"
    "    cx.putImageData(im, 0, 0); refOverlay.style.display = 'block'; REF.shown = true;\n"
    "    renderer.setRenderTarget(null); renderer.setClearAlpha(keep.clear); renderer.clear(); };     // the live frame under it is cleared: half-transparent floors are not counted twice",
    "    refPut(refFade, W, H, px); renderer.setRenderTarget(null); renderer.setClearAlpha(keep.clear); };      // v86: it fades in below, opaque")
sub("  if (cancelled) return { info: 'the view was touched: back to the live view' };\n  const ms = performance.now() - t0,",
    "  if (cancelled) return { info: 'the view was touched: back to the live view' };\n"
    "  refFade.style.transition = 'none'; refFade.style.opacity = '0'; refFade.style.display = 'block'; void refFade.offsetWidth;      // v86: the finished picture fades in\n"
    "  refFade.style.transition = 'opacity .45s ease'; refFade.style.opacity = '1'; await new Promise(r => setTimeout(r, 470));\n"
    "  if (token !== REF.token) return { info: 'the view was touched: back to the live view' };\n"
    "  refOverlay.width = W; refOverlay.height = H; refOverlay.getContext('2d').drawImage(refFade, 0, 0); refOverlay.style.display = 'block'; refFade.style.display = 'none'; REF.shown = true;\n"
    "  const ms = performance.now() - t0,")
sub("const ms = performance.now() - t0, mpix", "const ms = performance.now() - t0 - 470, mpix")
sub('<button id="bLoupe" title="The loupe: one press — this view drawn finer (L), every press finer;',
    '<button id="bLoupe" title="The loupe: one press — this view drawn one level finer (L), every press one level more;')

# the quiet loupe's pictures: opaque too
sub("        refFade.width = W; refFade.height = H; const cx = refFade.getContext('2d'), im = cx.createImageData(W, H);\n"
    "        for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);\n"
    "        cx.putImageData(im, 0, 0);",
    "        refPut(refFade, W, H, px);      // v86: opaque on the view's background")
open(os.path.join(here, '..', 'Snark_editor_86.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_86.html written,', len(s), 'chars')
