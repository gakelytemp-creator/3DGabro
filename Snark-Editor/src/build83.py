#!/usr/bin/env python3
"""Snark_editor_83 = Snark_editor_82 + Shift takes stored bodies too (the parts of a demo: bolts, nuts, washers, and
any mesh or Boolean result), together with Snark objects.  Run from Snark-Editor/src:  python3 build83.py
Reads ../Snark_editor_82.html; writes ../Snark_editor_83.html. Every edit is an exact string replacement that must match once."""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '..', 'Snark_editor_82.html'), encoding='utf8').read()
def sub(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:80]!r}')
    s = s.replace(old, new)

sub('<title>Snark_editor_82</title>', '<title>Snark_editor_83</title>')
sub('<span class="brand">Snark_editor_82</span>', '<span class="brand">Snark_editor_83</span>')
sub("'SNARK terminal v82 | mode: '", "'SNARK terminal v83 | mode: '")
sub('/* SNARK terminal v82 (from v02).', '/* SNARK terminal v83 (from v02).')

# the stored bodies taken with Shift (the body objects themselves: an index would change when one is deleted)
sub("let SEL = null, SELX = new Set();", "let SEL = null, SELX = new Set(), SELFX = new Set();      // v83: SELFX = stored bodies taken with Shift")
sub("|| (SELF >= 0 && foreignIndexOf(B.body) === SELF);",
    "|| (SELF >= 0 && foreignIndexOf(B.body) === SELF) || (SELFX.size > 0 && SELFX.has((S.foreign.bodies || [])[foreignIndexOf(B.body)]));")
sub("function select(id, fsel = null, keepX = false) { if (!keepX) SELX.clear();", "function select(id, fsel = null, keepX = false) { if (!keepX) { SELX.clear(); SELFX.clear(); }")

# one toggle for both kinds: x is a Snark object or a stored body (a stored body has .pos)
i0 = s.index("function selAdd(id) {"); i1 = s.index("\n}\n", i0) + 3
s = s[:i0] + """function selTaken() {      // v83: everything taken, the one with the handle first
  return [SEL !== null ? S.objects.find(o => o.id === SEL) : SELF >= 0 ? (S.foreign.bodies || [])[SELF] : null, ...[...SELX].map(id => S.objects.find(o => o.id === id)), ...SELFX].filter((x, i, a) => x && a.indexOf(x) === i);
}
function selPrimary(x) {      // the handle goes to x (a Snark object or a stored body), the others stay taken
  if (!x) { select(null, null, true); return; }
  if (x.pos) { select(null, null, true); SELF = S.foreign.bodies.indexOf(x); renderChips(); updateInspector(); evaluateAndDraw(); } else select(x.id, null, true);
}
function selToggle(x) {
  if (!x) return; const prim = SEL !== null ? S.objects.find(o => o.id === SEL) : SELF >= 0 ? (S.foreign.bodies || [])[SELF] : null, extra = y => y.pos ? SELFX.has(y) : SELX.has(y.id);
  if (x === prim) { const ex = selTaken().slice(1), nx = ex.length ? ex[ex.length - 1] : null; if (nx) (nx.pos ? SELFX.delete(nx) : SELX.delete(nx.id)); selPrimary(nx); }      // let it go: the last one taken gets the handle
  else if (extra(x)) { x.pos ? SELFX.delete(x) : SELX.delete(x.id); renderChips(); updateInspector(); evaluateAndDraw(); }
  else { if (prim) (prim.pos ? SELFX.add(prim) : SELX.add(prim.id)); selPrimary(x); }
  const T = selTaken(), nm = y => y.pos ? ((y.patches && y.patches[0] && y.patches[0].name) || 'stored body').replace(/_(top|bottom|side\\d*|head|shank)$/, '') : y.name || KIND_NAME(y.kind) + ' ' + y.id;
  window.SNARK.note?.('✋ taken: ' + T.length + (T.length ? ' — ' + T.map(nm).join(', ') : '') + (T.length > 1 ? ' · the handle moves and turns them together; Delete takes them all away' : ''), 'dim');
}
function selAdd(id) { selToggle(S.objects.find(o => o.id === id)); }
""" + s[i1:]
sub("    if (oi < 0 && b && b.kind === 'mesh' && foreignIndexOf(b) >= 0) selectForeign(foreignIndexOf(b));",
    "    if (oi < 0 && b && b.kind === 'mesh' && foreignIndexOf(b) >= 0) { if (e.shiftKey) selToggle(S.foreign.bodies[foreignIndexOf(b)]); else selectForeign(foreignIndexOf(b)); }      // v83: Shift takes a stored body too")

# the handle carries stored bodies too, and may sit on one
i0 = s.index("  d.extra = t.obj && (hit.kind === 'move' || hit.kind === 'rotate') ?"); i1 = s.index("\n", i0)
s = s[:i0] + ("  d.extra = hit.kind === 'move' || hit.kind === 'rotate' ? selTaken().filter(x => x !== t.o).map(x => x.pos ? { o: x, obj: false, bi: PIPE.rec.bodies.findIndex(b => foreignIndexOf(b) === S.foreign.bodies.indexOf(x)) }\n"
              "    : { o: x, obj: true, bi: PIPE.rec.bodies.findIndex(b => b.obj >= 0 && S.objects[b.obj] === x) }).filter(x => x.bi >= 0) : [];      // v82/83: the others taken with Shift") + s[i1:]
sub("for (const x of d.extra) if (gzBlocked(x, M, gzCandOf(x.o, M))) return true;", "for (const x of d.extra) if (gzBlocked(x, M, x.obj ? gzCandOf(x.o, M) : null)) return true;")
sub("  for (const x of d.extra || []) gzMovePart({ kind: 'obj', o: x.o }, d.M, 1);", "  for (const x of d.extra || []) x.obj ? gzMovePart({ kind: 'obj', o: x.o }, d.M, 1) : gzApplyStored(x.o, d.M, 1);")

# Delete: everything taken
sub("$('tDel').onclick = () => { if (!selObj() && SELF >= 0 && S.foreign.bodies[SELF]) {",
    "$('tDel').onclick = () => { if (SELX.size || SELFX.size) {      // v83: several taken: all of them go (stored bodies with their seams and part lines)\n"
    "    const T = selTaken(), ids = new Set(T.filter(x => !x.pos).map(o => o.id));\n"
    "    for (const fb of T.filter(x => x.pos)) { const i = S.foreign.bodies.indexOf(fb); if (i < 0) continue; const gone = new Set(fb.patches.map(pt => pt.name)); S.foreign.bodies.splice(i, 1);\n"
    "      S.foreign.seams = (S.foreign.seams || []).filter(sm => { const tk = (sm.raw || '').split(/\\s+/); return !gone.has(tk[1]) && !gone.has(tk[2]); });\n"
    "      if (typeof FAST !== 'undefined' && FAST.metaParse) S.foreign.unknown = (S.foreign.unknown || []).filter(r => { const m = FAST.metaParse(r.raw); return !(m && gone.has(m.patch)); }); }\n"
    "    S.objects = S.objects.filter(o => !ids.has(o.id)); SEL = null; SELF = -1; SELX.clear(); SELFX.clear(); commit(); rebuild(); return; }\n"
    "  if (!selObj() && SELF >= 0 && S.foreign.bodies[SELF]) {")

sub("get SEL() { return SEL; },", "get SEL() { return SEL; }, taken: () => selTaken().map(x => x.pos ? 'stored:' + ((x.patches[0] || {}).name || '') : 'obj:' + x.id),")
open(os.path.join(here, '..', 'Snark_editor_83.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_83.html written,', len(s), 'chars')
