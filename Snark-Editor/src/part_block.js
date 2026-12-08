/* ═══════════ v81: PART — standard fasteners ═══════════
   STD (the numbers of the standards) and GEN (geometry from plain numbers) are two separate things; PART glues them:
   PART.BOLT(ISO4017, M8, 40) asks the standard for the numbers and hands them to the generator, which returns a closed
   mesh. Every part carries a #@fastener line (kind, standard, size, length, hand) in the file: that is what lets
   PART.REPLACE change the length and PART.FIT choose it. */
const FAST = makeFasteners(FAST_DATA);
const partTokens = args => String(args || '').trim().split(/[\s,]+/).filter(Boolean);
function partArgs(toks) {
  const o = { nums: [], flags: [] };
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i].toUpperCase();
    if (t === 'AT') { o.at = toks.slice(i + 1, i + 4).map(Number); i += 3; if (o.at.length !== 3 || o.at.some(x => !Number.isFinite(x))) throw Error('AT x y z (mm)'); }
    else if (/^(ISO|DIN)\w+$/.test(t)) o.std = t;
    else if (/^M\d+(\.\d+)?$/.test(t)) o.size = t;
    else if (t === 'SPIN') { o.spin = Number(toks[i + 1]); i++; if (!Number.isFinite(o.spin)) throw Error('SPIN degrees'); }
    else if (t === 'FLY') { o.fly = Number(toks[i + 1]); i++; if (!Number.isFinite(o.fly)) throw Error('FLY dz (mm, + from above, − from below)'); }
    else if (t === 'L' || t === 'R') o.hand = t;
    else if (Number.isFinite(+t)) o.nums.push(+t);
    else o.flags.push(t);
  }
  return o;
}
const partList = () => {
  const out = [];
  for (const r of S.foreign.unknown || []) { const m = FAST.metaParse(r.raw); if (!m) continue; const fb = (S.foreign.bodies || []).find(b => b.patches.some(pt => pt.name === m.patch)); if (fb) out.push({ meta: m, fb, raw: r }); }
  return out;
};
function partFind(key) {
  const K = String(key || '').toUpperCase(), L = partList();
  const x = L.find(p => p.meta.patch.toUpperCase() === K) || L.find(p => p.meta.patch.toUpperCase().startsWith(K));
  if (!x) throw Error('no such part: ' + (key || '(name missing)') + ' — PART.LIST');
  return x;
}
function fbBox(fb) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < fb.pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], fb.pos[i + a]); hi[a] = Math.max(hi[a], fb.pos[i + a]); } return { lo, hi }; }
/* the first free place on the floor, stepping along +X past what is there (as OBJECT.ADD does) */
function partSpot(w, h) {
  let x = 0; const GAP = 5, hx = w / 2;
  for (let guard = 0; guard < 200; guard++) {
    const mine = new THREE.Box3(new THREE.Vector3(x - hx - GAP + 0.01, -hx - GAP + 0.01, 0.01), new THREE.Vector3(x + hx + GAP - 0.01, hx + GAP - 0.01, h)); let moved = false;
    for (let bj = 0; bj < PIPE.rec.bodies.length; bj++) { const B = gzBox(bj, null); if (B.isEmpty() || !B.intersectsBox(mine) || B.max.z <= 1e-6 && B.min.z >= -1e-6) continue; x = Math.ceil(B.max.x + GAP + hx); moved = true; break; }
    if (!moved) break;
  }
  return x;
}
const partNote = P => P.meta.verified ? '' : ' · its table in fasteners_std_v2.json is not verified against the standard yet';
function partAdd(kind, a, at) {
  if (!a.size) throw Error('size? M3 … M24');
  const l = kind === 'bolt' || kind === 'rod' ? a.nums[0] : null;
  if (kind === 'bolt' && !(l > 0)) throw Error('length? e.g. PART.BOLT(ISO4017, ' + a.size + ', 40)');
  const P = FAST.part(kind, a.std, a.size, l, a.hand);
  const empty = !S.objects.length && !(S.foreign.bodies || []).length;
  const [x, y, z] = at || a.at || [partSpot(P.expect[0], P.expect[1]), 0, 0];
  const had = new Set(partList().map(p => p.meta.patch));      // addToScene reloads the text: the body objects are all new afterwards, the patch names are not
  addToScene(onePatchOneBody(FAST.toObj(P.name, P.mesh, x, y, z)), empty, nm => FAST.metaText(nm.get(P.name) || P.name, P.meta));
  const made = partList().find(p => !had.has(p.meta.patch));      // the NEW body (by name the first of the same size was found: it fell again)
  renderChips(); evaluateAndDraw();
  if (a.fly && made) partFly(made.meta.patch, { dz: a.fly, x, y, fall: a.flags.includes('FALL'), spin: (a.spin || 0) * Math.PI / 180 });
  return { P, patch: made ? made.meta.patch : P.name };
}
/* FLY dz [FALL] [SPIN deg]: a look only (the part is already where it belongs in the data).
   It comes in from dz mm away in 0.6 s: slowing down (rising), or FALL = speeding up like something dropped;
   then SPIN turns it about its own axis (x, y) for 0.8 s, slowing down: a nut being tightened.
   Every frame the meshes of the body are looked up again, so a rebuild (the next part being added) does not stop it. */
