// node Snark-Editor/src/test_fasteners.cjs — STD and GEN checks: closed manifold meshes, volumes against the formulas, sizes
const fs = require('fs'), path = require('path');
const { makeFasteners } = require('./snark_fasteners.js');
const DATA = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../standards/fasteners/fasteners_std_v2.json'), 'utf8'));
const F = makeFasteners(DATA); let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function manifold(m) { const e = new Map(); for (const f of m.faces) for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length], k = a + '>' + b; e.set(k, (e.get(k) || 0) + 1); }
  let bad = 0; for (const [k, c] of e) { const [a, b] = k.split('>'); if (c !== 1 || e.get(b + '>' + a) !== 1) bad++; } return bad; }
function bbox(m) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i += 3) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], m.pos[i + a]); hi[a] = Math.max(hi[a], m.pos[i + a]); } return { lo, hi, size: hi.map((h, a) => h - lo[a]) }; }
// every part of every standard, every size
let n = 0;
for (const [kind, K] of Object.entries(F.KINDS)) for (const std of K.std) for (const size of F.STD.sizes(std)) {
  const p = F.part(kind, std, size, 40); n++;
  const bad = manifold(p.mesh), v = F.volume(p.mesh), b = bbox(p.mesh);
  if (bad || !(v > 0) || Math.abs(b.size[2] - p.expect[1]) > 1e-6) ok(false, `${p.name}: open edges ${bad}, volume ${v.toFixed(1)}, height ${b.size[2]} vs ${p.expect[1]}`);
}
ok(true, `${n} parts built, all closed, all positive volume, heights as the table says (failures are listed above)`);
// volumes against the formulas: M8x40 ISO4017: shank pi r^2 l (+ tip loss) + hex head 0.866 s^2 k (corners cut a little)
const b = F.part('bolt', 'ISO4017', 'M8', 40), v = F.volume(b.mesh), shank = Math.PI * 16 * 40, head = 0.8660254 * 13 * 13 * 5.3;
ok(Math.abs(v - (shank + head)) / (shank + head) < 0.04, `M8x40 volume ${v.toFixed(0)} mm³ vs ${(shank + head).toFixed(0)} by formula (<4%)`);
const nut = F.part('nut', 'ISO4032', 'M8'), vn = F.volume(nut.mesh), nf = (0.8660254 * 13 * 13 - Math.PI * ((8 - 1.0825 * 1.25) / 2) ** 2) * 6.8;
ok(Math.abs(vn - nf) / nf < 0.08 && vn < nf, `M8 nut volume ${vn.toFixed(0)} vs ${nf.toFixed(0)} (<8%, smaller: both faces chamfered 1.7 mm)`);
const w = F.part('washer', 'ISO7089', 'M8'), vw = F.volume(w.mesh), wf = Math.PI * (64 - 4.2 ** 2) * 1.6;
ok(Math.abs(vw - wf) / wf < 0.01, `M8 washer volume ${vw.toFixed(1)} vs ${wf.toFixed(1)} (<1%)`);
// the head across flats really is s (bounding box in the direction of a flat normal)
const bb = bbox(b.mesh); ok(Math.abs(bb.size[0] - 15.01) < 0.05 && Math.abs(bb.size[1] - 13) < 0.05, `M8 head width ${bb.size[0].toFixed(2)} × ${bb.size[1].toFixed(2)} (corner on +X like the hexagon primitive; s = 13, corners to ${(13 / Math.cos(Math.PI / 6)).toFixed(2)})`);
// STD / metadata
ok(F.STD.nearestLength(43) === 45 && F.STD.nearestLength(40) === 40 && F.STD.nearestLength(1000) === 300, 'nearest standard length: 43 → 45, 40 → 40');
let thrown = false; try { F.STD.get('ISO4017', 'M99'); } catch { thrown = true; } ok(thrown, 'a size that is not in the standard is refused');
ok(F.part('bolt', 'ISO4017', 'M8', 40, 'L').meta.hand === 'L' && /_LH$/.test(F.part('bolt', 'ISO4017', 'M8', 40, 'L').name), 'left hand kept in the metadata and the name');
const t = F.metaText('ISO4017_M8x40', b.meta), pm = F.metaParse(t); ok(pm && pm.std === 'ISO4017' && pm.l === 40 && pm.size === 'M8' && pm.hand === 'R', 'metadata line writes and reads back: ' + t);
// GEN knows no standard: a bolt in none
const odd = F.GEN.boltHex({ d: 8, P: 1.25, s: 14, k: 6, l: 50 }); ok(manifold(odd) === 0 && F.volume(odd) > 0, 'a custom bolt from plain numbers (no standard) is built');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
