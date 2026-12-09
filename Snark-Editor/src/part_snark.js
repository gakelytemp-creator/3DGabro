/* ═══════════ v84: the fastener generator makes Snark ═══════════
   A part is no longer a mesh: it is written straight as Snark objects and their joins (the numbers from the standards table),
   all at once — one rebuild, one collision check, one step in the history (before: ~15 commands, ~15 rebuilds).
     bolt ISO4017  = hexagonal prism (head) ∩ 30° chamfer cone (tool), joined with a cylinder (shank, chamfered tip, external thread)
     bolt ISO4762  = cylinder (head, top edge chamfered) − hexagonal prism (the socket, tool), joined with the shank
     nut  ISO4032  = hexagonal prism ∩ 30° cones on both faces − the tap drill, with a real internal thread and countersinks
     washer ISO7089 = cylinder − cylinder (the hole)
     washer DIN127B = the same ring, s thick, with a slit (a box tool). (The real spring washer is twisted: not yet.)
     rod  DIN975   = cylinder, both ends chamfered, external thread over the whole length
   The objects of one part are named <part> and <part>_head, _shank, _chamfer, _drill, _socket, _hole, _slit; the #@fastener line
   <part> keeps what the part is (kind, standard, size, length), so PART.LIST, PART.REPLACE, PART.FIT and FLY work on it.
   Threads are right-hand only (left-hand: the old mesh form, MESH). PART.…(…, MESH) still gives the old mesh. */
