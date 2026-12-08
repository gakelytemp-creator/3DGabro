#!/usr/bin/env python3
"""Snark_editor_81 = Snark_editor_64 + PART (standard fasteners) + DEMO (self-playing how-to). Run from Snark-Editor/src:  python3 build81.py
Reads  ../Snark_editor_64.html, snark_fasteners.js, part_block.js, ../../standards/fasteners/fasteners_std_v2.json
Writes ../Snark_editor_81.html. Every edit is an exact string replacement that must match once."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '..', 'Snark_editor_64.html'), encoding='utf8').read()
mod = open(os.path.join(here, 'snark_fasteners.js'), encoding='utf8').read()
blk = open(os.path.join(here, 'part_block.js'), encoding='utf8').read()
demo = open(os.path.join(here, 'demo_block.js'), encoding='utf8').read()
data = open(os.path.join(here, '..', '..', 'standards', 'fasteners', 'fasteners_std_v2.json'), encoding='utf8').read()
mod = mod.split("if (typeof module !== 'undefined')")[0]
def sub(s, old, new, count=1):
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:70]!r}')
    return s.replace(old, new)
s = src
s = sub(s, '<title>Snark_editor_64</title>', '<title>Snark_editor_81</title>')
s = sub(s, '<span class="brand">Snark_editor_64</span>', '<span class="brand">Snark_editor_81</span>')
s = sub(s, "'SNARK terminal v64 | mode: '", "'SNARK terminal v81 | mode: '")
s = sub(s, '/* SNARK terminal v64 (from v02).', '/* SNARK terminal v81 (from v02).')
# addToScene: no camera jump, and an optional metadata line for the part that is added
s = sub(s, 'function addToScene(text) {\n  if (!S.objects.length && !(S.foreign.bodies || []).length) { loadText(text); return; }',
 'function addToScene(text, reframe = true, metaFn = null) {      // v65: reframe=false keeps the camera; metaFn(nameMap) → a #@fastener line written with the part\n'
 '  if (!S.objects.length && !(S.foreign.bodies || []).length) { if (metaFn) { const d0 = parseSnark(text); d0.unknown.push({ raw: metaFn(new Map([...d0.patches.keys()].map(k => [k, k]))), note: \'\' }); text = writeSnark(d0); } loadText(text, reframe); return; }')
s = sub(s, '  loadText(writeSnark(A));\n}\n\n/* ═══════════════════ colour by how a body is built', '  if (metaFn) A.unknown.push({ raw: metaFn(nmap), note: \'\' });\n  loadText(writeSnark(A), reframe);\n}\n\n/* ═══════════════════ colour by how a body is built')
# the PART block, before the OBJECT commands are registered
anchor = "Object.assign(window.SNARK.commands, { 'OBJECT DELETE': objDelete,"
s = sub(s, anchor, "/* ── v65: standard fasteners: the data of the standards, then the generator, then the commands ── */\nconst FAST_DATA = " + data.strip() + ";\n" + mod + "\n" + blk + "\n" + anchor)
# terminal: names, arguments, the switch
s = sub(s, "const COMMANDS = ['SECTION AXIS',", "const COMMANDS = ['DEMO RUN','DEMO PAUSE','DEMO PLAY','DEMO NEXT','DEMO STOP','DEMO LIST','DEMO STEPS','DEMO','PART BOLT','PART NUT','PART WASHER','PART ROD','PART REPLACE','PART FIT','PART LIST','PART','SECTION AXIS',")
s = sub(s, '  const SAY_CACHE=new Map();', '/* v65: DEMO (needs templates/speak of this scope) */\n' + demo + '\n  const SAY_CACHE=new Map();')
s = sub(s, "const WITH_ARGS=n=>n==='VOICE MODE'||", "const WITH_ARGS=n=>/^PART (BOLT|NUT|WASHER|ROD|REPLACE|FIT)$/.test(n)||/^DEMO (RUN|STEPS)$/.test(n)||n==='VOICE MODE'||")
s = sub(s, "          case 'OBJECT ADD':{ const r=window.SNARK.commands['OBJECT ADD'](args);",
 "          case 'PART BOLT': case 'PART NUT': case 'PART WASHER': case 'PART ROD': case 'PART REPLACE': case 'PART FIT':{ const r=window.SNARK.commands[word](args); say(r.changed?'OK · '+r.info:r.info,r.changed?'ok':'info'); break; }\n"
 "          case 'DEMO RUN': case 'DEMO STEPS': case 'DEMO PAUSE': case 'DEMO PLAY': case 'DEMO NEXT': case 'DEMO STOP': case 'DEMO LIST': case 'DEMO':{ const r=window.SNARK.commands[word](args); say(r.info,'info'); break; }\n"
 "          case 'PART LIST':{ say(window.SNARK.commands['PART LIST']().info,'info'); break; }\n"
 "          case 'PART': say('which? PART.BOLT(ISO4017, M8, 40) · PART.NUT(M8) · PART.WASHER(M8) · PART.WASHER(DIN127B, M8) · PART.ROD(M8, 1000) · PART.REPLACE(name, 45) · PART.FIT(name) · PART.LIST','err'); break;\n"
 "          case 'OBJECT ADD':{ const r=window.SNARK.commands['OBJECT ADD'](args);")

# v69: Enter runs a line that ends with ";" (either Enter key); a line without ";" just gets a new line (nothing is added to it)
old_enter = """      let line=v.slice(ls,le);
      if(c===le && line.trim() && !/^\\s*(#|\\/\\/)/.test(line) && !/;\\s*$/.test(line)){
        line=line.replace(/\\s+$/,''); if(line.includes('(') && !line.includes(')')) line+=')'; line+=';';
      }
      const left=c===le?v.slice(0,ls)+line:v.slice(0,c), right=c===le?v.slice(le):v.slice(c);
      input.value=left+'\\n'+right; input.selectionStart=input.selectionEnd=left.length+1;"""
new_enter = """      const line=v.slice(ls,le);
      if(c===le && /;\\s*$/.test(line) && !/^\\s*(#|\\/\\/)/.test(line)){      // v69: the line ends with ";" → run (the other lines of the text get their ")" and ";" first)
        input.value=v.split('\\n').map(l=>{ if(!l.trim() || /^\\s*(#|\\/\\/)/.test(l) || /;\\s*$/.test(l)) return l; l=l.replace(/\\s+$/,''); if(l.includes('(') && !l.includes(')')) l+=')'; return l+';'; }).join('\\n');
        armed=false; void run(); return;
      }
      const left=v.slice(0,c), right=v.slice(c);      // no ";" → an ordinary new line, nothing is added
      input.value=left+'\\n'+right; input.selectionStart=input.selectionEnd=left.length+1;"""
s = sub(s, old_enter, new_enter)
# v69: the v30 shortcut (Enter runs OBJECT.ADD.CUBE… without ";") goes: ";" is what decides
i0 = s.index("    if(event.key==='Enter' && !event.shiftKey && !input.value.includes('\\n') && /^OBJECT ADD (CUBE|CYLINDER|SPHERE)")
i1 = s.index("\n", i0)
s = s[:i0] + s[i1 + 1:]


# ── v74: the cylinder primitive gets a 3rd number N: 0 = a cylinder, N >= 3 = a regular N-gon prism (⌀ = the corner circle, H = the height)
s = sub(s, "const objAdd = (args = '') => {",
 "globalThis.polyA = (N, R, x, y) => { let m = -Infinity; const ap = R * Math.cos(Math.PI / N); for (let k = 0; k < N; k++) { const a = Math.PI / N + 2 * Math.PI * k / N; m = Math.max(m, x * Math.cos(a) + y * Math.sin(a)); } return m - ap; };   // v74: regular polygon, a corner on +X; < 0 inside\n"
 "const objAdd = (args = '') => {")
s = sub(s, "  const n = kind === 'box' ? 3 : kind === 'cyl' ? 2 : 1; let v = a.slice(1).map(Number);\n",
 "  const n = kind === 'box' ? 3 : kind === 'cyl' ? 2 : 1; let v = a.slice(1).map(Number), nSides = 0;\n"
 "  if (kind === 'cyl' && v.length === 3) { nSides = v.pop(); if (!Number.isInteger(nSides) || nSides < 0 || nSides === 1 || nSides === 2 || nSides > 256) throw Error('sides? 0 = a cylinder, or 3 and more = a polygon with that many sides (⌀, H, N)'); }\n")
s = sub(s, "  o.q = Rot.quatFromEuler(o.rot); S.objects.push(o); SEL = o.id; commit(); rebuild();\n  return { changed: true, key: objKeys()",
 "  o.q = Rot.quatFromEuler(o.rot);\n  if (nSides >= 3) { o.n = nSides; o.edge = { rule: 'sharp', t: 2, k: 0.55, keys: [] }; }\n  S.objects.push(o); SEL = o.id; commit(); rebuild();\n  return { changed: true, key: objKeys()")
# geometry: N side planes, top, bottom
poly = """} else if (o.kind === 'cyl' && o.n >= 3) {
      const r = o.size[0] / 2, hh = o.size[1] / 2, N = o.n;
      const ct = addV(local(c, Fm, [0, 0, hh])), cb = addV(local(c, Fm, [0, 0, -hh])), T = [], B = [], ang = k => 2 * Math.PI * k / N;
      for (let k = 0; k < N; k++) T.push(addV(local(c, Fm, [r * Math.cos(ang(k)), r * Math.sin(ang(k)), hh])));
      for (let k = 0; k < N; k++) B.push(addV(local(c, Fm, [r * Math.cos(ang(k)), r * Math.sin(ang(k)), -hh])));
      const top = addPatch(names.top, { type: 'plane', o: local(c, Fm, [0, 0, hh]), n: Fm[2].slice(), u: Fm[0].slice() }, note);
      for (let k = 0; k < N; k++) addFace(top, [ct, T[k], T[(k + 1) % N]]);
      const bot = addPatch(names.bottom, { type: 'plane', o: local(c, Fm, [0, 0, -hh]), n: mul(Fm[2], -1), u: Fm[0].slice() });
      for (let k = 0; k < N; k++) addFace(bot, [cb, B[(k + 1) % N], B[k]]);
      for (let k = 0; k < N; k++) {      // v74: every side is its own plane: name + number
        const am = Math.PI / N + ang(k), nn = add(mul(Fm[0], Math.cos(am)), mul(Fm[1], Math.sin(am))), uu = add(mul(Fm[0], -Math.sin(am)), mul(Fm[1], Math.cos(am)));
        const sp = addPatch(names.side + (k + 1), { type: 'plane', o: local(c, Fm, [r * Math.cos(ang(k)), r * Math.sin(ang(k)), -hh]), n: nn, u: uu });
        addFace(sp, [B[k], B[(k + 1) % N], T[(k + 1) % N], T[k]]);
      }
    } else if (o.kind === 'cyl') {
      const r = o.size[0] / 2, hh = o.size[1] / 2, N = 32;"""
s = sub(s, "} else if (o.kind === 'cyl') {\n      const r = o.size[0] / 2, hh = o.size[1] / 2, N = 32;", poly)
s = sub(s, "    if (R && o.kind !== 'sph') {\n      let rule = R.rule;", "    if (R && o.kind !== 'sph' && !(o.n >= 3)) {\n      let rule = R.rule;")
s = sub(s, "    doc.recipe.push({ id: String(oi + 1), op: 'solid'", "    if (!(o.n >= 3)) doc.recipe.push({ id: String(oi + 1), op: 'solid'")
# the distance function of the tool / overlap, the sample points
s = sub(s, "const a = Math.hypot(x, y) - R, b = Math.abs(z) - H;", "const a = o.n >= 3 ? polyA(o.n, R, x, y) : Math.hypot(x, y) - R, b = Math.abs(z) - H;")
s = sub(s, "na = Math.max(24, Math.ceil(2 * Math.PI * R / h)), nz = Math.max(1, Math.ceil(2 * Hh / h)), nr = Math.max(1, Math.ceil(R / h)), A = i => 2 * Math.PI * (i % na) / na;\n    grid(na, nz, (i, j) => W(R * Math.cos(A(i)), R * Math.sin(A(i)), lin(Hh, nz, j)));\n    for (const sg of [-1, 1]) grid(na, nr, (i, j) => { const r = R * (nr - j) / nr; return W(r * Math.cos(A(i)), r * Math.sin(A(i)), sg * Hh); }); }",
 "na = o.n >= 3 ? o.n * Math.max(1, Math.ceil(2 * R * Math.sin(Math.PI / o.n) / h)) : Math.max(24, Math.ceil(2 * Math.PI * R / h)), nz = Math.max(1, Math.ceil(2 * Hh / h)), nr = Math.max(1, Math.ceil(R / h)), A = i => 2 * Math.PI * (i % na) / na,\n"
 "      PP = (i, rr) => { if (!(o.n >= 3)) return [rr * Math.cos(A(i)), rr * Math.sin(A(i))]; const m = na / o.n, k = Math.floor((i % na) / m), f = ((i % na) % m) / m, a0 = 2 * Math.PI * k / o.n, a1 = 2 * Math.PI * (k + 1) / o.n; return [rr * (Math.cos(a0) * (1 - f) + Math.cos(a1) * f), rr * (Math.sin(a0) * (1 - f) + Math.sin(a1) * f)]; };\n"
 "    grid(na, nz, (i, j) => W(...PP(i, R), lin(Hh, nz, j)));\n    for (const sg of [-1, 1]) grid(na, nr, (i, j) => { const r = R * (nr - j) / nr; return W(...PP(i, r), sg * Hh); }); }")
s = sub(s, "o.kind === 'cyl' ? Math.hypot(l[0], l[1]) < o.size[0] / 2 - e && Math.abs(l[2])", "o.kind === 'cyl' ? (o.n >= 3 ? polyA(o.n, o.size[0] / 2, l[0], l[1]) < -e : Math.hypot(l[0], l[1]) < o.size[0] / 2 - e) && Math.abs(l[2])")
# labels
s = sub(s, "`cylinder d${s[0]} x ${s[1]}`", "o.n >= 3 ? `${o.n}-gon prism d${s[0]} x ${s[1]}` : `cylinder d${s[0]} x ${s[1]}`")
s = sub(s, "o.kind === 'cyl' ? '⌀' + fmt(o.size[0]) + '×' + fmt(o.size[1]) :", "o.kind === 'cyl' ? (o.n >= 3 ? o.n + '▰ ' : '') + '⌀' + fmt(o.size[0]) + '×' + fmt(o.size[1]) :")
# a polygon is not a round hole
s = sub(s, "if (T.kind !== 'cyl') throw Error(joinKey(j) + ': not a round hole", "if (T.kind !== 'cyl' || T.n >= 3) throw Error(joinKey(j) + ': not a round hole")
s = sub(s, "objById(j.b) && objById(j.b).kind === 'cyl').map(joinKey)", "objById(j.b) && objById(j.b).kind === 'cyl' && !(objById(j.b).n >= 3)).map(joinKey)")


# v74: a polygon prism is recognised as a stored mesh; it stays tied to its object by the name of its top patch
s = sub(s, "    if (b.kind === 'mesh') { b.obj = -1; return; }\n    const nm = Object.values(b.names)[0];",
 "    if (b.kind === 'mesh') { b.obj = S.objects.findIndex(o => o.kind === 'cyl' && o.n >= 3 && (b.names || []).includes(nameSet(o, 'cyl').top)); return; }\n    const nm = Object.values(b.names)[0];")
s = sub(s, "ns = rec.bodies.filter(b => b.kind === 'mesh').length;", "ns = rec.bodies.filter(b => b.kind === 'mesh' && !(b.obj >= 0)).length;")

s = sub(s, "window.__snark = { THREE, S,", "window.__snark = { get scene() { return scene; }, THREE, S,")      # v74: for the tests (the drawn meshes)

s0 = s
s = sub(s, "size: o.size.slice(), p: o.p.slice(), tool: o.role === 'tool',", "size: o.size.slice(), n: o.n || 0, p: o.p.slice(), tool: o.role === 'tool',", count=s.count("size: o.size.slice(), p: o.p.slice(), tool: o.role === 'tool',"))
s = sub(s, "o.kind==='cyl'?'⌀'+fmtN(o.size[0])+'×'+fmtN(o.size[1]):'⌀'+fmtN(o.size[0]))+(o.tool?", "o.kind==='cyl'?(o.n>=3?o.n+'-gon ':'')+'⌀'+fmtN(o.size[0])+'×'+fmtN(o.size[1]):'⌀'+fmtN(o.size[0]))+(o.tool?")
s = sub(s, "o.kind==='cyl'?'⌀'+o.size[0]+' H'+o.size[1]:'⌀'+o.size[0];", "o.kind==='cyl'?'⌀'+o.size[0]+' H'+o.size[1]+(o.n>=3?' · '+o.n+'-sided prism (corner circle ⌀)':''):'⌀'+o.size[0];")
s = sub(s, "  if (o.kind === 'sph') throw Error('a sphere has no edges');\n  const e = o.edge ||", "  if (o.kind === 'sph') throw Error('a sphere has no edges');\n  if (o.n >= 3) throw Error('a polygon prism has sharp edges only (for now)');\n  const e = o.edge ||")


# ── v76: a chamfer with two setbacks on a cylinder: t on the top/bottom face, t2 down the side (angle = atan(t2 / t); OBJECT.EDGE.<c>(CHAMFER, 2, 1.15) or (CHAMFER, 2, ANGLE, 30))
s = sub(s, "function quadRuns(path, chord) {\n  const t = path.start[0], runs = samplePath(path, chord);\n  return runs.map(r => ({\n    tag: 'curve',\n    a: r.pts.map(p => 1 + p[1] / t),",
 "const edgeTz = path => -path.segs[path.segs.length - 1].p[1];      // v76: the setback on the second face (equal to start[0] unless the chamfer has two distances)\nfunction quadRuns(path, chord) {\n  const t = path.start[0], tz = edgeTz(path), runs = samplePath(path, chord);\n  return runs.map(r => ({\n    tag: 'curve',\n    a: r.pts.map(p => 1 + p[1] / tz),")
s = sub(s, "function checkEdgePath(path) {\n  const msgs = [];", "function checkEdgePath(path, asymOk = false) {\n  const msgs = [];\n  if (asymOk) { if (!(path.start[0] > 0) || !(edgeTz(path) > 0)) msgs.push('a chamfer needs both setbacks above 0'); return msgs; }")
s = sub(s, "const msgs = checkEdgePath(body.edgePath);", "const msgs = checkEdgePath(body.edgePath, body.kind === 'cyl' && body.edgeRule.kind === 'chamfer');")
s = sub(s, "const t = body.edgePath.start[0], lim = body.kind === 'box' ? Math.min(...body.size) / 2 : Math.min(body.size[0] / 2, body.size[1] / 2);\n          if (t > lim + 1e-9)",
 "const t = Math.max(body.edgePath.start[0], edgeTz(body.edgePath)), lim = body.kind === 'box' ? Math.min(...body.size) / 2 : Math.min(body.size[0] / 2, body.size[1] / 2);\n          if (t > lim + 1e-9)")
s = sub(s, "if (e.rule === 'chamfer') return { rule: { kind: 'chamfer', a: e.t, b: e.t } };", "if (e.rule === 'chamfer') return { rule: { kind: 'chamfer', a: e.t, b: o.kind === 'cyl' && e.t2 > 0 ? e.t2 : e.t } };")
s = sub(s, "else if (rule.kind === 'chamfer') edge = { rule: 'chamfer', t, k: 0.55, keys };", "else if (rule.kind === 'chamfer') edge = { rule: 'chamfer', t, k: 0.55, keys, ...(b.kind === 'cyl' && Math.abs(rule.b - rule.a) > 1e-9 ? { t2: rule.b } : {}) };")
# evalCyl
s = sub(s, "  const keys = new Set(b.edgeKeys || []), t = keys.size && b.edgePath ? b.edgePath.start[0] : 0;\n  const fx = bodyInstances(b, issues);\n  if (fx && (b.forceSkin || !fx.flat)) return skinPieces(b, chord, issues, fx.all);\n  const L = t > 0 ? quadRuns(b.edgePath, chord / 2) : null, n = angularSegments(r, t > 0 ? chord / 2 : chord);",
 "  const keys = new Set(b.edgeKeys || []), t = keys.size && b.edgePath ? b.edgePath.start[0] : 0, tz = t > 0 ? edgeTz(b.edgePath) : 0;      // v76: t across the cap, tz down the side\n  const fx = bodyInstances(b, issues);\n  if (fx && (b.forceSkin || !fx.flat)) return skinPieces(b, chord, issues, fx.all);\n  const L = t > 0 ? quadRuns(b.edgePath, chord / 2) : null, n = angularSegments(r, t > 0 ? chord / 2 : chord);")
s = sub(s, "add(c, mul(F[2], s * ((hh - t) + t * R.a[i]))), mul(rad(k), (r - t) + t * R.b[i])),", "add(c, mul(F[2], s * ((hh - tz) + tz * R.a[i]))), mul(rad(k), (r - t) + t * R.b[i])),")
s = sub(s, "  if (hh - t > 1e-12) {\n    const pc = newPiece({ kind: 'side' }, 'side');\n    gridPiece(pc, 2, n + 1, (i, k) => add(add(c, mul(F[2], i ? hh - t : -(hh - t))), mul(rad(k), r)), (i, k) => rad(k));",
 "  if (hh - tz > 1e-12) {\n    const pc = newPiece({ kind: 'side' }, 'side');\n    gridPiece(pc, 2, n + 1, (i, k) => add(add(c, mul(F[2], i ? hh - tz : -(hh - tz))), mul(rad(k), r)), (i, k) => rad(k));")
s = sub(s, "d: 2 * (r - t), angle: 90, side: 'out' };", "d: 2 * (r - t), angle: 2 * Math.atan2(t, edgeTz(body.edgePath)) * 180 / Math.PI, side: 'out' };")
# the command
s = sub(s, "  for (const w of a) { const W = w.toUpperCase();\n    if (EDGE_WORD[W]) rule = EDGE_WORD[W];",
 "  let angle = null, wantAngle = false;\n  for (const w of a) { const W = w.toUpperCase();\n    if (W === 'ANGLE') { wantAngle = true; continue; }\n    if (wantAngle) { if (!(+w > 0 && +w < 90)) throw Error('angle? degrees between 0 and 90 (from the top face)'); angle = +w; wantAngle = false; continue; }\n    if (EDGE_WORD[W]) rule = EDGE_WORD[W];")
s = sub(s, "  if (nums.length > 2) throw Error('too many numbers: mm, then k');", "  if (wantAngle) throw Error('angle? degrees after ANGLE');\n  if (nums.length > 2) throw Error('too many numbers: mm, then k (SPLINE) or the second mm (CHAMFER)');")
s = sub(s, "  if (nums.length > 1) { if (rule !== 'spline') throw Error('k is only for SPLINE'); if (!(nums[1] >= 0 && nums[1] <= 1)) throw Error('k? 0–1'); }\n  e.rule = rule; if (nums.length) e.t = nums[0]; else if (!(e.t > 0)) e.t = 2; if (nums.length > 1) e.k = nums[1];",
 "  if ((nums.length > 1 || angle !== null) && rule === 'chamfer' && o.kind !== 'cyl') throw Error('two setbacks / an angle: for now only on a cylinder');\n  if (angle !== null && rule !== 'chamfer') throw Error('ANGLE is only for CHAMFER');\n  if (nums.length > 1 && angle !== null) throw Error('say the second mm or ANGLE, not both');\n  if (nums.length > 1) { if (rule === 'spline') { if (!(nums[1] >= 0 && nums[1] <= 1)) throw Error('k? 0–1'); } else if (rule === 'chamfer') { if (!(nums[1] > 0)) throw Error('second mm? above 0'); } else throw Error('a second number is only for SPLINE (k) or CHAMFER (second setback)'); }\n  e.rule = rule; if (nums.length) e.t = nums[0]; else if (!(e.t > 0)) e.t = 2; if (nums.length > 1 && rule === 'spline') e.k = nums[1];\n  if (rule !== 'chamfer') delete e.t2; else if (nums.length > 1) e.t2 = nums[1]; else if (angle !== null) e.t2 = +(e.t * Math.tan(angle * Math.PI / 180)).toFixed(6); else if (nums.length === 1) delete e.t2;      // v76: (CHAMFER, t, t2) or (CHAMFER, t, ANGLE, deg): t on the top face, t2 down the side")
s = sub(s, "function clampEdge(o) { const lim = o.kind === 'box' ? Math.min(...o.size) / 2 : o.kind === 'cyl' ? Math.min(o.size[0] / 2, o.size[1] / 2) : 0; if (o.edge && o.edge.t > lim) o.edge.t = +lim.toFixed(6); }",
 "function clampEdge(o) { const lim = o.kind === 'box' ? Math.min(...o.size) / 2 : o.kind === 'cyl' ? Math.min(o.size[0] / 2, o.size[1] / 2) : 0; if (o.edge && o.edge.t > lim) { if (o.edge.t2 > 0) o.edge.t2 = +(o.edge.t2 * lim / o.edge.t).toFixed(6); o.edge.t = +lim.toFixed(6); } if (o.edge && o.edge.t2 > lim) o.edge.t2 = +lim.toFixed(6); }")
s = sub(s, "' ' + fmt(e.t) + ' mm' + (e.rule === 'spline' ? ' · k ' + fmt(e.k) : '')", "' ' + fmt(e.t) + ' mm' + (e.t2 > 0 && e.rule === 'chamfer' ? ' × ' + fmt(e.t2) + ' mm (' + fmt(Math.atan2(e.t2, e.t) * 180 / Math.PI) + '°)' : '') + (e.rule === 'spline' ? ' · k ' + fmt(e.k) : '')")

s = sub(s, "objectsSame: sameObjects(S.objects, back.objects),", "objectsSame: sameObjects(S.objects.filter(o => !(o.n >= 3)), back.objects),")      # v77: a polygon prism is a stored mesh when read back

# ───── v78: the N of a polygon prism lives in the file (recipe: n= top= bottom= side=) and is read back as an object
s = sub(s, "for (const k of ['x', 'y', 'z', 'd', 'h']) if (kv[k] !== undefined) r.dims[k] = num(kv[k], I, n, k);",
 "for (const k of ['x', 'y', 'z', 'd', 'h', 'n']) if (kv[k] !== undefined) r.dims[k] = num(kv[k], I, n, k);\n          if (kv.top !== undefined && kv.bottom !== undefined && kv.side !== undefined) r.names = { top: kv.top, bottom: kv.bottom, side: kv.side };")
s = sub(s, "    for (const k of ['x', 'y', 'z', 'd', 'h']) if (r.dims[k] !== undefined) s += ' ' + k + '=' + fmt(r.dims[k]);\n    s += ' p=' + fmtV(r.p);",
 "    for (const k of ['x', 'y', 'z', 'd', 'h', 'n']) if (r.dims[k] !== undefined) s += ' ' + k + '=' + fmt(r.dims[k]);\n    s += ' p=' + fmtV(r.p);\n    if (r.names) s += ' top=' + r.names.top + ' bottom=' + r.names.bottom + ' side=' + r.names.side;")
s = sub(s, "const dims = o.kind === 'box' ? { x: o.size[0], y: o.size[1], z: o.size[2] } : o.kind === 'cyl' ? { d: o.size[0], h: o.size[1] } : { d: o.size[0] };",
 "const dims = o.kind === 'box' ? { x: o.size[0], y: o.size[1], z: o.size[2] } : o.kind === 'cyl' ? { d: o.size[0], h: o.size[1], ...(o.n >= 3 ? { n: o.n } : {}) } : { d: o.size[0] };")
s = sub(s, "    if (!(o.n >= 3)) doc.recipe.push({ id: String(oi + 1), op: 'solid', prim: o.kind, dims, p: c.slice(), q, name: o.name || undefined, role: o.role === 'tool' ? 'tool' : undefined, note: '' });",
 "    doc.recipe.push({ id: String(oi + 1), op: 'solid', prim: o.kind, dims, p: c.slice(), q, name: o.name || undefined, role: o.role === 'tool' ? 'tool' : undefined, ...(o.n >= 3 ? { names: { top: names.top, bottom: names.bottom, side: names.side } } : {}), note: '' });")
s = sub(s, "const usedRecipe = new Set(), solids = doc.recipe.filter(r => r.op === 'solid');",
 "const usedRecipe = new Set(), solids = doc.recipe.filter(r => r.op === 'solid' && !(r.dims.n >= 3));")
# reading: a mesh body that carries a polygon recipe becomes an object again
s = sub(s, "  for (const b of bodies) {\n    if (b.kind === 'mesh') {\n      const vmap = new Map(), pos = [], patches = new Map();",
 "  const polyR = doc.recipe.filter(r => r.op === 'solid' && r.prim === 'cyl' && r.dims.n >= 3 && r.names), polyUsed = new Set();\n"
 "  for (const b of bodies) {\n    const pr = b.kind === 'mesh' ? polyR.find(r => !polyUsed.has(r) && b.names.includes(r.names.top)) : null;\n"
 "    if (pr) {      // v78: a polygon prism — an object again, with the join and the cut kept\n"
 "      polyUsed.add(pr); for (const n of b.names) consumedPatches.add(n);\n"
 "      objects.push({ id: id++, kind: 'cyl', n: pr.dims.n, name: pr.name || '', size: [pr.dims.d, pr.dims.h], p: pr.p.slice(), q: pr.q.slice(), rot: Rot.eulerFromFrame(Rot.frameFromQuat(pr.q)),\n"
 "        edge: { rule: 'sharp', t: 2, k: 0.55, keys: [] }, names: { ...pr.names }, note: '', issues: b.issues, features: [], ...(pr.role === 'tool' ? { role: 'tool' } : {}) });\n"
 "      continue;\n    }\n    if (b.kind === 'mesh') {\n      const vmap = new Map(), pos = [], patches = new Map();")
s = sub(s, "const objRecipes = new Set(); for (const b of bodies) if (b.recipe) objRecipes.add(b.recipe);", "const objRecipes = new Set(polyUsed); for (const b of bodies) if (b.recipe) objRecipes.add(b.recipe);")
s = sub(s, "objectsSame: sameObjects(S.objects.filter(o => !(o.n >= 3)), back.objects),", "objectsSame: sameObjects(S.objects, back.objects),")
s = sub(s, "    if (b.kind === 'mesh') { b.obj = S.objects.findIndex(o => o.kind === 'cyl' && o.n >= 3 && (b.names || []).includes(nameSet(o, 'cyl').top)); return; }",
 "    if (b.kind === 'mesh') { b.obj = S.objects.findIndex(o => o.kind === 'cyl' && o.n >= 3 && (b.names || []).includes(nameSet(o, 'cyl').top)); return; }      // v78: the same link after a reload")


# ───── v78: OBJECT.COMMON <tool> <object>: the object keeps only what the tool also fills (live intersection, like OBJECT.CUT)
s = sub(s, "  const cuts = joinList().filter(j => j.kind === 'cut' && j.a === o.id); if (!cuts.length) return null;\n  if (!GZ_MF)",
 "  const cuts = joinList().filter(j => j.kind === 'cut' && j.a === o.id), coms = joinList().filter(j => j.kind === 'common' && j.a === o.id); if (!cuts.length && !coms.length) return null;\n  if (!GZ_MF)")
s = sub(s, "cuts.map(j => { const T = objById(j.b); return [T.kind, T.p, T.q, T.size, T.edge]; })", "[...cuts, ...coms].map(j => { const T = objById(j.b); return [j.kind, T.kind, T.n, T.p, T.q, T.size, T.edge]; })")
s = sub(s, "    for (const j of cuts) m = m.subtract(X.of(objById(j.b)));\n", "    for (const j of coms) m = m.intersect(X.of(objById(j.b)));\n    for (const j of cuts) m = m.subtract(X.of(objById(j.b)));\n")
s = sub(s, "joinList().some(j => j.kind === 'cut' && j.b === o0.id)) return;", "joinList().some(j => (j.kind === 'cut' || j.kind === 'common') && j.b === o0.id)) return;")
s = sub(s, "const tools = src.role === 'tool' ? [] : joinList().filter(j => j.kind === 'cut' && j.a === src.id).map(j => objById(j.b));", "const tools = src.role === 'tool' ? [] : joinList().filter(j => (j.kind === 'cut' || j.kind === 'common') && j.a === src.id).map(j => objById(j.b));")
s = sub(s, "    if (j.kind !== 'cut') continue; const a = made.get(j.a), b = made.get(j.b); if (!a && !b) continue;", "    if (j.kind !== 'cut' && j.kind !== 'common') continue; const a = made.get(j.a), b = made.get(j.b); if (!a && !b) continue;")
s = sub(s, "(cut ? keys.get(A) + ' − ' + keys.get(B) + ' (cut)' : keys.get(A) + ' × ' + keys.get(B))", "(cut ? keys.get(A) + ' − ' + keys.get(B) + ' (cut)' : j.kind === 'common' ? keys.get(A) + ' ∩ ' + keys.get(B) + ' (common)' : keys.get(A) + ' × ' + keys.get(B))")
s = sub(s, "const objUncut = (args = '') => {",
 "const comOf = (T, A) => joinList().find(j => j.kind === 'common' && j.a === A.id && j.b === T.id) || null;\n"
 "const objCommon = (args = '') => {\n"
 "  const a = args.trim().split(/\\s+/).filter(Boolean); if (a.length < 2) throw Error('keep what with which tool? OBJECT.COMMON.<TOOL>(<OBJECT>);'); objRevert(true);\n"
 "  const T = objFind(a[0]), A = objFind(a[1]); if (T === A) throw Error('common with itself?'); if (A.role === 'tool') throw Error(a[1].toUpperCase() + ' is a tool: take the common part of an object');\n"
 "  const was = comOf(T, A); if (was) return { changed: false, info: seamText(was) };\n"
 "  const j = liveCut(T, A); j.kind = 'common'; commit(); rebuild(); gzCrossings(true); return { changed: true, info: seamText(j) };\n"
 "};\n"
 "const objUncommon = (args = '') => {\n"
 "  const a = args.trim().split(/\\s+/).filter(Boolean); if (a.length < 2) throw Error('which tool, which object? OBJECT.UNCOMMON.<TOOL>(<OBJECT>);'); objRevert(true);\n"
 "  const T = objFind(a[0]), A = objFind(a[1]), j = comOf(T, A); if (!j) return { changed: false, info: 'that tool does not limit that object' };\n"
 "  S.joins = S.joins.filter(x => x !== j); if (SEAM_SEL.n === j.n) SEAM_SEL.n = null; commit(); rebuild(); gzCrossings(true); return { changed: true, info: joinKey(j) + ' removed: the object is whole again (the tool is still a tool)' };\n"
 "};\n"
 "const objUncut = (args = '') => {")
s = sub(s, "'OBJECT CUT': objCut, 'OBJECT UNCUT': objUncut,", "'OBJECT CUT': objCut, 'OBJECT UNCUT': objUncut, 'OBJECT COMMON': objCommon, 'OBJECT UNCOMMON': objUncommon,")
s = sub(s, "case 'OBJECT CUT': case 'OBJECT UNCUT': case 'OBJECT COPY':", "case 'OBJECT CUT': case 'OBJECT UNCUT': case 'OBJECT COMMON': case 'OBJECT UNCOMMON': case 'OBJECT COPY':")
s = sub(s, "'OBJECT CUT','OBJECT UNCUT',", "'OBJECT CUT','OBJECT UNCUT','OBJECT COMMON','OBJECT UNCOMMON',")

s = sub(s, "function seamText(j) {\n", "function seamText(j) {\n  if (j.kind === 'common') { const ks = new Map(objKeys().map(([k, x]) => [x, k])); return joinKey(j) + ' · ' + ks.get(objById(j.a)) + ' ∩ ' + ks.get(objById(j.b)) + ' (common) · the object keeps only what the tool also fills'; }\n")
s = sub(s, "    let r; try { r = seamGeom(j); } catch (e) { r = null; } if (!r) continue;\n    const A = objById(j.a), bi =", "    if (j.kind === 'common') continue;      // v80: the contour of a live intersection is not drawn (jagged lines over the chamfer)\n    let r; try { r = seamGeom(j); } catch (e) { r = null; } if (!r) continue;\n    const A = objById(j.a), bi =")

# ───── v81: OBJECT.THREAD.<cylinder>(M8 [length] [TOP|BOTTOM]): an external thread on a round object (live, cut at draw time), kept in the file as #@xthread
s = sub(s, "  /* v50: #@morph <a patch of the cube>", "  for (const o of state.objects || []) if (o.xthread) doc.unknown.push({ raw: `#@xthread ${Object.values(nameSet(o, o.kind))[0]} M${fmt(o.xthread.d)}x${fmt(o.xthread.P)}:${fmt(o.xthread.len)}:${o.xthread.end}`, note: '' });      // v81\n  /* v50: #@morph <a patch of the cube>")
s = sub(s, "    const lk = /^#@look\\s+(\\S+)\\s*(.*)$/.exec(r.raw); if (lk) {",
 "    const xt = /^#@xthread\\s+(\\S+)\\s+M([\\d.]+)x([\\d.]+):([\\d.]+):(top|bottom)$/.exec(r.raw); if (xt) { const ob = st.objects.find(x => x.kind === 'cyl' && Object.values(nameSet(x, 'cyl')).includes(xt[1])); if (ob) { ob.xthread = { d: +xt[2], P: +xt[3], len: +xt[4], end: xt[5] }; continue; } }\n"
 "    const lk = /^#@look\\s+(\\S+)\\s*(.*)$/.exec(r.raw); if (lk) {")
s = sub(s, "coms = joinList().filter(j => j.kind === 'common' && j.a === o.id); if (!cuts.length && !coms.length) return null;", "coms = joinList().filter(j => j.kind === 'common' && j.a === o.id); if (!cuts.length && !coms.length && !o.xthread) return null;")
s = sub(s, "const geos = cuts.map(j => seamGeom(j)), ck = JSON.stringify([o.kind, o.p, o.q, o.size, o.edge,", "const geos = cuts.map(j => seamGeom(j)), ck = JSON.stringify([o.kind, o.p, o.q, o.size, o.edge, o.xthread || null,")
s = sub(s, "    for (const j of coms) m = m.intersect(X.of(objById(j.b)));\n", "    for (const j of coms) m = m.intersect(X.of(objById(j.b)));\n    if (o.xthread) m = m.subtract(extGroove(o, X));      // v81: the external thread\n")
s = sub(s, "const CUT_CACHE = new Map(); let CUT_LOADING = false;",
 "const CUT_CACHE = new Map(); let CUT_LOADING = false;\n"
 "/* v81: an external thread: the groove (60° flanks, crest flat P/8, root flat P/4, depth 5/8 H) swept along a right-hand helix from one end of the cylinder */\n"
 "function extGroove(o, X) {\n"
 "  const t = o.xthread, P = t.P, R = o.size[0] / 2, H = o.size[1], rRoot = R - 0.625 * 0.8660254 * P, rOut = R + 0.02 * P, hw = 0.4375 * P + 0.02 * P * Math.tan(Math.PI / 6);\n"
 "  const q = new THREE.Quaternion(...(o.q || Rot.quatFromEuler(o.rot || [0, 0, 0]))), z = new THREE.Vector3(0, 0, 1).applyQuaternion(q).toArray(), bottom = t.end !== 'top';\n"
 "  const u = bottom ? z : V3.mul(z, -1), E = V3.add(o.p, V3.mul(u, -H / 2)), sec = [[rRoot, -P / 8], [rRoot, P / 8], [rOut, hw], [rOut, -hw]];\n"
 "  const w = V3.norm(Math.abs(u[2]) < 0.9 ? V3.cross(u, [0, 0, 1]) : V3.cross(u, [1, 0, 0])), v = V3.cross(u, w);\n"
 "  const s0 = -P, s1 = Math.min(t.len, H), seg = 48, n = Math.ceil((s1 - s0) / P * seg), pos = [], tri = [], K = sec.length;\n"
 "  for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, th = (s - s0) / P * 2 * Math.PI, dir = V3.add(V3.mul(w, Math.cos(th)), V3.mul(v, Math.sin(th)));\n"
 "    for (const [r, dz] of sec) pos.push(...V3.add(V3.add(E, V3.mul(u, s + dz)), V3.mul(dir, r))); }\n"
 "  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, c = a + K, d = b + K; tri.push(a, c, b, b, c, d); }\n"
 "  tri.push(0, 1, 2, 0, 2, 3); const e = n * K; tri.push(e, e + 2, e + 1, e, e + 3, e + 2);\n"
 "  let vol = 0; for (let i = 0; i < tri.length; i += 3) { const p = k => pos.slice(3 * tri[k], 3 * tri[k] + 3); vol += V3.dot(p(i), V3.cross(p(i + 1), p(i + 2))); }\n"
 "  if (vol < 0) for (let i = 0; i < tri.length; i += 3) { const x = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = x; }\n"
 "  return X.solid(pos, tri);\n"
 "}\n"
 "const objThread = (args = '') => {\n"
 "  const a = args.trim().split(/\\s+/).filter(Boolean); if (a.length < 2) throw Error('thread which round object? OBJECT.THREAD.<CYLINDER>(M8 [length] [TOP|BOTTOM]);'); objRevert(true);\n"
 "  const o = objFind(a[0]); if (o.kind !== 'cyl' || o.n >= 3) throw Error(a[0].toUpperCase() + ' is not a round cylinder: an external thread needs one');\n"
 "  if (/^(NONE|OFF|NO)$/i.test(a[1])) { if (!o.xthread) return { changed: false, info: 'no thread' }; delete o.xthread; commit(); rebuild(); return { changed: true, info: 'thread removed' }; }\n"
 "  const m = /^M(\\d+(?:\\.\\d+)?)(?:[X×](\\d+(?:\\.\\d+)?))?$/i.exec(a[1]); if (!m) throw Error('thread? M6, M8×1 … (ISO metric)');\n"
 "  const d = +m[1], coarse = ISO_COARSE[d]; if (!coarse) throw Error('M' + m[1] + '? ISO metric: ' + Object.keys(ISO_COARSE).map(Number).sort((x, y) => x - y).map(x => 'M' + x).join(' '));\n"
 "  const P = m[2] ? +m[2] : coarse; if (P !== coarse && !(ISO_FINE[d] || []).includes(P)) throw Error('pitch ' + P + ' is not ISO for M' + d);\n"
 "  let len = o.size[1], end = 'bottom'; for (const w of a.slice(2)) { if (/^top$/i.test(w)) end = 'top'; else if (/^bottom$/i.test(w)) end = 'bottom'; else if (Number.isFinite(+w) && +w > 0) len = +w; else throw Error('length (mm), TOP or BOTTOM'); }\n"
 "  if (Math.abs(o.size[0] - d) > 0.5 * P) throw Error('the cylinder is Ø' + fmt(o.size[0]) + ': M' + fmt(d) + ' needs about Ø' + fmt(d));\n"
 "  len = Math.min(len, o.size[1]); o.xthread = { d, P, len: Math.round(len * 1000) / 1000, end }; commit(); rebuild();\n"
 "  return { changed: true, info: objKey(o) + ' · external thread M' + fmt(d) + (P !== coarse ? '×' + fmt(P) : '') + ', ' + fmt(o.xthread.len) + ' mm from the ' + end + ' end, right-hand' };\n"
 "};\n"
 )
s = sub(s, "'OBJECT COMMON': objCommon, 'OBJECT UNCOMMON': objUncommon,", "'OBJECT COMMON': objCommon, 'OBJECT UNCOMMON': objUncommon, 'OBJECT THREAD': objThread,")
s = sub(s, "case 'OBJECT COMMON': case 'OBJECT UNCOMMON': case 'OBJECT COPY':", "case 'OBJECT COMMON': case 'OBJECT UNCOMMON': case 'OBJECT THREAD': case 'OBJECT COPY':")
s = sub(s, "'OBJECT COMMON','OBJECT UNCOMMON',", "'OBJECT COMMON','OBJECT UNCOMMON','OBJECT THREAD',")

s = sub(s, "case 'bool': case 'part': case 'join': case 'morph': case 'look': keep(doc.unknown);", "case 'bool': case 'part': case 'join': case 'morph': case 'look': case 'xthread': keep(doc.unknown);")
open(os.path.join(here, '..', 'Snark_editor_81.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_81.html', len(s), 'bytes')
