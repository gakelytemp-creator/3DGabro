#!/usr/bin/env python3
"""Snark_editor_82 = Snark_editor_81 + the quiet loupe (the view refines itself while you look) + a knock when bodies
meet (small high, big low, notes of a pentatonic scale) + Shift takes several bodies.  Run from Snark-Editor/src:
python3 build82.py.  Reads ../Snark_editor_81.html and idle_block.js; writes ../Snark_editor_82.html.
Every edit is an exact string replacement that must match once."""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '..', 'Snark_editor_81.html'), encoding='utf8').read()
blk = open(os.path.join(here, 'idle_block.js'), encoding='utf8').read()
def sub(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:80]!r}')
    s = s.replace(old, new)

sub('<title>Snark_editor_81</title>', '<title>Snark_editor_82</title>')
sub('<span class="brand">Snark_editor_81</span>', '<span class="brand">Snark_editor_82</span>')
sub("'SNARK terminal v81 | mode: '", "'SNARK terminal v82 | mode: '")
sub('/* SNARK terminal v81 (from v02).', '/* SNARK terminal v82 (from v02).')

# ── CSS: the fading picture, the bar in parts that fills smoothly, a second selected chip
sub('#renderBar{position:absolute;', '#refineFade{position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;z-index:3}'
    '#renderBar.seg::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(var(--seg) - 2px),#0b0f16 calc(var(--seg) - 2px) var(--seg));pointer-events:none}'
    '#renderBar.seg i{transition:width .3s linear}'
    '.chip.sel2{outline:1px dashed #ffd21f;outline-offset:-2px}'
    '#renderBar{position:absolute;')

# ── the quiet loupe and the knock: the block, after the loupe itself
sub('/* touching the view: back to the live one at once */', blk + '\n/* touching the view: back to the live one at once */')
sub("  if (!REF.shown && !REF.busy && DETAIL === 1) return; REF.token++; REF.busy = false; REF.shown = false; refOverlay.style.display = 'none'; refProgress(null); refBadge();",
    "  if (!REF.shown && !REF.busy && DETAIL === 1) return; REF.token++; REF.busy = false; REF.shown = false; refOverlay.style.display = 'none'; refProgress(null); refBadge();\n"
    "  idleStop(); IDLE.done = false;      // v82: the quiet loupe's state goes with it")
sub("  { REF.token++; REF.busy = false; REF.shown = false; refOverlay.style.display = 'none'; } if (L === 0) { refCancel(); return { info: 'the live view' }; }",
    "  { REF.token++; REF.busy = false; REF.shown = false; refOverlay.style.display = 'none'; idleStop(); } if (L === 0) { refCancel(); return { info: 'the live view' }; }")
# idleStop is a function declaration (hoisted), so refCancel may call it early; it guards what is not made yet
sub("var IDLE = { on:", "function idleStop() { if (typeof IDLE === 'undefined' || !IDLE) return; if (IDLE.restore) IDLE.restore(); IDLE.restore = null; try { refFade.style.display = 'none'; } catch (e) {} REF.idle = false; refBar.classList.remove('seg'); }\nvar IDLE = { on:")

# ── the knock: a dragged body that meets another (once a contact), a flying part that lands
sub("    if (gzBlocked(d.t, null, cand)) return; o.size = size;",
    "    if (gzBlocked(d.t, null, cand)) { gzKnock(d); return; } gzFree(d); o.size = size;")
sub("  if (gzBlocked(d.t, M, cand)) return;      // the body stays at the last free place",
    "  if (d.kind === 'move' && Math.abs(val - (d.val || 0)) > 2) {      // v82: a quick mouse jumps many mm at once — the way between is tried too, so a body cannot jump over another\n"
    "    const v0 = d.val || 0, n = Math.min(16, Math.ceil(Math.abs(val - v0) / 2));\n"
    "    for (let j = 1; j < n; j++) { const v = v0 + (val - v0) * j / n, Mj = new THREE.Matrix4().makeTranslation(ax.x * v, ax.y * v, ax.z * v), cj = d.t.obj ? { ...o, p: d.p0.map((w, kk) => w + (kk === d.k ? v : 0)) } : null;\n"
    "      if (d.extra && d.extra.length ? gzBlockedAll(d, Mj, cj) : gzBlocked(d.t, Mj, cj)) { gzKnock(d); if (j === 1) return;      // it stops at the last free step of the way\n"
    "        val = Math.round((v0 + (val - v0) * (j - 1) / n) * 100) / 100; M = new THREE.Matrix4().makeTranslation(ax.x * val, ax.y * val, ax.z * val); if (d.t.obj) cand = { ...o, p: d.p0.map((w, kk) => w + (kk === d.k ? val : 0)) }; d.swept = true; break; } }\n"
    "  }\n"
    "  if (d.swept) d.swept = false; else if (d.extra && d.extra.length ? gzBlockedAll(d, M, cand) : gzBlocked(d.t, M, cand)) { gzKnock(d); return; }      // the body stays at the last free place (v82: and it knocks, once a contact)\n  gzFree(d);")