const PART_SUFFIX = ['', '_head', '_shank', '_chamfer', '_drill', '_socket', '_hole', '_slit'];
const partObjs = N => S.objects.filter(o => o.name && PART_SUFFIX.some(sf => o.name === N + sf));
const partList = () => {
  const out = [];
  for (const r of S.foreign.unknown || []) { const m = FAST.metaParse(r.raw); if (!m) continue;
    const fb = (S.foreign.bodies || []).find(b => b.patches.some(pt => pt.name === m.patch)); if (fb) { out.push({ meta: m, fb, raw: r }); continue; }
    const objs = partObjs(m.patch); if (objs.length) out.push({ meta: m, objs, raw: r, snark: true }); }
  return out;
};
const partNames = () => { const s = new Set(); for (const p of partList()) if (p.snark) for (const o of p.objs) s.add(o); return s; };      // the objects that belong to a part
const partBodies = p => { const own = p.snark ? new Set(p.objs) : null, out = []; PIPE.rec.bodies.forEach((b, i) => { const ow = ownerOf(b); if (p.snark ? own.has(ow) : ow === p.fb) out.push(i); }); return out; };
const partBodiesOf = patch => { const p = partList().find(q => q.meta.patch === patch); return p ? partBodies(p) : []; };
function partBox(p) {
  if (!p.snark) return fbBox(p.fb);
  const B = new THREE.Box3(); for (const bi of partBodies(p)) { const ow = ownerOf(PIPE.rec.bodies[bi]); if (ow && ow.role === 'tool') continue; B.union(gzBox(bi, null)); }
  if (B.isEmpty()) throw Error('the part is not drawn'); return { lo: B.min.toArray(), hi: B.max.toArray() };
}
/* the numbers of one part → its objects (role suffix, kind, size, place, edges, …) and joins (by the index in that list) */
function partData(kind, std, r, l, at) {
  const [x, y, z0] = at, CH = FAST.STD.chamfer(), tanA = Math.tan(CH.angle_deg * Math.PI / 180), e = r.s ? r.s / Math.cos(Math.PI / 6) : 0;
  const sharp = () => ({ rule: 'sharp', t: 2, k: 0.55, keys: [] }), cham = (t, keys, t2 = t) => ({ rule: 'chamfer', t: +t.toFixed(6), k: 0.55, keys, t2: +t2.toFixed(6) });
  const O = (sf, kind2, size, z, more = {}) => ({ sf, kind: kind2, size: size.map(v => +(+v).toFixed(6)), p: [x, y, +z.toFixed(6)], rot: [0, 0, 0], q: [0, 0, 0, 1], edge: sharp(), features: [], ...more });
  const objs = [], joins = [], J = (a, b, more = {}) => joins.push({ a, b, edge: { rule: 'sharp' }, ...more });
  const tip = Math.min(r.P * 0.75, r.d * 0.2);
  const shank = len => O('_shank', 'cyl', [r.d, len], z0 + len / 2, { edge: cham(tip, ['bottom']), xthread: { d: r.d, P: r.P, len: +l.toFixed(3), end: 'bottom' } });
  const cone30 = (h, zc, keys) => { const Rt = e / 2 + 0.2, ca = Rt - CH.dw_factor * r.s / 2; return O('_chamfer', 'cyl', [2 * Rt, h], zc, { edge: cham(ca, keys, ca * tanA), role: 'tool' }); };
  if (kind === 'bolt' && std === 'ISO4017') {
    objs.push(O('_head', 'cyl', [e, r.k], z0 + l + r.k / 2, { n: 6 }), shank(l + r.k / 2), cone30(r.k + 2, z0 + l + r.k / 2 - 1, ['top']));
    J(0, 1); J(0, 2, { kind: 'common' });
  } else if (kind === 'bolt' && std === 'ISO4762') {
    const c = Math.max(0.04 * r.dk, 0.2), t = Math.max(0.5 * r.k, 1);
    objs.push(O('_head', 'cyl', [r.dk, r.k], z0 + l + r.k / 2, { edge: cham(c, ['top']) }), shank(l + r.k / 2), O('_socket', 'cyl', [r.s / Math.cos(Math.PI / 6), t + 1], z0 + l + r.k - t + (t + 1) / 2, { n: 6, role: 'tool' }));
    J(0, 1); J(0, 2, { kind: 'cut' });
  } else if (kind === 'nut') {
    const cs = +((r.d * CH.hole_countersink_factor - (r.d - r.P)) / 2).toFixed(3), csE = { rule: 'chamfer', t: cs, k: 0.55 };
    objs.push(O('', 'cyl', [e, r.m], z0 + r.m / 2, { n: 6 }), O('_drill', 'cyl', [r.d - r.P, r.m + 4], z0 + r.m / 2, { role: 'tool' }), cone30(r.m, z0 + r.m / 2, ['top', 'bottom']));
    J(0, 1, { kind: 'cut', thread: { d: r.d, P: r.P, depth: r.m, cls: '6H' }, parts: { 1: { edge: { ...csE }, auto: true }, 2: { edge: { ...csE } } } }); J(0, 2, { kind: 'common' });
  } else if (kind === 'washer' && std === 'ISO7089') {
    objs.push(O('', 'cyl', [r.d2, r.h], z0 + r.h / 2), O('_hole', 'cyl', [r.d1, r.h + 4], z0 + r.h / 2, { role: 'tool' }));
    J(0, 1, { kind: 'cut' });
  } else if (kind === 'washer' && std === 'DIN127B') {
    const w = (r.d2 - r.d1) / 2, slit = Math.max(0.5, r.s / 2);
    objs.push(O('', 'cyl', [r.d2, r.s], z0 + r.s / 2), O('_hole', 'cyl', [r.d1, r.s + 4], z0 + r.s / 2, { role: 'tool' }),
      { ...O('_slit', 'box', [w + 2, slit, r.s + 4], z0 + r.s / 2, { role: 'tool' }), p: [+(x + (r.d1 + r.d2) / 4).toFixed(6), y, +(z0 + r.s / 2).toFixed(6)] });
    J(0, 1, { kind: 'cut' }); J(0, 2, { kind: 'cut' });
  } else if (kind === 'rod') {
    objs.push(O('', 'cyl', [r.d, l], z0 + l / 2, { edge: cham(tip, ['top', 'bottom']), xthread: { d: r.d, P: r.P, len: +l.toFixed(3), end: 'bottom' } }));
  } else throw Error('no Snark form for ' + kind + ' ' + std);
  return { objs, joins };
}
/* the part as it will stand: [width, height] for a free place on the floor */
const partExpect = (kind, std, r, l) => kind === 'bolt' ? [Math.max(r.dk || 0, r.s ? r.s / Math.cos(Math.PI / 6) : 0), l + r.k] : kind === 'nut' ? [r.s / Math.cos(Math.PI / 6), r.m] : kind === 'rod' ? [r.d, l] : std === 'DIN127B' ? [r.d2, r.s] : [r.d2, r.h];
function partStamp(kind, a, at) {
  if (!a.size) throw Error('size? M3 … M24');
  const std = (a.std || FAST.KINDS[kind].defStd).toUpperCase(); if (!FAST.KINDS[kind].std.includes(std)) throw Error(kind + ': ' + FAST.KINDS[kind].std.join(' or '));
  if ((a.hand || 'R').toUpperCase() === 'L') throw Error('left-hand: the Snark threads are right-hand only for now — add MESH for the old mesh form with a left-hand thread');
  const r = FAST.STD.get(std, a.size), l = kind === 'bolt' || kind === 'rod' ? a.nums[0] : null;
  if (kind === 'bolt' && !(l > 0)) throw Error('length? e.g. PART.BOLT(' + std + ', ' + r.size + ', 40)');
  if (kind === 'rod' && !(l > 0)) throw Error('length? e.g. PART.ROD(' + r.size + ', 100) — a Snark rod is made to the length asked');
  const ex = partExpect(kind, std, r, l), pos = at || a.at || [partSpot(ex[0], ex[1]), 0, 0];
  const base = `${std}_${r.size}` + (l ? 'x' + l : ''), taken = new Set(S.objects.map(o => o.name).filter(Boolean)); let N = base;
  for (let k = 2; PART_SUFFIX.some(sf => taken.has(N + sf)); k++) N = base + '_' + k;      // the second M8×35 bolt is ISO4017_M8x35_2
  const D = partData(kind, std, r, l, pos), meta = { kind, std, size: r.size, l, hand: 'R', P: r.P, verified: r.verified ? 1 : 0 };
  const was = { objects: S.objects.slice(), joins: (S.joins || []).slice(), nextId: S.nextId, nextSeam: S.nextSeam, unknown: (S.foreign.unknown || []).slice(), sel: SEL };
  S.joins = S.joins || []; S.nextSeam = S.nextSeam || 1;
  const made = D.objs.map(({ sf, ...o }) => { const c = { id: S.nextId++, ...o, name: N + sf }; S.objects.push(c); return c; });
  for (const j of D.joins) S.joins.push({ n: S.nextSeam++, ...j, a: made[j.a].id, b: made[j.b].id });
  S.foreign.unknown = [...(S.foreign.unknown || []), { raw: FAST.metaText(N, meta), note: '' }];
  SEL = made[0].id; SELF = -1; SELX.clear(); SELFX.clear(); rebuild();      // taken before it is drawn: it is drawn taken
  // it may not cross another body; it may cross another part (a bolt in a nut: the threads go into each other)
  const parts = partNames(), keys = new Map(objKeys().map(([k, o]) => [k, o])), hit = new Set();
  for (const o of made) if (o.role !== 'tool') for (const h of objCollisions(o)) { const ob = keys.get(h); if (!(ob && parts.has(ob))) hit.add(h); }
  if (hit.size) { Object.assign(S, { objects: was.objects, joins: was.joins, nextId: was.nextId, nextSeam: was.nextSeam }); S.foreign.unknown = was.unknown; SEL = was.sel; rebuild(); return { changed: false, collision: [...hit] }; }
  commit();
  if (a.fly) partFly(N, { dz: a.fly, x: pos[0], y: pos[1], fall: a.flags.includes('FALL'), spin: (a.spin || 0) * Math.PI / 180 });
  const what = { bolt: std === 'ISO4762' ? 'round head − hexagon socket, joined with the shank (external thread)' : 'hexagonal head ∩ 30° chamfer, joined with the shank (external thread)',
    nut: 'hexagonal prism ∩ 30° chamfers − tap drill, internal thread, countersinks', washer: std === 'DIN127B' ? 'ring with a slit (not twisted)' : 'ring', rod: 'cylinder with external thread' }[kind];
  return { changed: true, key: N, patch: N, P: { meta }, info: `${N}: ${what} · ${r.size}${l ? ' × ' + l : ''}, P ${r.P} · Snark objects: ${made.map(o => objKey(o)).join(', ')}` + (r.verified ? '' : ' · its table is not verified') };
}
/* MESH: the old form (a stored mesh); everything else is Snark */
const partOne = kind => args => { const a = partArgs(partTokens(args));
  if (!a.flags.includes('MESH')) return partStamp(kind, a);
  const r = partAdd(kind, a); const m = r.P.meta;
  return { changed: true, key: r.patch, info: `${r.patch} · ${m.std} ${m.size}${m.l ? ' × ' + m.l : ''} · thread ${m.hand === 'L' ? 'left' : 'right'}, P ${m.P} · a stored mesh (MESH)` + partNote(r.P) }; };