const FLYING = [];
function flyTick(now = performance.now()) {
  for (let i = FLYING.length - 1; i >= 0; i--) {
    const f = FLYING[i], t = now - f.t0, ms = f.fall ? 600 : 600, sp = f.spin ? 800 : 0, done = t >= ms + sp;
    let dz = 0, ang = 0;
    if (!done) {
      if (t < ms) { const u = t / ms; dz = f.dz * (f.fall ? 1 - u * u : Math.pow(1 - u, 3)); }
      else { const w = (t - ms) / sp; ang = f.spin * (1 - Math.pow(1 - w, 2)); }
    }
    const c = Math.cos(ang), n = Math.sin(ang);
    const fbNow = (S.foreign.bodies || []).find(b => b.patches.some(pt => pt.name === f.patch)), bi = fbNow ? PIPE.rec.bodies.findIndex(b => ownerOf(b) === fbNow) : -1;      // by the patch name: the body objects are renewed when the next part is added      // userData.body is the index in PIPE.rec.bodies (not in S.foreign.bodies): found again each frame
    for (const m of bodyGroup.children) if (bi >= 0 && m.isMesh && m.userData.body === bi) {
      m.rotation.set(0, 0, ang); m.position.set(f.x - (f.x * c - f.y * n), f.y - (f.x * n + f.y * c), dz); m.updateMatrix();
    }
    if (done) FLYING.splice(i, 1);
  }
}
function partFly(patch, f) {
  FLYING.push({ patch, t0: performance.now(), ...f }); flyTick();
  if (FLYING.length === 1) { const loop = () => { flyTick(); if (FLYING.length) requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
function partRemove(p) {
  const gone = new Set(p.fb.patches.map(pt => pt.name)), i = S.foreign.bodies.indexOf(p.fb); if (i >= 0) S.foreign.bodies.splice(i, 1);
  S.foreign.seams = (S.foreign.seams || []).filter(s => { const tk = (s.raw || '').split(/\s+/); return !gone.has(tk[1]) && !gone.has(tk[2]); });
  S.foreign.unknown = (S.foreign.unknown || []).filter(r => r !== p.raw); SELF = -1; commit(); rebuild();
}
/* the part as it stands: its axis point and the z of its underside (heads stay put when the length changes) */
function partFrame(p) {
  const m = p.meta, bb = fbBox(p.fb), old = FAST.part(m.kind, m.std, m.size, m.l, m.hand);
  if (Math.abs((bb.hi[2] - bb.lo[2]) - old.expect[1]) > 0.05 + 0.002 * old.expect[1]) throw Error('this part was turned or changed: PART.REPLACE and PART.FIT work on parts standing on their axis (Z) — place it anew with PART.' + m.kind.toUpperCase());
  return { cx: (bb.lo[0] + bb.hi[0]) / 2, cy: (bb.lo[1] + bb.hi[1]) / 2, zLow: bb.lo[2], zUnder: m.kind === 'bolt' ? bb.lo[2] + m.l : null };
}
function partReplace(args) {
  const toks = partTokens(args), p = partFind(toks[0]), a = partArgs(toks.slice(1)), m = p.meta;
  const next = { std: a.std || m.std, size: a.size || m.size, hand: a.hand || m.hand, nums: [a.nums[0] != null ? a.nums[0] : m.l] };
  const F = partFrame(p), kind = m.kind;
  const nl = next.nums[0], z0 = kind === 'bolt' ? F.zUnder - nl : F.zLow;
  partRemove(p);
  const r = partAdd(kind, next, [F.cx, F.cy, z0]);
  return { changed: true, info: `${m.patch} → ${r.patch}` + (kind === 'bolt' ? ` · ${next.size} × ${nl}` : '') + partNote(r.P) + ' · two steps in the history: UNDO(2)' };
}
/* PART.FIT: what the bolt goes through, measured along its axis → the standard length that is enough */
function partFit(args) {
  const toks = partTokens(args), p = partFind(toks[0]), a = partArgs(toks.slice(1)), m = p.meta;
  if (m.kind !== 'bolt') throw Error('PART.FIT is for bolts');
  const F = partFrame(p), r = FAST.STD.get(m.std, m.size), bi = PIPE.rec.bodies.findIndex(b => ownerOf(b) === p.fb);
  const meshes = bodyGroup.children.filter(x => x.isMesh && x.userData.body !== bi && x.userData.body !== undefined);
  if (!meshes.length) throw Error('nothing else in the scene');
  const rho = Math.max(r.d * 0.8, r.d / 2 + 2.5), top = Math.max(...meshes.map(x => { x.geometry.boundingBox || x.geometry.computeBoundingBox(); return x.geometry.boundingBox.max.z; })) + 50;
  const saved = []; for (const x of meshes) { x.updateWorldMatrix(true, false); for (const mt of [].concat(x.material)) { saved.push([mt, mt.side]); mt.side = THREE.DoubleSide; } }
  const grips = [], tops = [], rc = new THREE.Raycaster();
  try {
    for (let k = 0; k < 8; k++) {
      const th = k * Math.PI / 4; rc.set(new THREE.Vector3(F.cx + rho * Math.cos(th), F.cy + rho * Math.sin(th), top), new THREE.Vector3(0, 0, -1)); rc.far = 2 * top + 1000;
      const hs = rc.intersectObjects(meshes, false).sort((u, v) => v.point.z - u.point.z), zs = hs.filter((h, i) => !hs.slice(0, i).some(g => g.object === h.object && Math.abs(g.point.z - h.point.z) < 1e-4)).map(h => h.point.z);   // a ray through a triangle edge hits twice: that counts once (but two bodies touching at one z stay two)
      if (zs.length < 2 || zs.length % 2) continue;
      const iv = []; for (let i = 0; i + 1 < zs.length; i += 2) iv.push([zs[i + 1], zs[i]]);           // [bottom, top], highest first
      let c = iv.find(v => v[1] <= F.zUnder + 0.5 && v[1] > F.zUnder - 60); if (!c) continue;
      let bot = c[0], tp = c[1]; for (const v of iv) if (v[1] < tp - 1e-6 && v[1] >= bot - 0.5 && v[0] < bot) bot = v[0];
      grips.push(tp - bot); tops.push(tp);
    }
  } finally { for (const [mt, s] of saved) mt.side = s; }
  if (grips.length < 4) throw Error('no stack of material under the head along the bolt axis — put the bolt through the plates first (head on top) (' + grips.length + '/8 rays found a stack)');
  grips.sort((u, v) => u - v); const grip = grips[grips.length >> 1], spread = grips[grips.length - 1] - grips[0], off = F.zUnder - tops.sort((u, v) => u - v)[tops.length >> 1];
  const nut = FAST.STD.get('ISO4032', m.size), wsh = FAST.STD.get('ISO7089', m.size), wn = a.flags.includes('WASHERS') ? 2 : a.flags.includes('WASHER') ? 1 : 0;
  const need = grip + wn * wsh.h + nut.m + 2 * r.P, std = FAST.STD.nearestLength(need);
  const info = `grip ${grip.toFixed(1)}` + (wn ? ` + ${wn} washer ${(wn * wsh.h).toFixed(1)}` : '') + ` + nut ${nut.m} + 2 pitches ${(2 * r.P).toFixed(1)} = ${need.toFixed(1)} → standard length ${std} (now ${m.l})`
    + (spread > 0.3 ? ` · the stack differs by ${spread.toFixed(1)} mm between the rays` : '') + (Math.abs(off) > 0.5 ? ` · the head is ${off.toFixed(1)} mm off the stack` : '');
  if (!a.flags.includes('APPLY')) return { changed: false, info: info + ' · PART.FIT(' + m.patch + ', APPLY) puts it in' };
  const rr = partReplace(m.patch + ' ' + std); return { changed: true, info: info + ' · ' + rr.info };
}
/* v81: the same parts made of Snark objects (SNARK flag): a bolt = a hexagonal prism (the head) joined with a cylinder (the shank, its tip chamfered);
   a nut = a hexagonal prism with a cylinder (the tap drill) cut out of it and a real helical thread (HOLE.THREAD). They are bodies of the editor
   itself: movable, cut-able, saved as objects. (The head has no 30° chamfer yet, the bolt no external thread.) */
function partSnark(kind, a) {
  if (!a.size) throw Error('size? M3 … M24');
  const C = (cmd, args) => window.SNARK.commands[cmd](args), ok = (r, what) => { if (r && r.collision) throw Error(what + ': it would cross another object'); return r; };
  const std = (a.std || (kind === 'bolt' ? 'ISO4017' : 'ISO4032')).toUpperCase(), r = FAST.STD.get(std, a.size), e = r.s / Math.cos(Math.PI / 6), CH = FAST.STD.chamfer(), tanA = Math.tan(CH.angle_deg * Math.PI / 180);
  const nm = (k, name) => C('OBJECT RENAME', k + ' ' + name);
  const keyOf = o => objKey(o);
  if (kind === 'bolt') {
    if (std === 'ISO4762') throw Error('the Snark form of the socket head screw is not made yet: ISO4017 (hexagonal head)');
    const l = a.nums[0]; if (!(l > 0)) throw Error('length? e.g. PART.BOLT(ISO4017, ' + a.size + ', 40, SNARK)');
    const head = C('OBJECT ADD', `CYLINDER ${e} ${r.k} 6`).key, shank = C('OBJECT ADD', `CYLINDER ${r.d} ${l + r.k / 2}`).key;
    const x = a.at ? a.at[0] : objFind(head).p[0], y = a.at ? a.at[1] : 0, z0 = a.at ? a.at[2] : 0, c = Math.min(r.P * 0.75, r.d * 0.2);
    C('OBJECT EDGE', `${shank} CHAMFER ${c} ${c} BOTTOM`);
    C('OBJECT JOIN', `${head} ${shank}`);           // joined first: only then may the two stand across each other
    // the chamfer of the head: the hexagonal prism ∩ a round tool whose top edge is a 30° cone, from the flats (s/2) outwards
    const Rt = e / 2 + 0.2, ca = Rt - CH.dw_factor * r.s / 2, cb = ca * tanA, tool = C('OBJECT ADD', `CYLINDER ${2 * Rt} ${r.k + 2}`).key;
    C('OBJECT EDGE', `${tool} CHAMFER ${ca} ${cb} TOP`); C('OBJECT CONDITION', `TOOL ${tool}`);
    ok(C('OBJECT PLACE', `${shank} ${x} ${y} ${z0 + (l + r.k / 2) / 2}`), 'the shank'); ok(C('OBJECT PLACE', `${head} ${x} ${y} ${z0 + l + r.k / 2}`), 'the head');
    ok(C('OBJECT PLACE', `${tool} ${x} ${y} ${z0 + l + r.k / 2 - 1}`), 'the chamfer tool'); C('OBJECT COMMON', `${tool} ${head}`);
    C('OBJECT THREAD', `${shank} ${r.size} ${l} BOTTOM`);      // v81: the external thread, over the whole length under the head
    const name = `${std}_${r.size}x${l}`; nm(tool, name + '_chamfer'); nm(shank, name + '_shank'); nm(head, name + '_head');
    return { changed: true, key: name, info: `${name}: head ${objKey(objFind(head))} (30° chamfer) + shank ${objKey(objFind(shank))} (joined, external thread ${r.size}, right-hand) · ${r.size} × ${l}` + (r.verified ? '' : ' · its table is not verified') };
  }
  if (kind === 'nut') {
    const nut = C('OBJECT ADD', `CYLINDER ${e} ${r.m} 6`).key, drill = C('OBJECT ADD', `CYLINDER ${r.d - r.P} ${r.m + 4}`).key;
    const x = a.at ? a.at[0] : objFind(nut).p[0], y = a.at ? a.at[1] : 0, z0 = a.at ? a.at[2] : 0;
    C('OBJECT EDGE', `${drill} SHARP`); C('OBJECT CONDITION', `TOOL ${drill}`);
    ok(C('OBJECT PLACE', `${nut} ${x} ${y} ${z0 + r.m / 2}`), 'the nut'); ok(C('OBJECT PLACE', `${drill} ${x} ${y} ${z0 + r.m / 2}`), 'the drill');
    C('OBJECT CUT', `${drill} ${nut}`);
    const seam = window.SNARK.objects.seams().map(s => s.key).filter(k => /^SEAM_\d+$/.test(k)).pop(); C('HOLE THREAD', `${seam} ${r.size}`);
    const cs = +((r.d * CH.hole_countersink_factor - (r.d - r.P)) / 2).toFixed(3); for (const k of [1, 2]) C('SEAM EDGE', `${seam}_${k} CHAMFER ${cs}`);      // v81: a countersink down to the thread on both faces
    const Rt = e / 2 + 0.2, ca = Rt - CH.dw_factor * r.s / 2, cb = ca * tanA, tool = C('OBJECT ADD', `CYLINDER ${2 * Rt} ${r.m}`).key;   // both faces: a 30° cone
    C('OBJECT EDGE', `${tool} CHAMFER ${ca} ${cb} TOP BOTTOM`); C('OBJECT CONDITION', `TOOL ${tool}`);
    ok(C('OBJECT PLACE', `${tool} ${x} ${y} ${z0 + r.m / 2}`), 'the chamfer tool'); C('OBJECT COMMON', `${tool} ${nut}`);
    const name = `${std}_${r.size}`; nm(tool, name + '_chamfer'); nm(nut, name);
    return { changed: true, key: name, info: `${name}: hexagonal prism ∩ 30° chamfer cone (${tool}) − Ø${+(r.d - r.P).toFixed(3)} drill (${drill}) · thread ${r.size} (${seam})` + (r.verified ? '' : ' · its table is not verified') };
  }
  throw Error('SNARK form: PART.BOLT and PART.NUT (washers and rods are meshes for now)');
}
const partOne = kind => args => { const a = partArgs(partTokens(args)); const std0 = (a.std || (kind === 'bolt' ? 'ISO4017' : kind === 'nut' ? 'ISO4032' : '')).toUpperCase();
  if (a.flags.includes('SNARK') || (!a.flags.includes('MESH') && !a.fly && (kind === 'bolt' && std0 === 'ISO4017' || kind === 'nut' && std0 === 'ISO4032'))) return partSnark(kind, a);      // v81: the hex bolt and the nut are Snark objects by default (MESH = the old mesh form)
   const r = partAdd(kind, a); const m = r.P.meta;
  return { changed: true, key: r.patch, info: `${r.patch} · ${m.std} ${m.size}${m.l ? ' × ' + m.l : ''} · thread ${m.hand === 'L' ? 'left' : 'right'}, P ${m.P}` + partNote(r.P) }; };
Object.assign(window.SNARK.commands, {
  'PART BOLT': partOne('bolt'), 'PART NUT': partOne('nut'), 'PART WASHER': partOne('washer'), 'PART ROD': partOne('rod'),
  'PART REPLACE': partReplace, 'PART FIT': partFit,
  'PART LIST': () => { const L = partList(); return { changed: false, info: L.length ? L.map(p => `${p.meta.patch}: ${p.meta.kind} ${p.meta.std} ${p.meta.size}${p.meta.l ? ' × ' + p.meta.l : ''} ${p.meta.hand}${p.meta.verified ? '' : ' (table not verified)'}`).join('\n') : 'no standard parts in the scene — PART.BOLT(ISO4017, M8, 40)' }; },
});
/* the editor's own animation of changes (TW) tweens every changed body and resets what FLY does: a demo switches it off while it runs */
window.SNARK.tween = { get: () => TW.frames, set: n => { TW.frames = n; },
  flying: () => FLYING.map(f => partList().findIndex(p => p.meta.patch === f.patch) + ':' + f.t0),      // one entry per flight
  moving: () => bodyGroup.children.filter(m => m.isMesh && (m.position.z !== 0 || m.rotation.z !== 0)).map(m => { const b = PIPE.rec.bodies[m.userData.body]; return b ? (b.obj >= 0 ? 'primitive' : 'part') : '?'; }) };      // moving(): what is displaced right now (a test looks that only parts are)
window.SNARK.part = { list: () => partList().map(p => ({ ...p.meta })), std: FAST.STD, gen: FAST.GEN };