sub("function gzBlocked(t, M, cand) {            // cand: the Snark body as it would be (p, q, size)",
    "/* v82: a knock when the drag meets a body — once per contact: it sounds again only after a quarter second free */\n"
    "const gzKnock = d => { if (!d.hit) { d.hit = true; knock(knockSize(d.t.bi)); } d.freeAt = 0; };\n"
    "const gzFree = d => { if (d.hit) { if (!d.freeAt) d.freeAt = performance.now(); else if (performance.now() - d.freeAt > 250) d.hit = false; } };\n"
    "/* v82: several bodies taken (Shift): they move and turn together; none of them may enter another body, and they do not block each other */\n"
    "const gzCandOf = (o, M) => { const c = { ...o, p: o.p.slice(), q: (o.q || Rot.quatFromEuler(o.rot || [0, 0, 0])).slice(), rot: (o.rot || [0, 0, 0]).slice() }; gzMovePart({ kind: 'obj', o: c }, M, 1); return c; };\n"
    "function gzBlockedAll(d, M, cand) { GZ.skip = new Set([d.t.bi, ...d.extra.map(x => x.bi)]);\n"
    "  try { if (gzBlocked(d.t, M, cand)) return true; for (const x of d.extra) if (gzBlocked(x, M, gzCandOf(x.o, M))) return true; return false; } finally { GZ.skip = null; } }\n"
    "function gzBlocked(t, M, cand) {            // cand: the Snark body as it would be (p, q, size)")
sub("    if (bi === t.bi) continue; const body = PIPE.rec.bodies[bi], other = ownerOf(body);",
    "    if (bi === t.bi || (GZ.skip && GZ.skip.has(bi))) continue; const body = PIPE.rec.bodies[bi], other = ownerOf(body);")
sub("    const fbNow = (S.foreign.bodies || []).find(b => b.patches.some(pt => pt.name === f.patch)), bi = fbNow ? PIPE.rec.bodies.findIndex(b => ownerOf(b) === fbNow) : -1;",
    "    const fbNow = (S.foreign.bodies || []).find(b => b.patches.some(pt => pt.name === f.patch)), bi = fbNow ? PIPE.rec.bodies.findIndex(b => ownerOf(b) === fbNow) : -1;\n"
    "    if (!f.knocked && f.dz && t >= ms && bi >= 0) { f.knocked = true; try { knock(knockSize(bi)); } catch (e) {} }      // v82: it lands: a knock")

# ── Shift: several bodies
sub("let SEL = null;", "let SEL = null, SELX = new Set();      // v82: SELX = the other bodies taken with Shift (SEL stays the one the handle sits on)")
sub("const isSelected = B => (B.body.obj >= 0 && S.objects[B.body.obj] && S.objects[B.body.obj].id === SEL)",
    "const isSelected = B => (B.body.obj >= 0 && S.objects[B.body.obj] && (S.objects[B.body.obj].id === SEL || SELX.has(S.objects[B.body.obj].id)))")
sub("function select(id, fsel = null) { if (fsel !== null) FSEL = fsel;",
    "/* v82: Shift + a click: the body is added to what is taken (or taken away from it); the last one added holds the handle */\n"
    "function selAdd(id) {\n"
    "  if (id == null) return;\n"
    "  if (id === SEL) { const rest = [...SELX], nx = rest.length ? rest[rest.length - 1] : null; if (nx !== null) SELX.delete(nx); select(nx, null, true); }\n"
    "  else if (SELX.has(id)) { SELX.delete(id); renderChips(); updateInspector(); evaluateAndDraw(); }\n"
    "  else { if (SEL !== null) SELX.add(SEL); select(id, null, true); }\n"
    "  const T = [SEL, ...SELX].filter(x => x !== null).map(x => S.objects.find(o => o.id === x)).filter(Boolean);\n"
    "  window.SNARK.note?.('✋ taken: ' + T.length + (T.length ? ' — ' + T.map(o => o.name || KIND_NAME(o.kind) + ' ' + o.id).join(', ') : '') + (T.length > 1 ? ' · the handle moves and turns them together; Delete takes them all away' : ''), 'dim');\n"
    "}\n"
    "function select(id, fsel = null, keepX = false) { if (!keepX) SELX.clear(); SELX.delete(id); if (fsel !== null) FSEL = fsel;")
