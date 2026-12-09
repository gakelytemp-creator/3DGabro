#!/usr/bin/env python3
"""Snark_editor_84 = Snark_editor_83 + the fastener generator makes Snark: every PART (bolts ISO4017 and ISO4762, nuts, washers
ISO7089 and DIN127B, rods) is written straight as Snark objects and joins, in one rebuild and one step of the history; FLY moves
the Snark parts; PART.LIST / REPLACE / FIT work on them; the demos use them. MESH still gives the old stored mesh.
Run from Snark-Editor/src:  python3 build84.py   (reads ../Snark_editor_83.html, part_fly.js, part_snark.js)"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(here, '..', 'Snark_editor_83.html'), encoding='utf8').read()
fly = open(os.path.join(here, 'part_fly.js'), encoding='utf8').read()
snk = open(os.path.join(here, 'part_snark.js'), encoding='utf8').read()
def sub(old, new, count=1):
    global s
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:80]!r}')
    s = s.replace(old, new)
def cut(start, end, new):      # replace the text from start (included) to end (not included); each must be found once
    global s
    if s.count(start) != 1 or s.count(end) != 1: sys.exit(f'cut: {start[:60]!r} {s.count(start)} / {end[:60]!r} {s.count(end)}')
    i, j = s.index(start), s.index(end)
    if j <= i: sys.exit('cut: the end before the start')
    s = s[:i] + new + s[j:]

sub('<title>Snark_editor_83</title>', '<title>Snark_editor_84</title>')
sub('<span class="brand">Snark_editor_83</span>', '<span class="brand">Snark_editor_84</span>')
sub("'SNARK terminal v83 | mode: '", "'SNARK terminal v84 | mode: '")
sub('/* SNARK terminal v83 (from v02).', '/* SNARK terminal v84 (from v02).')

# the old list (stored meshes only) goes; the new one (meshes and Snark parts) is in part_snark.js
cut('const partList = () => {\n', 'function partFind(key) {', '')
# FLY, remove, frame: for Snark parts too
cut('/* FLY dz [FALL] [SPIN deg]: a look only', 'function partReplace(args) {', fly)
# replace: the Snark form stays Snark, and one step in the history
sub("  partRemove(p);\n  const r = partAdd(kind, next, [F.cx, F.cy, z0]);\n  return { changed: true, info: `${m.patch} → ${r.patch}` + (kind === 'bolt' ? ` · ${next.size} × ${nl}` : '') + partNote(r.P) + ' · two steps in the history: UNDO(2)' };",
    "  if (p.snark) {      // v84: taken away and made again in one step; if the new one would cross a body, the old one comes back\n"
    "    const was = { objects: S.objects.slice(), joins: (S.joins || []).slice(), unknown: (S.foreign.unknown || []).slice(), nextId: S.nextId, nextSeam: S.nextSeam };\n"
    "    partRemove(p, false); const r = partStamp(kind, { ...next, flags: [] }, [F.cx, F.cy, z0]);\n"
    "    if (r.collision) { Object.assign(S, { objects: was.objects, joins: was.joins, nextId: was.nextId, nextSeam: was.nextSeam }); S.foreign.unknown = was.unknown; rebuild(); throw Error('the new one would cross ' + r.collision.join(', ')); }\n"
    "    return { changed: true, info: `${m.patch} → ${r.patch}` + (kind === 'bolt' ? ` · ${next.size} × ${nl}` : '') + partNote(r.P) };\n  }\n"
    "  partRemove(p);\n  const r = partAdd(kind, next, [F.cx, F.cy, z0]);\n  return { changed: true, info: `${m.patch} → ${r.patch}` + (kind === 'bolt' ? ` · ${next.size} × ${nl}` : '') + partNote(r.P) + ' · two steps in the history: UNDO(2)' };")
# FIT: the rays see everything but the part itself (and no tools)
sub("  const F = partFrame(p), r = FAST.STD.get(m.std, m.size), bi = PIPE.rec.bodies.findIndex(b => ownerOf(b) === p.fb);\n  const meshes = bodyGroup.children.filter(x => x.isMesh && x.userData.body !== bi && x.userData.body !== undefined);",
    "  const F = partFrame(p), r = FAST.STD.get(m.std, m.size), mine = new Set(partBodies(p));\n"
    "  const meshes = bodyGroup.children.filter(x => { if (!x.isMesh || x.userData.body === undefined || mine.has(x.userData.body)) return false; const b = PIPE.rec.bodies[x.userData.body], ow = b && ownerOf(b); return !(ow && ow.role === 'tool'); });")
# the generator of Snark parts, in place of the old SNARK flag form
cut('/* v81: the same parts made of Snark objects (SNARK flag)', "Object.assign(window.SNARK.commands, {\n  'PART BOLT'", snk)
sub("map(m => { const b = PIPE.rec.bodies[m.userData.body]; return b ? (b.obj >= 0 ? 'primitive' : 'part') : '?'; }) };",
    "map(m => { const b = PIPE.rec.bodies[m.userData.body], ps = partNames(); return b ? (b.obj >= 0 && !ps.has(ownerOf(b)) ? 'primitive' : 'part') : '?'; }) };      // v84: a Snark part is a part")
# inside a body = inside its shape, but not in what a live cut took out of it (nor outside what a live common kept): a bolt in a hole does not cross the plate
sub("const gzInside = (o, p) => {", "const gzInside = (o, p) => gzInside0(o, p) && !joinList().some(j => j.a === o.id && (j.kind === 'cut' ? gzInside0(objById(j.b), p) : j.kind === 'common' ? !gzInside0(objById(j.b), p) : false));      // v84\nconst gzInside0 = (o, p) => {")
# the demo: the thread is drawn now
sub("'მზადაა: ოთხივე ბოლტი მოჭერილია. ხრახნის სპირალი ჯერ არ იხატება და მოჭერის ცალკე ბრძანებაც ჯერ არ არსებობს, ეს მხოლოდ ანიმაციაა.'",
    "'მზადაა: ბოლტები მოჭერილია. ყველა ნაწილი სნარკის ობიექტია, ხრახნით. მოჭერა ჯერ მხოლოდ ანიმაციაა: მოჭერის ცალკე ბრძანება ჯერ არ არსებობს.'")

open(os.path.join(here, '..', 'Snark_editor_84.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_84.html written,', len(s), 'chars')
