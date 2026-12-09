/* FLY dz [FALL] [SPIN deg]: a look only (the part is already where it belongs in the data).
   It comes in from dz mm away in 0.6 s: slowing down (rising), or FALL = speeding up like something dropped;
   then SPIN turns it about its own axis (x, y) for 0.8 s, slowing down: a nut being tightened.
   Every frame the bodies of the part are looked up again (by its name), so a rebuild (the next part being added) does not stop it.
   v84: a part is several Snark bodies (head and shank, tools): they all fly together. The lines (seams, edges) wait while parts fly. */
const FLYING = [];
function flyTick(now = performance.now()) {
  for (let i = FLYING.length - 1; i >= 0; i--) {
    const f = FLYING[i], t = now - f.t0, ms = 600, sp = f.spin ? 800 : 0, done = t >= ms + sp;
    let dz = 0, ang = 0;
    if (!done) {
      if (t < ms) { const u = t / ms; dz = f.dz * (f.fall ? 1 - u * u : Math.pow(1 - u, 3)); }
      else { const w = (t - ms) / sp; ang = f.spin * (1 - Math.pow(1 - w, 2)); }
    }
    const c = Math.cos(ang), n = Math.sin(ang), bis = new Set(partBodiesOf(f.patch));
    if (!f.knocked && f.dz && t >= ms && bis.size) { f.knocked = true; try { knock(knockSize([...bis][0])); } catch (e) {} }      // v82: it lands: a knock
    for (const m of bodyGroup.children) if (m.isMesh && bis.has(m.userData.body)) {
      m.rotation.set(0, 0, ang); m.position.set(f.x - (f.x * c - f.y * n), f.y - (f.x * n + f.y * c), dz); m.updateMatrix();
    }
    if (done) FLYING.splice(i, 1);
  }
  lineGroup.visible = !FLYING.length && !GZ.drag;
}
function partFly(patch, f) {
  FLYING.push({ patch, t0: performance.now(), ...f }); flyTick();
  if (FLYING.length === 1) { const loop = () => { flyTick(); if (FLYING.length) requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
function partRemove(p, keep = true) {      // keep: one step in the history of its own (false: the caller commits)
  if (p.snark) { const ids = new Set(p.objs.map(o => o.id)); S.objects = S.objects.filter(o => !ids.has(o.id)); S.joins = (S.joins || []).filter(j => !ids.has(j.a) && !ids.has(j.b)); if (ids.has(SEL)) SEL = null; }
  else { const gone = new Set(p.fb.patches.map(pt => pt.name)), i = S.foreign.bodies.indexOf(p.fb); if (i >= 0) S.foreign.bodies.splice(i, 1);
    S.foreign.seams = (S.foreign.seams || []).filter(s => { const tk = (s.raw || '').split(/\s+/); return !gone.has(tk[1]) && !gone.has(tk[2]); }); SELF = -1; }
  S.foreign.unknown = (S.foreign.unknown || []).filter(r => r !== p.raw);
  if (keep) { commit(); rebuild(); }
}
/* the part as it stands: its axis point and the z of its underside (heads stay put when the length changes) */
function partFrame(p) {
  const m = p.meta, bb = partBox(p), r = FAST.STD.get(m.std, m.size), h = partExpect(m.kind, m.std, r, m.l)[1];
  if (!p.snark && Math.abs((bb.hi[2] - bb.lo[2]) - FAST.part(m.kind, m.std, m.size, m.l, m.hand).expect[1]) > 0.05 + 0.002 * h
    || p.snark && Math.abs((bb.hi[2] - bb.lo[2]) - h) > 0.05 + 0.002 * h) throw Error('this part was turned or changed: PART.REPLACE and PART.FIT work on parts standing on their axis (Z) — place it anew with PART.' + m.kind.toUpperCase());
  return { cx: (bb.lo[0] + bb.hi[0]) / 2, cy: (bb.lo[1] + bb.hi[1]) / 2, zLow: bb.lo[2], zUnder: m.kind === 'bolt' ? bb.lo[2] + m.l : null };
}
