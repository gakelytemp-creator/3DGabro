#!/usr/bin/env python3
"""Snark_editor_85 = Snark_editor_84 +
  1. the quiet loupe is off unless pinned: one press of the loupe = this view finer (every press finer, as before);
     a double press pins it (the button turns red: the view refines itself whenever you stop); a double press again unpins it;
  2. what is moved carries what belongs to it: the objects joined to it, and the tools that cut it or keep only part of it
     (when they work on nothing else) — a bolt moved by its head keeps its shank, its chamfer and its thread; a nut its tap drill.
Run from Snark-Editor/src:  python3 build85.py   (reads ../Snark_editor_84.html)"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '..', 'Snark_editor_84.html'), encoding='utf8').read()
def sub(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:80]!r}')
    s = s.replace(old, new)

sub('<title>Snark_editor_84</title>', '<title>Snark_editor_85</title>')
sub('<span class="brand">Snark_editor_84</span>', '<span class="brand">Snark_editor_85</span>')
sub("'SNARK terminal v84 | mode: '", "'SNARK terminal v85 | mode: '")
sub('/* SNARK terminal v84 (from v02).', '/* SNARK terminal v85 (from v02).')

# ── 1. the loupe: one press = finer; a double press pins the quiet loupe (red), again unpins it
sub("#tools #bLoupe.on{color:#1f6fd9;border-color:#1f6fd9}",
    "#tools #bLoupe.on{color:#1f6fd9;border-color:#1f6fd9}#tools #bLoupe.pin{color:#d93a2b;border-color:#d93a2b;background:rgba(217,58,43,.13)}#tools #bLoupe.pin b{border-color:#d93a2b;color:#d93a2b}")
sub('<button id="bLoupe" title="The loupe: this view drawn finer (L) — every press finer; touch the view to go back · RENDER, RENDER.SAVE"></button>',
    '<button id="bLoupe" title="The loupe: one press — this view drawn finer (L), every press finer; touch the view to go back. A double press pins it (red): the view refines itself whenever you stop; a double press again unpins it · RENDER, RENDER.IDLE, RENDER.SAVE"></button>')
sub("function refBadge() { if (loupeBtn) { loupeBtn.classList.toggle('on', REF.shown || REF.busy);",
    "function refBadge() { if (loupeBtn) { loupeBtn.classList.toggle('pin', typeof IDLE !== 'undefined' && !!IDLE && IDLE.on); loupeBtn.classList.toggle('on', REF.shown || REF.busy);")
sub("loupeBtn.onclick = () => window.SNARK.exec ? window.SNARK.exec('RENDER;') : refineGo(); }",
    "loupeBtn.onclick = () => {      // v85: one press waits a moment for a second one: two presses = pin / unpin\n"
    "  if (loupeBtn._t) { clearTimeout(loupeBtn._t); loupeBtn._t = 0; const c = 'RENDER.IDLE(' + (IDLE.on ? 'OFF' : 'ON') + ');'; window.SNARK.exec ? window.SNARK.exec(c) : window.SNARK.commands['RENDER IDLE'](IDLE.on ? 'OFF' : 'ON'); return; }\n"
    "  loupeBtn._t = setTimeout(() => { loupeBtn._t = 0; window.SNARK.exec ? window.SNARK.exec('RENDER;') : refineGo(); }, 300); }; }")
# off unless pinned (a new key: the old idleOn was on by default)
sub("var IDLE = { on: store.get('idleOn', '1') !== '0',", "var IDLE = { on: store.get('idlePin', '0') === '1',")
sub("if (x === 'ON' || x === 'OFF') { IDLE.on = x === 'ON'; store.set('idleOn', IDLE.on ? '1' : '0'); if (!IDLE.on && REF.idle) refCancel('off'); IDLE.done = false; return { changed: false, info: idleText() }; }",
    "if (x === 'ON' || x === 'OFF') { IDLE.on = x === 'ON'; store.set('idlePin', IDLE.on ? '1' : '0'); if (!IDLE.on && REF.idle) refCancel('off'); IDLE.done = false; refBadge(); return { changed: false, info: idleText() }; }")
sub("IDLE.top = +x; IDLE.on = true; store.set('idleTop', x); store.set('idleOn', '1'); if (REF.idle) refCancel('top'); IDLE.done = false; return { changed: false, info: idleText() }; },",
    "IDLE.top = +x; IDLE.on = true; store.set('idleTop', x); store.set('idlePin', '1'); if (REF.idle) refCancel('top'); IDLE.done = false; refBadge(); return { changed: false, info: idleText() }; },")
sub("const idleText = () => `quiet loupe: ${IDLE.on ? 'on' : 'off'} ·", "const idleText = () => `quiet loupe: ${IDLE.on ? 'pinned (the loupe is red)' : 'off (a double press on the loupe pins it)'} ·")

# ── 2. what is moved carries what belongs to it
sub("function gzBlockedAll(d, M, cand) {",
    "/* v85: what goes along with the objects taken: the objects joined to them (one body), and the tools that cut them or keep only part of\n"
    "   them — when such a tool works on nothing else (the drill of two plates stays when one plate moves; it goes when both move) */\n"
    "function gzCarry(list) {\n"
    "  const set = new Set(list.filter(x => !x.pos)), J = joinList(), byId = new Map(S.objects.map(o => [o.id, o]));\n"
    "  for (let more = true; more;) { more = false;\n"
    "    for (const j of J) { const A = byId.get(j.a), B = byId.get(j.b); if (!A || !B) continue;\n"
    "      if ((!j.kind || j.kind === 'join') && set.has(A) !== set.has(B)) { set.add(A); set.add(B); more = true; }\n"
    "      else if ((j.kind === 'cut' || j.kind === 'common') && set.has(A) && !set.has(B) && B.role === 'tool' && J.every(k => k.b !== j.b || set.has(byId.get(k.a)))) { set.add(B); more = true; } } }\n"
    "  return [...list.filter(x => x.pos), ...set];\n"
    "}\n"
    "function gzBlockedAll(d, M, cand) {")
sub("for (const x of d.extra) if (gzBlocked(x, M, x.obj ? gzCandOf(x.o, M) : null)) return true;",
    "for (const x of d.extra) if (x.bi >= 0 && gzBlocked(x, M, x.obj ? gzCandOf(x.o, M) : null)) return true;")
sub("  d.extra = hit.kind === 'move' || hit.kind === 'rotate' ? selTaken().filter(x => x !== t.o).map(",
    "  d.extra = hit.kind === 'move' || hit.kind === 'rotate' ? gzCarry(selTaken().length ? selTaken() : [t.o]).filter(x => x !== t.o).map(")
sub("    : { o: x, obj: true, bi: PIPE.rec.bodies.findIndex(b => b.obj >= 0 && S.objects[b.obj] === x) }).filter(x => x.bi >= 0) : [];      // v82/83: the others taken with Shift",
    "    : { o: x, obj: true, bi: PIPE.rec.bodies.findIndex(b => b.obj >= 0 && S.objects[b.obj] === x) }) : [];      // v82/83: the others taken with Shift; v85: and what belongs to them (tools are not drawn: bi −1, they move in the data only)")

open(os.path.join(here, '..', 'Snark_editor_85.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_85.html written,', len(s), 'chars')