sub("    const c = document.createElement('div'); c.className = 'chip' + (o.id === SEL ? ' sel' : '');",
    "    const c = document.createElement('div'); c.className = 'chip' + (o.id === SEL ? ' sel' : SELX.has(o.id) ? ' sel sel2' : '');")
sub("    c.onclick = () => select(o.id === SEL ? null : o.id);", "    c.onclick = e => e.shiftKey ? selAdd(o.id) : select(o.id === SEL ? null : o.id);")
sub("    else select(oi >= 0 ? S.objects[oi].id : null, oi >= 0 && rg && rg.role.kind === 'feature' ? featureIndexOf(oi, rg.role) : null);\n  } else select(null);",
    "    else if (e.shiftKey && oi >= 0) selAdd(S.objects[oi].id);      // v82: Shift adds to what is taken\n"
    "    else select(oi >= 0 ? S.objects[oi].id : null, oi >= 0 && rg && rg.role.kind === 'feature' ? featureIndexOf(oi, rg.role) : null);\n  } else if (!e.shiftKey) select(null);")
sub("  GZ.drag = d; controls.enabled = false; lineGroup.visible = false; canvas.setPointerCapture(e.pointerId);",
    "  d.extra = t.obj && (hit.kind === 'move' || hit.kind === 'rotate') ? [...SELX].map(id => S.objects.find(o => o.id === id)).filter(o => o && o !== t.o).map(o => ({ o, obj: true, bi: PIPE.rec.bodies.findIndex(b => b.obj >= 0 && S.objects[b.obj] === o) })).filter(x => x.bi >= 0) : [];      // v82\n"
    "  GZ.drag = d; controls.enabled = false; lineGroup.visible = false; canvas.setPointerCapture(e.pointerId);")
sub("  for (const m of gzMeshes(d.t.bi)) { m.matrixAutoUpdate = false; m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }\n}",
    "  for (const m of gzMeshes(d.t.bi)) { m.matrixAutoUpdate = false; m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }\n"
    "  for (const x of d.extra || []) for (const m of gzMeshes(x.bi)) { m.matrixAutoUpdate = false; m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }      // v82: the others go along\n}")
sub("  if (!d.moved) { for (const m of gzMeshes(d.t.bi)) { m.matrix.identity(); m.matrixWorldNeedsUpdate = true; } return; }",
    "  if (!d.moved) { for (const bi of [d.t.bi, ...(d.extra || []).map(x => x.bi)]) for (const m of gzMeshes(bi)) { m.matrix.identity(); m.matrixWorldNeedsUpdate = true; } return; }")
sub("  else gzApplyStored(o, d.M, d.kind === 'size' ? d.val : 1);\n  commit(); rebuild(); gzCrossings(true);",
    "  else gzApplyStored(o, d.M, d.kind === 'size' ? d.val : 1);\n"
    "  for (const x of d.extra || []) gzMovePart({ kind: 'obj', o: x.o }, d.M, 1);      // v82: the others taken with Shift: the same move or turn\n"
    "  commit(); rebuild(); gzCrossings(true);")
sub("  if (!selObj()) return; S.objects = S.objects.filter(o => o.id !== SEL); SEL = null; commit(); rebuild(); };",
    "  if (!selObj()) return; S.objects = S.objects.filter(o => o.id !== SEL && !SELX.has(o.id)); SEL = null; SELX.clear(); commit(); rebuild(); };")

# ── the terminal: names, arguments, the switch
sub("'RENDER SAVE','RENDER LIVE','RENDER','OBJECT MATERIAL'", "'RENDER IDLE WAIT','RENDER IDLE','RENDER SAVE','RENDER LIVE','RENDER','SOUND','OBJECT MATERIAL'")
sub("||n==='RENDER LIVE'", "||n==='RENDER LIVE'||n==='RENDER IDLE'||n==='RENDER IDLE WAIT'||n==='SOUND'")
sub("case 'RENDER': case 'RENDER SAVE': case 'RENDER LIVE': case 'OBJECT MATERIAL':", "case 'RENDER': case 'RENDER SAVE': case 'RENDER LIVE': case 'RENDER IDLE': case 'RENDER IDLE WAIT': case 'SOUND': case 'OBJECT MATERIAL':")

open(os.path.join(here, '..', 'Snark_editor_82.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_82.html written,', len(s), 'chars')
