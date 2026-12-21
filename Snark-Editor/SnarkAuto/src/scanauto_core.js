/* ScanAuto core — scan (triangle mesh) -> layered 2.5D engineering model (lines, arcs, holes) -> DXF.
   Pure JS, works in browser and node.  Steps (same order as the manual session):
   1 normals+areas  2 dominant directions  3 straighten (frame)  4 Z levels  5 section per layer
   6 raster->closed contours  7 lines/arcs segmentation  8 refit+vertices  9 holes+symmetry  10 check vs scan */
(function (root) {
'use strict';
const D2R = Math.PI / 180;

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---------- 1-2: normals, dominant directions ---------- */
function faceData(V, F) {
  const m = F.length / 3, N = new Float64Array(m * 3), A = new Float64Array(m), C = new Float64Array(m * 3);
  for (let i = 0; i < m; i++) {
    const a = F[3 * i] * 3, b = F[3 * i + 1] * 3, c = F[3 * i + 2] * 3;
    const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2];
    const vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); A[i] = l / 2;
    if (l > 1e-18) { nx /= l; ny /= l; nz /= l; }
    N[3 * i] = nx; N[3 * i + 1] = ny; N[3 * i + 2] = nz;
    C[3 * i] = (V[a] + V[b] + V[c]) / 3; C[3 * i + 1] = (V[a + 1] + V[b + 1] + V[c + 1]) / 3; C[3 * i + 2] = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
  }
  return { N, A, C, m };
}

function dominantDirs(fd, maxDirs, cosT, seed) {
  const { N, A, m } = fd, R = rng(seed || 1);
  const rem = new Uint8Array(m).fill(1); const out = [];
  const sub = []; const step = Math.max(1, Math.floor(m / 30000));
  for (let i = 0; i < m; i += step) sub.push(i);
  let total = 0; for (let i = 0; i < m; i++) total += A[i];
  for (let it = 0; it < maxDirs; it++) {
    const idx = sub.filter(i => rem[i]); if (idx.length < 3) break;
    let wsum = 0; for (const i of idx) wsum += A[i]; if (wsum <= 0) break;
    let best = null, bs = -1;
    for (let k = 0; k < 250; k++) {
      let r = R() * wsum, ci = idx[0]; for (const i of idx) { r -= A[i]; if (r <= 0) { ci = i; break; } }
      const cx = N[3 * ci], cy = N[3 * ci + 1], cz = N[3 * ci + 2]; let s = 0;
      for (const i of idx) if (Math.abs(N[3 * i] * cx + N[3 * i + 1] * cy + N[3 * i + 2] * cz) > cosT) s += A[i];
      if (s > bs) { bs = s; best = [cx, cy, cz]; }
    }
    let m3 = best.slice();
    for (let r = 0; r < 12; r++) {
      let sx = 0, sy = 0, sz = 0;
      for (let i = 0; i < m; i++) { if (!rem[i]) continue; const d = N[3 * i] * m3[0] + N[3 * i + 1] * m3[1] + N[3 * i + 2] * m3[2];
        if (Math.abs(d) > cosT) { const s = (d < 0 ? -1 : 1) * A[i]; sx += N[3 * i] * s; sy += N[3 * i + 1] * s; sz += N[3 * i + 2] * s; } }
      const l = Math.hypot(sx, sy, sz); if (l < 1e-12) break; m3 = [sx / l, sy / l, sz / l];
    }
    let area = 0; for (let i = 0; i < m; i++) { if (!rem[i]) continue; const d = N[3 * i] * m3[0] + N[3 * i + 1] * m3[1] + N[3 * i + 2] * m3[2]; if (Math.abs(d) > cosT) { area += A[i]; rem[i] = 0; } }
    if (area < total * 0.01) break; out.push({ dir: m3, area });
  }
  return out;
}

/* ---------- 3: frame ---------- */
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
function buildFrame(fd, dirs, axisIdx) {
  axisIdx = axisIdx || 0; const n0 = dirs[axisIdx].dir; let Nn = n0;
  // refine N from near-parallel faces
  let sx = 0, sy = 0, sz = 0;
  for (let i = 0; i < fd.m; i++) { const d = fd.N[3 * i] * Nn[0] + fd.N[3 * i + 1] * Nn[1] + fd.N[3 * i + 2] * Nn[2];
    if (Math.abs(d) > 0.995) { const s = (d < 0 ? -1 : 1) * fd.A[i]; sx += fd.N[3 * i] * s; sy += fd.N[3 * i + 1] * s; sz += fd.N[3 * i + 2] * s; } }
  Nn = norm([sx, sy, sz]);
  let a0 = norm(Math.abs(Nn[0]) < 0.9 ? cross(Nn, [1, 0, 0]) : cross(Nn, [0, 1, 0])); const b0 = cross(Nn, a0);
  // in-plane angle by 4-fold circular mean of wall-face normals (orthogonal edges)
  let cs = 0, sn = 0, ws = 0;
  for (let i = 0; i < fd.m; i++) { const nx = fd.N[3 * i], ny = fd.N[3 * i + 1], nz = fd.N[3 * i + 2];
    if (Math.abs(nx * Nn[0] + ny * Nn[1] + nz * Nn[2]) > 0.1) continue;
    const px = nx * a0[0] + ny * a0[1] + nz * a0[2], py = nx * b0[0] + ny * b0[1] + nz * b0[2]; const th = Math.atan2(py, px), w = fd.A[i];
    cs += w * Math.cos(4 * th); sn += w * Math.sin(4 * th); ws += w; }
  let theta = 0, conc = ws > 0 ? Math.hypot(cs, sn) / ws : 0, mode = 'ortho4';
  if (conc > 0.06) theta = Math.atan2(sn, cs) / 4;
  else { // fallback: biggest side direction among clusters
    mode = 'cluster'; let bi = -1, ba = 0;
    for (let k = 0; k < dirs.length; k++) if (k !== axisIdx && Math.abs(dot(dirs[k].dir, Nn)) < 0.15 && dirs[k].area > ba) { ba = dirs[k].area; bi = k; }
    if (bi >= 0) { const d = dirs[bi].dir; theta = Math.atan2(dot(d, b0), dot(d, a0)); } else mode = 'none';
  }
  const u = norm([a0[0] * Math.cos(theta) + b0[0] * Math.sin(theta), a0[1] * Math.cos(theta) + b0[1] * Math.sin(theta), a0[2] * Math.cos(theta) + b0[2] * Math.sin(theta)]);
  const v = cross(Nn, u);
  return { R: [u, v, Nn], mode, conc };
}
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

function transform(V, R, c) {
  const n = V.length / 3, P = new Float64Array(V.length);
  for (let i = 0; i < n; i++) { const x = V[3 * i] - c[0], y = V[3 * i + 1] - c[1], z = V[3 * i + 2] - c[2];
    P[3 * i] = x * R[0][0] + y * R[0][1] + z * R[0][2]; P[3 * i + 1] = x * R[1][0] + y * R[1][1] + z * R[1][2]; P[3 * i + 2] = x * R[2][0] + y * R[2][1] + z * R[2][2]; }
  return P;
}

/* ---------- 4: Z levels ---------- */
function zLevels(P, F, fd2, minGap, thr) {
  let zmin = Infinity, zmax = -Infinity; const flat = [];
  for (let i = 0; i < fd2.m; i++) if (Math.abs(fd2.N[3 * i + 2]) > 0.98) { flat.push(i); const z = fd2.C[3 * i + 2]; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
  if (!flat.length) return [];
  const bin = 0.1, nb = Math.ceil((zmax - zmin) / bin) + 3, h = new Float64Array(nb); let tot = 0;
  for (const i of flat) { h[Math.floor((fd2.C[3 * i + 2] - zmin) / bin) + 1] += fd2.A[i]; tot += fd2.A[i]; }
  const hs = new Float64Array(nb); for (let i = 1; i < nb - 1; i++) hs[i] = (h[i - 1] + 2 * h[i] + h[i + 1]) / 4;
  let peaks = []; for (let i = 1; i < nb - 1; i++) if (hs[i] > tot * (thr || 0.01) && hs[i] >= hs[i - 1] && hs[i] > hs[i + 1]) peaks.push({ z: zmin + (i - 1 + 0.5) * bin, w: hs[i] });
  peaks.sort((a, b) => b.w - a.w); const kept = [];
  for (const p of peaks) if (!kept.some(k => Math.abs(k.z - p.z) < minGap)) kept.push(p);
  const out = kept.map(k => { let sw = 0, sz = 0; for (const i of flat) { const z = fd2.C[3 * i + 2]; if (Math.abs(z - k.z) < (thr ? 0.25 : 0.5)) { sw += fd2.A[i]; sz += fd2.A[i] * z; } } return { z: sw ? sz / sw : k.z, area: sw }; });
  out.sort((a, b) => a.z - b.z); return out;
}

/* ---------- 5: section of mesh by plane z=z0 -> segments ---------- */
function sectionSegs(P, F, z0, out) {
  const m = F.length / 3;
  for (let i = 0; i < m; i++) {
    const a = F[3 * i] * 3, b = F[3 * i + 1] * 3, c = F[3 * i + 2] * 3;
    const za = P[a + 2] - z0, zb = P[b + 2] - z0, zc = P[c + 2] - z0;
    if ((za > 0 && zb > 0 && zc > 0) || (za < 0 && zb < 0 && zc < 0)) continue;
    const pts = [];
    const ed = [[a, b, za, zb], [b, c, zb, zc], [c, a, zc, za]];
    for (const [p, q, zp, zq] of ed) { if ((zp > 0) !== (zq > 0) && zp !== zq) { const t = zp / (zp - zq); pts.push(P[p] + t * (P[q] - P[p]), P[p + 1] + t * (P[q + 1] - P[p + 1])); } }
    if (pts.length >= 4) out.push(pts[0], pts[1], pts[2], pts[3]);
  }
}

/* ---------- 6: raster -> contours ---------- */
function makeGrid(bb, res) { const pad = 6; const W = Math.ceil((bb.x1 - bb.x0) / res) + 2 * pad, H = Math.ceil((bb.y1 - bb.y0) / res) + 2 * pad; return { W, H, x0: bb.x0 - pad * res, y0: bb.y0 - pad * res, res }; }
function rasterize(segs, g) {
  const M = new Uint8Array(g.W * g.H);
  for (let s = 0; s < segs.length; s += 4) {
    const x0 = (segs[s] - g.x0) / g.res, y0 = (segs[s + 1] - g.y0) / g.res, x1 = (segs[s + 2] - g.x0) / g.res, y1 = (segs[s + 3] - g.y0) / g.res;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) { const t = k / n, x = Math.floor(x0 + (x1 - x0) * t), y = Math.floor(y0 + (y1 - y0) * t); if (x >= 0 && y >= 0 && x < g.W && y < g.H) M[y * g.W + x] = 1; }
  }
  return M;
}
function dil(M, W, H) { const o = new Uint8Array(M.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (M[i] | M[i - 1] | M[i + 1] | M[i - W] | M[i + W] | M[i - W - 1] | M[i - W + 1] | M[i + W - 1] | M[i + W + 1]) o[i] = 1; } return o; }
function ero(M, W, H) { const o = new Uint8Array(M.length); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (M[i] & M[i - 1] & M[i + 1] & M[i - W] & M[i + W] & M[i - W - 1] & M[i - W + 1] & M[i + W - 1] & M[i + W + 1]) o[i] = 1; } return o; }
function floodOutside(D, W, H) { const O = new Uint8Array(D.length), st = [0]; O[0] = 1; while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; const nb = []; if (x > 0) nb.push(i - 1); if (x < W - 1) nb.push(i + 1); if (y > 0) nb.push(i - W); if (y < H - 1) nb.push(i + W); for (const j of nb) if (!D[j] && !O[j]) { O[j] = 1; st.push(j); } } return O; }

function solidMask(M, g, r1) {
  const W = g.W, H = g.H; let D = M; for (let k = 0; k < r1; k++) D = dil(D, W, H);
  // label background components (4-conn), decide material by ray parity over closed walls
  const L = new Int32Array(D.length); let nl = 0; const reps = [];
  for (let s0 = 0; s0 < D.length; s0++) { if (D[s0] || L[s0]) continue; nl++; reps.push(s0); L[s0] = nl; const st = [s0];
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0 && !D[i - 1] && !L[i - 1]) { L[i - 1] = nl; st.push(i - 1); } if (x < W - 1 && !D[i + 1] && !L[i + 1]) { L[i + 1] = nl; st.push(i + 1); } if (y > 0 && !D[i - W] && !L[i - W]) { L[i - W] = nl; st.push(i - W); } if (y < H - 1 && !D[i + W] && !L[i + W]) { L[i + W] = nl; st.push(i + W); } } }
  const sx = new Float64Array(nl + 1), sy = new Float64Array(nl + 1), cn = new Float64Array(nl + 1);
  for (let i = 0; i < L.length; i++) if (L[i]) { sx[L[i]] += i % W; sy[L[i]] += (i / W) | 0; cn[L[i]]++; }
  const bestD = new Float64Array(nl + 1).fill(1e18), bestI = new Int32Array(nl + 1);
  for (let i = 0; i < L.length; i++) if (L[i]) { const c = L[i], dx = i % W - sx[c] / cn[c], dy = ((i / W) | 0) - sy[c] / cn[c], d = dx * dx + dy * dy; if (d < bestD[c]) { bestD[c] = d; bestI[c] = i; } }
  const mat = new Uint8Array(nl + 1);
  for (let c = 1; c <= nl; c++) { const s0 = bestI[c], x0 = s0 % W, y0 = (s0 / W) | 0; let votes = 0;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { let x = x0, y = y0, prev = 0, cnt = 0; while (x >= 0 && y >= 0 && x < W && y < H) { const v = D[y * W + x]; if (v && !prev) cnt++; prev = v; x += dx; y += dy; } votes += (cnt & 1); }
    mat[c] = votes >= 2 ? 1 : 0; }
  for (let x = 0; x < W; x++) { mat[L[x]] = 0; mat[L[(H - 1) * W + x]] = 0; } for (let y = 0; y < H; y++) { mat[L[y * W]] = 0; mat[L[y * W + W - 1]] = 0; }
  let Mt = new Uint8Array(D.length); for (let i = 0; i < D.length; i++) Mt[i] = (L[i] && mat[L[i]]) ? 1 : 0;
  for (let k = 0; k < r1; k++) Mt = dil(Mt, W, H);
  return Mt;
}

// crack following: loops with inside on the left
function traceLoops(S, W, H) {
  const key = (x, y) => y * (W + 1) + x; const nexts = new Map(); const edges = [];
  const add = (x0, y0, x1, y1) => { const k = key(x0, y0); const e = { x0, y0, x1, y1, used: false }; if (!nexts.has(k)) nexts.set(k, []); nexts.get(k).push(e); edges.push(e); };
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : S[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (S[y * W + x]) {
    if (!at(x, y - 1)) add(x, y, x + 1, y);          // bottom edge, going +x  (inside above = left of +x in y-up)
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);  // right edge, going +y
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);  // top edge, going -x
    if (!at(x - 1, y)) add(x, y + 1, x, y);          // left edge, going -y
  }
  const loops = [];
  for (const e0 of edges) { if (e0.used) continue; const pts = []; let e = e0;
    while (e && !e.used) { e.used = true; pts.push([e.x0, e.y0]);
      const c = nexts.get(key(e.x1, e.y1)); let nx = null;
      if (c) { // prefer turning left to keep loops simple at saddles
        const dx = e.x1 - e.x0, dy = e.y1 - e.y0; let bestT = -9;
        for (const cand of c) { if (cand.used) continue; const cx = cand.x1 - cand.x0, cy = cand.y1 - cand.y0; const t = dx * cy - dy * cx; if (t > bestT) { bestT = t; nx = cand; } } }
      e = nx; }
    if (pts.length > 8) loops.push(pts); }
  return loops;
}
function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; a += p[i][0] * p[j][1] - p[j][0] * p[i][1]; } return a / 2; }
function resampleClosed(p, step) {
  const n = p.length; const d = [0]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; d.push(d[i] + Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1])); }
  const L = d[n], m = Math.max(8, Math.round(L / step)), out = []; let k = 0;
  for (let i = 0; i < m; i++) { const t = L * i / m; while (d[k + 1] < t) k++; const j = (k + 1) % n, u = (t - d[k]) / (d[k + 1] - d[k] || 1); out.push([p[k][0] + (p[j][0] - p[k][0]) * u, p[k][1] + (p[j][1] - p[k][1]) * u]); }
  return out;
}
function smoothClosed(p, w) { const n = p.length, o = []; for (let i = 0; i < n; i++) { let x = 0, y = 0; for (let k = -w; k <= w; k++) { const q = p[(i + k + n) % n]; x += q[0]; y += q[1]; } o.push([x / (2 * w + 1), y / (2 * w + 1)]); } return o; }

/* ---------- 7-8: fitting ---------- */
function fitLine(pts) { // TLS: returns point c, unit direction d
  let cx = 0, cy = 0; for (const q of pts) { cx += q[0]; cy += q[1]; } cx /= pts.length; cy /= pts.length;
  let sxx = 0, sxy = 0, syy = 0; for (const q of pts) { const x = q[0] - cx, y = q[1] - cy; sxx += x * x; sxy += x * y; syy += y * y; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy); return { c: [cx, cy], d: [Math.cos(th), Math.sin(th)] };
}
function lineDev(pts) { const a = pts[0], b = pts[pts.length - 1]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-9; let mx = 0; for (const q of pts) { const e = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l; if (e > mx) mx = e; } return mx; }
function fitCircle(pts) { // Kasa then geometric refinement
  const n = pts.length; let mx = 0, my = 0; for (const q of pts) { mx += q[0]; my += q[1]; } mx /= n; my /= n;
  let suu = 0, suv = 0, svv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const q of pts) { const u = q[0] - mx, v = q[1] - my; suu += u * u; suv += u * v; svv += v * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
  const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-12) return null;
  const uc = (svv * (suuu + suvv) / 2 - suv * (svvv + svuu) / 2) / det, vc = (suu * (svvv + svuu) / 2 - suv * (suuu + suvv) / 2) / det;
  let cx = mx + uc, cy = my + vc, r = 0;
  for (let it = 0; it < 6; it++) { let sr = 0, gx = 0, gy = 0; for (const q of pts) { const d = Math.hypot(q[0] - cx, q[1] - cy) || 1e-9; sr += d; gx += (cx - q[0]) / d; gy += (cy - q[1]) / d; } r = sr / n; cx = cx - (gx / n) * 0 + 0; const ncx = (pts.reduce((s, q) => s + q[0] + r * (cx - q[0]) / (Math.hypot(q[0] - cx, q[1] - cy) || 1e-9), 0)) / n, ncy = (pts.reduce((s, q) => s + q[1] + r * (cy - q[1]) / (Math.hypot(q[0] - cx, q[1] - cy) || 1e-9), 0)) / n; cx = ncx; cy = ncy; }
  r = pts.reduce((s, q) => s + Math.hypot(q[0] - cx, q[1] - cy), 0) / n;
  let mxe = 0, ss = 0; for (const q of pts) { const e = Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r); if (e > mxe) mxe = e; ss += e * e; }
  return { c: [cx, cy], r, max: mxe, rms: Math.sqrt(ss / n) };
}
function arcSpan(pts, c) { // signed total angle swept along pts (rad)
  let tot = 0; let prev = Math.atan2(pts[0][1] - c[1], pts[0][0] - c[0]);
  for (let i = 1; i < pts.length; i++) { const a = Math.atan2(pts[i][1] - c[1], pts[i][0] - c[0]); let d = a - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; tot += d; prev = a; }
  return tot;
}
function sagitta(pts) { const a = pts[0], b = pts[pts.length - 1]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1e-9; let mx = 0; for (const q of pts) { const e = Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / l; if (e > mx) mx = e; } return mx; }

function segmentFrom(pts, s, tol, maxR) {
  const n = pts.length, Q = []; for (let i = 0; i <= n; i++) Q.push(pts[(s + i) % n]);
  const segs = []; let i = 0;
  while (i < n) {
    let jl = i + 1; for (let j = i + 2; j <= n; j++) { if (lineDev(Q.slice(i, j + 1)) <= tol) jl = j; else break; }
    let ja = i + 1, af = null;
    if (n - i >= 6) for (let j = i + 4; j <= n; j++) { const sub = Q.slice(i, j + 1); const f = fitCircle(sub); if (!f || f.r > maxR || f.max > tol * 1.15) { if (j > i + 12) break; else continue; } if (sagitta(sub) < tol * 2.2) { continue; } ja = j; af = f; }
    if (af && ja > jl + 2) { segs.push({ t: 'A', a: i, b: ja }); i = ja; } else { segs.push({ t: 'L', a: i, b: jl }); i = jl; }
  }
  return { segs, Q };
}
function segmentLoop(pts, tol, maxR) {
  const n = pts.length, cands = []; for (let k = 0; k < 10; k++) cands.push(Math.floor(k * n / 10));
  const turn = []; for (let i = 0; i < n; i++) { const a = pts[(i - 4 + n) % n], b = pts[i], c = pts[(i + 4) % n]; const v1 = [b[0] - a[0], b[1] - a[1]], v2 = [c[0] - b[0], c[1] - b[1]]; turn.push([Math.abs(Math.atan2(v1[0] * v2[1] - v1[1] * v2[0], v1[0] * v2[0] + v1[1] * v2[1])), i]); }
  turn.sort((a, b) => b[0] - a[0]); for (let k = 0; k < 5; k++) cands.push(turn[k][1]);
  let best = null; for (const s of cands) { const r = segmentFrom(pts, s, tol, maxR); r.s = s; if (!best || r.segs.length < best.segs.length) best = r; }
  return best;
}

function refitSeg(sg, Q) {
  const pts = Q.slice(sg.a, sg.b + 1);
  if (sg.t === 'L') { const f = fitLine(pts); const a = pts[0], b = pts[pts.length - 1]; const d = (b[0] - a[0]) * f.d[0] + (b[1] - a[1]) * f.d[1]; if (d < 0) f.d = [-f.d[0], -f.d[1]]; return { t: 'L', c: f.c, d: f.d, p0: a, p1: b, n: pts.length, pts }; }
  const f = fitCircle(pts); const span = arcSpan(pts, f.c); return { t: 'A', c: f.c, r: f.r, p0: pts[0], p1: pts[pts.length - 1], sweep: span, n: pts.length, rms: f.rms, pts };
}
function projLine(s, p) { const t = (p[0] - s.c[0]) * s.d[0] + (p[1] - s.c[1]) * s.d[1]; return [s.c[0] + s.d[0] * t, s.c[1] + s.d[1] * t]; }
function projCirc(s, p) { const dx = p[0] - s.c[0], dy = p[1] - s.c[1], l = Math.hypot(dx, dy) || 1e-9; return [s.c[0] + dx / l * s.r, s.c[1] + dy / l * s.r]; }
function interLL(a, b) { const det = a.d[0] * (-b.d[1]) - a.d[1] * (-b.d[0]); if (Math.abs(det) < 1e-9) return null; const rx = b.c[0] - a.c[0], ry = b.c[1] - a.c[1]; const t = (rx * (-b.d[1]) - ry * (-b.d[0])) / det; return [a.c[0] + a.d[0] * t, a.c[1] + a.d[1] * t]; }
function interLC(l, c, near) { const fx = l.c[0] - c.c[0], fy = l.c[1] - c.c[1]; const b = fx * l.d[0] + fy * l.d[1], cc = fx * fx + fy * fy - c.r * c.r; const disc = b * b - cc; if (disc < 0) return null; const sq = Math.sqrt(disc); const r = [-b - sq, -b + sq].map(t => [l.c[0] + l.d[0] * t, l.c[1] + l.d[1] * t]); return r.sort((p, q) => Math.hypot(p[0] - near[0], p[1] - near[1]) - Math.hypot(q[0] - near[0], q[1] - near[1]))[0]; }
function interCC(a, b, near) { const dx = b.c[0] - a.c[0], dy = b.c[1] - a.c[1], d = Math.hypot(dx, dy); if (d < 1e-9 || d > a.r + b.r || d < Math.abs(a.r - b.r)) return null; const x = (d * d + a.r * a.r - b.r * b.r) / (2 * d), h2 = a.r * a.r - x * x; if (h2 < 0) return null; const h = Math.sqrt(h2); const mx = a.c[0] + dx * x / d, my = a.c[1] + dy * x / d; const r = [[mx - dy * h / d, my + dx * h / d], [mx + dy * h / d, my - dx * h / d]]; return r.sort((p, q) => Math.hypot(p[0] - near[0], p[1] - near[1]) - Math.hypot(q[0] - near[0], q[1] - near[1]))[0]; }

function resLine(P) { const f = fitLine(P); let e = 0; for (const q of P) { const d = (q[0] - f.c[0]) * f.d[1] - (q[1] - f.c[1]) * f.d[0]; e += d * d; } return e; }
function resArc(P) { const f = fitCircle(P); if (!f) return 1e18; let e = 0; for (const q of P) { const d = Math.hypot(q[0] - f.c[0], q[1] - f.c[1]) - f.r; e += d * d; } return e; }
function refineBounds(segs, Q, tol) {
  const cost = s => { const P = Q.slice(s.a, s.b + 1); return s.t === 'L' ? resLine(P) : resArc(P); };
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i + 1 < segs.length; i++) { const A = segs[i], B = segs[i + 1]; const base = cost(A) + cost(B); let bestC = base, bestJ = A.b;
    for (let d = -14; d <= 14; d++) { const j = A.b + d; if (j - A.a < 4 || B.b - j < 4) continue; const c = cost({ t: A.t, a: A.a, b: j }) + cost({ t: B.t, a: j, b: B.b }); if (c < bestC - 1e-9) { bestC = c; bestJ = j; } }
    A.b = bestJ; B.a = bestJ; }
  for (const s of segs) if (s.t === 'A') { const P = Q.slice(s.a, s.b + 1); const rl = Math.sqrt(resLine(P) / P.length), ra = Math.sqrt(resArc(P) / P.length); if (rl < Math.max(ra * 1.6, 0.4 * tol)) s.t = 'L'; }
}
function replacePair(segs, i, m) { if (i === segs.length - 1) { segs.shift(); segs[segs.length - 1] = m; } else segs.splice(i, 2, m); }
function segmentOpen(pts, tol, maxR) {
  const Q = pts, n = Q.length - 1, segs = []; let i = 0;
  while (i < n) {
    let jl = i + 1; for (let j = i + 2; j <= n; j++) { if (lineDev(Q.slice(i, j + 1)) <= tol) jl = j; else break; }
    let ja = i + 1, af = null;
    if (n - i >= 6) for (let j = i + 4; j <= n; j++) { const sub = Q.slice(i, j + 1); const f = fitCircle(sub); if (!f || f.r > maxR || f.max > tol * 1.15) { if (j > i + 12) break; else continue; } if (sagitta(sub) < tol * 2.2) continue; ja = j; af = f; }
    if (af && ja > jl + 2) { segs.push({ t: 'A', a: i, b: ja }); i = ja; } else { segs.push({ t: 'L', a: i, b: jl }); i = jl; }
  }
  return { segs, Q };
}
function junction(a, b, tol) {
  const near = [(a.p1[0] + b.p0[0]) / 2, (a.p1[1] + b.p0[1]) / 2]; const tg = tol * 2.5; let p = null, tangentOK = false;
  if (a.t === 'L' && b.t === 'L') { const ang = Math.abs(a.d[0] * b.d[1] - a.d[1] * b.d[0]); if (ang > 0.035) p = interLL(a, b); }
  else if (a.t !== b.t) { const l = a.t === 'L' ? a : b, c = a.t === 'L' ? b : a; const dist = Math.abs((c.c[0] - l.c[0]) * l.d[1] - (c.c[1] - l.c[1]) * l.d[0]); if (Math.abs(dist - c.r) < tg) { p = projLine(l, c.c); tangentOK = true; } else p = interLC(l, c, near); }
  else { const d = Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]); if (Math.abs(d - (a.r + b.r)) < tg || Math.abs(d - Math.abs(a.r - b.r)) < tg) { const t = (a.r) / (d || 1) * (Math.abs(d - (a.r + b.r)) < tg ? 1 : (a.r > b.r ? 1 : -1)); p = [a.c[0] + (b.c[0] - a.c[0]) * t, a.c[1] + (b.c[1] - a.c[1]) * t]; } else p = interCC(a, b, near); }
  if (!p || (!tangentOK && Math.hypot(p[0] - near[0], p[1] - near[1]) > tol * 6)) { const pa = a.t === 'L' ? projLine(a, near) : projCirc(a, near), pb = b.t === 'L' ? projLine(b, near) : projCirc(b, near); p = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]; }
  return p;
}
function mkEnt(a, p0, p1) {
  if (a.t === 'L') return { type: 'LINE', p0, p1, snapped: !!a.snapped };
  const ang0 = Math.atan2(p0[1] - a.c[1], p0[0] - a.c[0]), ang1 = Math.atan2(p1[1] - a.c[1], p1[0] - a.c[0]);
  let sw = ang1 - ang0; if (a.sweep > 0) { while (sw < 0) sw += 2 * Math.PI; } else { while (sw > 0) sw -= 2 * Math.PI; }
  const r = (Math.hypot(p0[0] - a.c[0], p0[1] - a.c[1]) + Math.hypot(p1[0] - a.c[0], p1[1] - a.c[1]) + 2 * a.r) / 4;
  return { type: 'ARC', c: a.c, r, p0, p1, a0: a.sweep > 0 ? ang0 : ang1, a1: a.sweep > 0 ? ang1 : ang0, ccw: a.sweep > 0, sweepDeg: Math.abs(sw) / D2R };
}
function buildOpen(pts, tol, opts) {
  const r = segmentOpen(pts, tol, opts.maxR || 1500); refineBounds(r.segs, r.Q, tol);
  let segs = r.segs.map(s => refitSeg(s, r.Q)); let ch = true;
  while (ch && segs.length > 1) { ch = false; for (let i = 0; i + 1 < segs.length; i++) { const a = segs[i], b = segs[i + 1];
    if (a.t === 'L' && b.t === 'L') { const ang = Math.abs(a.d[0] * b.d[1] - a.d[1] * b.d[0]); const off = Math.abs((b.c[0] - a.c[0]) * a.d[1] - (b.c[1] - a.c[1]) * a.d[0]); if (ang < 0.05 && off < tol * 1.5) { const f = fitLine(a.pts.concat(b.pts)); const m = { t: 'L', c: f.c, d: f.d, p0: a.p0, p1: b.p1, n: a.n + b.n, pts: a.pts.concat(b.pts) }; if ((m.p1[0] - m.p0[0]) * m.d[0] + (m.p1[1] - m.p0[1]) * m.d[1] < 0) m.d = [-m.d[0], -m.d[1]]; segs.splice(i, 2, m); ch = true; break; } } } }
  const snapTol = (opts.snapDeg || 0.7) * D2R;
  for (const s of segs) if (s.t === 'L') { const th = Math.atan2(s.d[1], s.d[0]); const q = Math.round(th / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(th - q) < snapTol) { s.d = [Math.cos(q), Math.sin(q)]; s.snapped = true; } }
  const n = segs.length, V = [];
  const pe = (s, p) => s.t === 'L' ? projLine(s, p) : projCirc(s, p);
  V.push(pe(segs[0], segs[0].p0)); for (let i = 0; i + 1 < n; i++) V.push(junction(segs[i], segs[i + 1], tol)); V.push(pe(segs[n - 1], segs[n - 1].p1));
  return segs.map((s, i) => mkEnt(s, V[i], V[i + 1]));
}
function chainSegments(S, cell) {
  const n = S.length / 4, B = new Map(), key = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  for (let i = 0; i < n; i++) for (let e = 0; e < 2; e++) { const k = key(S[4 * i + 2 * e], S[4 * i + 2 * e + 1]); let l = B.get(k); if (!l) B.set(k, l = []); l.push(i * 2 + e); }
  const used = new Uint8Array(n);
  const find = (x, y) => { let best = -1, bd = cell; const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const l = B.get((cx + dx) + ',' + (cy + dy)); if (!l) continue; for (const id of l) { const i = id >> 1, e = id & 1; if (used[i]) continue; const d = Math.hypot(S[4 * i + 2 * e] - x, S[4 * i + 2 * e + 1] - y); if (d < bd) { bd = d; best = id; } } } return best; };
  const chains = [];
  for (let i = 0; i < n; i++) { if (used[i]) continue; used[i] = 1; const ch = [[S[4 * i], S[4 * i + 1]], [S[4 * i + 2], S[4 * i + 3]]];
    for (;;) { const l = ch[ch.length - 1]; const id = find(l[0], l[1]); if (id < 0) break; const j = id >> 1, e = id & 1; used[j] = 1; ch.push([S[4 * j + 2 * (1 - e)], S[4 * j + 2 * (1 - e) + 1]]); }
    for (;;) { const l = ch[0]; const id = find(l[0], l[1]); if (id < 0) break; const j = id >> 1, e = id & 1; used[j] = 1; ch.unshift([S[4 * j + 2 * (1 - e)], S[4 * j + 2 * (1 - e) + 1]]); }
    chains.push(ch); }
  return chains;
}
function resampleOpen(p, step) {
  const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = d[d.length - 1], m = Math.max(3, Math.round(L / step)), out = []; let k = 0;
  for (let i = 0; i <= m; i++) { const t = L * i / m; while (k < p.length - 2 && d[k + 1] < t) k++; const u = (t - d[k]) / (d[k + 1] - d[k] || 1); out.push([p[k][0] + (p[k + 1][0] - p[k][0]) * u, p[k][1] + (p[k + 1][1] - p[k][1]) * u]); }
  return { pts: out, L };
}
function smoothOpen(p, w) { const n = p.length, o = []; for (let i = 0; i < n; i++) { if (i < w || i >= n - w) { o.push(p[i]); continue; } let x = 0, y = 0; for (let k = -w; k <= w; k++) { x += p[i + k][0]; y += p[i + k][1]; } o.push([x / (2 * w + 1), y / (2 * w + 1)]); } return o; }


function buildChain(loopPts, tol, opts) {
  const maxR = opts.maxR || 1500;
  const best = segmentLoop(loopPts, tol, maxR); refineBounds(best.segs, best.Q, tol);
  let segs = best.segs.map(s => refitSeg(s, best.Q));
  // merge collinear neighbours / concentric neighbours
  let changed = true;
  while (changed && segs.length > 2) { changed = false;
    for (let i = 0; i < segs.length; i++) { const a = segs[i], b = segs[(i + 1) % segs.length]; if (a === b) continue;
      if (a.t === 'L' && b.t === 'L') { const ang = Math.abs(a.d[0] * b.d[1] - a.d[1] * b.d[0]); const off = Math.abs((b.c[0] - a.c[0]) * a.d[1] - (b.c[1] - a.c[1]) * a.d[0]); if (ang < 0.05 && off < tol * 1.5) { const f = fitLine([a.p0, a.p1, b.p0, b.p1].concat([a.c, b.c])); const m = { t: 'L', c: f.c, d: f.d, p0: a.p0, p1: b.p1, n: a.n + b.n, pts: a.pts.concat(b.pts) }; if ((m.p1[0] - m.p0[0]) * m.d[0] + (m.p1[1] - m.p0[1]) * m.d[1] < 0) m.d = [-m.d[0], -m.d[1]]; replacePair(segs, i, m); changed = true; break; } }
      if (a.t === 'A' && b.t === 'A' && Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < tol * 1.5 && Math.abs(a.r - b.r) < tol * 1.5 && a.sweep * b.sweep > 0) { const ar = Math.abs(a.sweep) + Math.abs(b.sweep); const c = [(a.c[0] * a.n + b.c[0] * b.n) / (a.n + b.n), (a.c[1] * a.n + b.c[1] * b.n) / (a.n + b.n)]; const m = { t: 'A', c, r: (a.r * a.n + b.r * b.n) / (a.n + b.n), p0: a.p0, p1: b.p1, sweep: Math.sign(a.sweep) * ar, n: a.n + b.n, pts: a.pts.concat(b.pts) }; replacePair(segs, i, m); changed = true; break; } }
  }
  // drop tiny straight pieces (corner debris) between other segments
  const tinyLen = opts.tinyLen || 2.0; changed = true;
  while (changed && segs.length > 3) { changed = false;
    for (let i = 0; i < segs.length; i++) { const a = segs[i]; if (a.t !== 'L') continue; const len = Math.hypot(a.p1[0] - a.p0[0], a.p1[1] - a.p0[1]); if (len < tinyLen) { segs.splice(i, 1); changed = true; break; } } }
  // drop short arcs that are not tangent to their neighbours (corner debris, not a real fillet)
  const tanAt = (sg, end) => { if (sg.t === 'L') return sg.d; const p = end ? sg.p1 : sg.p0; let tx = -(p[1] - sg.c[1]), ty = p[0] - sg.c[0]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; return sg.sweep > 0 ? [tx, ty] : [-tx, -ty]; };
  changed = true;
  while (changed && segs.length > 3) { changed = false;
    for (let i = 0; i < segs.length; i++) { const a = segs[i]; if (a.t !== 'A') continue; const L = a.r * Math.abs(a.sweep); if (L > 6) continue;
      const pv = segs[(i - 1 + segs.length) % segs.length], nx = segs[(i + 1) % segs.length]; const t0 = tanAt(a, 0), t1 = tanAt(a, 1), tp = tanAt(pv, 1), tn = tanAt(nx, 0);
      const ang = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) / D2R;
      if (ang(t0, tp) > 18 || ang(t1, tn) > 18) { segs.splice(i, 1); changed = true; break; } } }
  // snap lines to axes
  const snapTol = (opts.snapDeg || 0.7) * D2R;
  for (const s of segs) if (s.t === 'L') { const th = Math.atan2(s.d[1], s.d[0]); const q = Math.round(th / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(th - q) < snapTol) { s.d = [Math.cos(q), Math.sin(q)]; s.snapped = true; } }
  // fillet refinement: arc between two lines -> centre = intersection of the two offset lines, fit only the radius
  { const m = segs.length; for (let i = 0; i < m; i++) { const a = segs[i]; if (a.t !== 'A' || !a.pts) continue; const pv = segs[(i - 1 + m) % m], nx = segs[(i + 1) % m]; if (pv.t !== 'L' || nx.t !== 'L') continue;
      const side = l => -(Math.sign((a.c[0] - l.c[0]) * l.d[1] - (a.c[1] - l.c[1]) * l.d[0]) || 1);
      const d1 = Math.abs((a.c[0] - pv.c[0]) * pv.d[1] - (a.c[1] - pv.c[1]) * pv.d[0]), d2 = Math.abs((a.c[0] - nx.c[0]) * nx.d[1] - (a.c[1] - nx.c[1]) * nx.d[0]);
      if (opts.dbg) console.log('fillet?', a.r.toFixed(2), d1.toFixed(2), d2.toFixed(2), tol.toFixed(2)); if (Math.abs(d1 - a.r) > tol * 3 || Math.abs(d2 - a.r) > tol * 3) continue; // not a fillet
      const s1 = side(pv), s2 = side(nx);
      const cen = r => interLL({ c: [pv.c[0] - pv.d[1] * s1 * r, pv.c[1] + pv.d[0] * s1 * r], d: pv.d }, { c: [nx.c[0] - nx.d[1] * s2 * r, nx.c[1] + nx.d[0] * s2 * r], d: nx.d });
      const cost = r => { const c = cen(r); if (!c) return 1e18; let e = 0; for (const q of a.pts) { const x = Math.hypot(q[0] - c[0], q[1] - c[1]) - r; e += x * x; } return e / a.pts.length; };
      let lo = a.r * 0.5, hi = a.r * 1.6; for (let k = 0; k < 40; k++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (cost(m1) < cost(m2)) hi = m2; else lo = m1; }
      const r = (lo + hi) / 2, c = cen(r); if (opts.dbg) console.log('  r', r.toFixed(2), 'cost', cost(r).toFixed(4), 'thr', (1.5 * (a.rms || 0.1) ** 2 + 0.01).toFixed(4)); if (c && cost(r) < 1.5 * (a.rms || 0.1) ** 2 + 0.01) { a.r = r; a.c = c; a.fillet = true; } } }
  // vertices
  const n = segs.length, V = [];
  for (let i = 0; i < n; i++) { const a = segs[i], b = segs[(i + 1) % n]; const near = [(a.p1[0] + b.p0[0]) / 2, (a.p1[1] + b.p0[1]) / 2]; let p = null;
    const tg = tol * 2.5; let tangentOK = false;
    if (a.t === 'L' && b.t === 'L') { const ang = Math.abs(a.d[0] * b.d[1] - a.d[1] * b.d[0]); if (ang > 0.035) p = interLL(a, b); }
    else if (a.t !== b.t) { const l = a.t === 'L' ? a : b, c = a.t === 'L' ? b : a; const dist = Math.abs((c.c[0] - l.c[0]) * l.d[1] - (c.c[1] - l.c[1]) * l.d[0]);
      if (Math.abs(dist - c.r) < tg) { p = projLine(l, c.c); tangentOK = true; } else p = interLC(l, c, near); }
    else { const d = Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]); if (Math.abs(d - (a.r + b.r)) < tg || Math.abs(d - Math.abs(a.r - b.r)) < tg) { const t = (a.r) / (d || 1) * (Math.abs(d - (a.r + b.r)) < tg ? 1 : (a.r > b.r ? 1 : -1)); p = [a.c[0] + (b.c[0] - a.c[0]) * t, a.c[1] + (b.c[1] - a.c[1]) * t]; } else p = interCC(a, b, near); }
    if (!p || (!tangentOK && Math.hypot(p[0] - near[0], p[1] - near[1]) > tol * 6)) { const pa = a.t === 'L' ? projLine(a, near) : projCirc(a, near), pb = b.t === 'L' ? projLine(b, near) : projCirc(b, near); p = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2]; }
    V.push(p); }
  const ents = [];
  for (let i = 0; i < n; i++) { const a = segs[i], p0 = V[(i - 1 + n) % n], p1 = V[i];
    if (a.t === 'L') ents.push({ type: 'LINE', p0, p1, snapped: !!a.snapped });
    else { // arc from p0 to p1 with sweep sign
      const ang0 = Math.atan2(p0[1] - a.c[1], p0[0] - a.c[0]), ang1 = Math.atan2(p1[1] - a.c[1], p1[0] - a.c[0]);
      let sw = ang1 - ang0; if (a.sweep > 0) { while (sw < 0) sw += 2 * Math.PI; } else { while (sw > 0) sw -= 2 * Math.PI; }
      // r from endpoints average
      const r = (Math.hypot(p0[0] - a.c[0], p0[1] - a.c[1]) + Math.hypot(p1[0] - a.c[0], p1[1] - a.c[1]) + 2 * a.r) / 4;
      ents.push({ type: 'ARC', c: a.c, r, p0, p1, a0: a.sweep > 0 ? ang0 : ang1, a1: a.sweep > 0 ? ang1 : ang0, ccw: a.sweep > 0, sweepDeg: Math.abs(sw) / D2R }); } }
  return ents;
}

/* ---------- section of one layer -> loops -> entities ---------- */
function layerModel(P, F, z0, z1, bb, opts) {
  const gap = z1 - z0, dz = Math.min(0.5, gap * 0.1), segs = [], mid = (z0 + z1) / 2, midSegs = [];
  for (const z of [mid - dz, mid, mid + dz]) sectionSegs(P, F, z, segs);
  sectionSegs(P, F, mid, midSegs);
  const res = opts.res || Math.min(0.4, Math.max(0.1, Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 900));
  const g = makeGrid(bb, res); const M = rasterize(segs, g); const tol = opts.tol || Math.max(0.15, res * 1.6);
  const base = { z0, z1, res, tol, outer: [], holes: [], open: [], segCount: segs.length / 4, segs };
  const attempts = [];
  const closedTry = r1 => {
    const out = Object.assign({}, base, { outer: [], holes: [], open: [], mode: 'closed r' + r1 });
    const S = solidMask(M, g, r1); const loops = traceLoops(S, g.W, g.H);
    for (const lp of loops) {
      const area = polyArea(lp) * res * res; if (Math.abs(area) < (opts.minArea || 1.5)) continue;
      let pts = lp.map(p => [g.x0 + p[0] * res, g.y0 + p[1] * res]);
      pts = resampleClosed(pts, Math.max(0.3, res * 2)); pts = smoothClosed(pts, 1);
      const n = pts.length, sh = res * 0.5, sm = [];
      for (let i = 0; i < n; i++) { const a = pts[(i - 2 + n) % n], b = pts[(i + 2) % n]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; sm.push([pts[i][0] + (dy / l) * sh, pts[i][1] - (dx / l) * sh]); }
      const item = { ents: closedEnts(sm, tol, opts), area, pts: sm };
      if (area > 0) out.outer.push(item); else out.holes.push(item);
    }
    return out;
  };
  const openTry = () => {
    const out = Object.assign({}, base, { outer: [], holes: [], open: [], mode: 'open' });
    const chains = chainSegments(midSegs, Math.max(0.02, res * 0.25));
    for (const ch of chains) {
      const rs = resampleOpen(ch, Math.max(0.3, res * 2)); if (rs.L < 3) continue;
      const closed = Math.hypot(ch[0][0] - ch[ch.length - 1][0], ch[0][1] - ch[ch.length - 1][1]) < Math.max(0.3, res * 3);
      if (closed && rs.L > 6) { const pts = smoothClosed(rs.pts.slice(0, -1), 1); out.open.push({ ents: closedEnts(pts, tol, opts), closed: true, area: 0 }); }
      else if (rs.pts.length > 4) out.open.push({ ents: buildOpen(smoothOpen(rs.pts, 1), tol, opts), closed: false, area: 0 });
    }
    return out;
  };
  const score = o => { const c = checkLayer(o); return c ? c.within015 * Math.min(1, (o.outer.length + o.open.length) / 1) : 0; };
  let best = null, bs = -1;
  for (const f of [() => closedTry(opts.close || 2), () => closedTry(1), openTry]) { const o = f(); const sc = score(o); o._score = sc; if (sc > bs) { bs = sc; best = o; } if (sc >= 0.85) break; }
  return best;
}
function closedEnts(sm, tol, opts) {
  const cf = fitCircle(sm);
  if (cf && cf.rms < tol * 0.35 && cf.max < tol * 0.9 && Math.abs(arcSpan(sm.concat([sm[0]]), cf.c)) > 1.9 * Math.PI) return [{ type: 'CIRCLE', c: cf.c, r: cf.r, rms: cf.rms }];
  let ents = buildChain(sm, tol, opts);
  ents = ents.filter(e => !(e.type === 'LINE' && Math.hypot(e.p1[0] - e.p0[0], e.p1[1] - e.p0[1]) < 1e-6));
  if (ents.length === 1 && ents[0].type === 'ARC' && Math.hypot(ents[0].p1[0] - ents[0].p0[0], ents[0].p1[1] - ents[0].p0[1]) < 1e-6) ents = [{ type: 'CIRCLE', c: ents[0].c, r: ents[0].r }];
  return ents;
}

/* ---------- 9: symmetry on holes ---------- */
function regularize(layer, opts) {
  const holes = []; const add = (L, ownerIdx) => {};
  const circ = []; for (const h of layer.holes) if (h.ents.length === 1 && h.ents[0].type === 'CIRCLE') circ.push(h.ents[0]);
  for (const o of layer.outer) if (o.ents.length === 1 && o.ents[0].type === 'CIRCLE') circ.push(o.ents[0]);
  // group equal diameters
  circ.sort((a, b) => a.r - b.r); const groups = [];
  for (const c of circ) { const g = groups.find(g => Math.abs(g.r - c.r) < 0.15); if (g) { g.list.push(c); g.r = g.list.reduce((s, x) => s + x.r, 0) / g.list.length; } else groups.push({ r: c.r, list: [c] }); }
  const info = [];
  for (const g of groups) { for (const c of g.list) c.rRaw = c.r; if (g.list.length > 1) for (const c of g.list) c.r = g.r; // equal-diameter symmetry
    const gi = { d: 2 * g.r, n: g.list.length, std: snapDia(2 * g.r), centers: g.list.map(c => c.c) };
    if (g.list.length >= 3) { const f = fitCircle(g.list.map(c => c.c)); if (f && f.rms < 0.2 && f.r > 2.5 * g.r && uniformAngles(g.list.map(c => c.c), f.c)) { gi.pcd = { c: f.c, r: f.r, rms: f.rms }; for (const c of g.list) { const dx = c.c[0] - f.c[0], dy = c.c[1] - f.c[1], l = Math.hypot(dx, dy); c.c = [f.c[0] + dx / l * f.r, f.c[1] + dy / l * f.r]; } gi.centers = g.list.map(c => c.c); } }
    info.push(gi); }
  return info;
}
function uniformAngles(cs, c) { const a = cs.map(p => Math.atan2(p[1] - c[1], p[0] - c[0])).sort((x, y) => x - y); const n = a.length; for (let i = 0; i < n; i++) { let d = (a[(i + 1) % n] - a[i] + 4 * Math.PI) % (2 * Math.PI); if (n > 1 && i === n - 1 && d === 0) d = 2 * Math.PI; if (Math.abs(d - 2 * Math.PI / n) > 6 * D2R) return false; } return true; }
function snapDia(d) { const h = Math.round(d * 2) / 2; if (Math.abs(d - h) < 0.12) return h; return Math.round(d * 10) / 10; }

/* ---------- 10: check against scan section ---------- */
function sampleEnts(ents, step) {
  const pts = [];
  for (const e of ents) {
    if (e.type === 'LINE') { const l = Math.hypot(e.p1[0] - e.p0[0], e.p1[1] - e.p0[1]), n = Math.max(1, Math.ceil(l / step)); for (let i = 0; i <= n; i++) pts.push([e.p0[0] + (e.p1[0] - e.p0[0]) * i / n, e.p0[1] + (e.p1[1] - e.p0[1]) * i / n]); }
    else if (e.type === 'ARC') { const n = Math.max(2, Math.ceil(e.r * e.sweepDeg * D2R / step)); for (let i = 0; i <= n; i++) { const a = e.a0 + (e.sweepDeg > 359.9 ? 2 * Math.PI : ((e.a1 - e.a0) + 4 * Math.PI) % (2 * Math.PI)) * i / n; pts.push([e.c[0] + e.r * Math.cos(a), e.c[1] + e.r * Math.sin(a)]); } }
    else { const n = Math.max(16, Math.ceil(2 * Math.PI * e.r / step)); for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([e.c[0] + e.r * Math.cos(a), e.c[1] + e.r * Math.sin(a)]); } } }
  return pts;
}
function checkLayer(layer) {
  const all = []; for (const it of layer.outer.concat(layer.holes, layer.open || [])) for (const p of sampleEnts(it.ents, 0.1)) all.push(p);
  if (!all.length) return null; const cell = 2, H = new Map(); const k = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  for (const p of all) { const kk = k(p[0], p[1]); if (!H.has(kk)) H.set(kk, []); H.get(kk).push(p); }
  const ds = []; const S = layer.segs;
  for (let i = 0; i < S.length; i += 4 * 3) { const x = (S[i] + S[i + 2]) / 2, y = (S[i + 1] + S[i + 3]) / 2; let b = 1e9; const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const l = H.get((cx + dx) + ',' + (cy + dy)); if (l) for (const p of l) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < b) b = d; } }
    ds.push(b); }
  ds.sort((a, b) => a - b); const q = f => ds[Math.min(ds.length - 1, Math.floor(f * ds.length))];
  return { median: q(0.5), p95: q(0.95), within015: ds.filter(d => d < 0.15).length / ds.length, n: ds.length };
}

/* ---------- DXF ---------- */
function toDXF(model) {
  const L = []; const w = (c, v) => { L.push(String(c), String(v)); };
  w(0, 'SECTION'); w(2, 'HEADER'); w(9, '$ACADVER'); w(1, 'AC1009'); w(9, '$INSUNITS'); w(70, 4); w(0, 'ENDSEC');
  const names = model.layers.map((l, i) => 'LAYER_' + (i + 1) + '_z' + l.z0.toFixed(1) + '_' + l.z1.toFixed(1));
  w(0, 'SECTION'); w(2, 'TABLES'); w(0, 'TABLE'); w(2, 'LAYER'); w(70, names.length + 1);
  const cols = [5, 3, 1, 6, 4, 2, 7]; names.concat(['NOTES']).forEach((nm, i) => { w(0, 'LAYER'); w(2, nm); w(70, 0); w(62, cols[i % cols.length]); w(6, 'CONTINUOUS'); });
  w(0, 'ENDTAB'); w(0, 'ENDSEC'); w(0, 'SECTION'); w(2, 'ENTITIES');
  const f = v => v.toFixed(4);
  model.layers.forEach((ly, li) => { const nm = names[li], el = model.feature ? f(ly.z0) : 0;
    for (const it of ly.outer.concat(ly.holes, ly.open || [])) for (const e of it.ents) {
      if (e.type === 'LINE') { w(0, 'LINE'); w(8, nm); w(10, f(e.p0[0])); w(20, f(e.p0[1])); w(30, el); w(11, f(e.p1[0])); w(21, f(e.p1[1])); w(31, el); }
      else if (e.type === 'ARC' && e.sweepDeg > 359.9) { w(0, 'CIRCLE'); w(8, nm); w(10, f(e.c[0])); w(20, f(e.c[1])); w(30, el); w(40, f(e.r)); }
      else if (e.type === 'ARC') { w(0, 'ARC'); w(8, nm); w(10, f(e.c[0])); w(20, f(e.c[1])); w(30, el); w(40, f(e.r)); w(50, f(((e.a0 / D2R) % 360 + 360) % 360)); w(51, f(((e.a1 / D2R) % 360 + 360) % 360)); }
      else { w(0, 'CIRCLE'); w(8, nm); w(10, f(e.c[0])); w(20, f(e.c[1])); w(30, el); w(40, f(e.r)); } } });
  let ty = model.bbox.y0 - 8; const note = t => { w(0, 'TEXT'); w(8, 'NOTES'); w(10, f(model.bbox.x0)); w(20, f(ty)); w(30, 0); w(40, 2.5); w(1, t); ty -= 4; };
  note('Z levels: ' + model.levels.map(l => l.z.toFixed(2)).join(', '));
  model.layers.forEach((ly, i) => { for (const g of ly.holeInfo || []) note(names[i] + ' (t=' + (ly.z1 - ly.z0).toFixed(1) + '): ' + g.n + 'x D' + g.std.toFixed(2) + (g.pcd ? ' on PCD ' + (2 * g.pcd.r).toFixed(2) : '')); });
  w(0, 'ENDSEC'); w(0, 'EOF'); return L.join('\n');
}

/* ---------- main ---------- */

/* ---------- 9b: automatic Z layering by silhouette change (castings / non-prismatic parts) ---------- */
function autoLevels(P, F, bb, fd2, opts) {
  const log = opts.log || (() => { });
  let zmin = Infinity, zmax = -Infinity; const n = P.length / 3; for (let i = 0; i < n; i++) { const z = P[3 * i + 2]; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
  const step = opts.alStep || 1.0, res = opts.alRes || Math.max(0.5, Math.hypot(bb.x1 - bb.x0, bb.y1 - bb.y0) / 600), thr = opts.alThr || 0.035, minT = opts.alMin || 1.5;
  const g = makeGrid(bb, res), zs = [], masks = [];
  for (let z = zmin + step * 0.5; z < zmax; z += step) { const segs = []; sectionSegs(P, F, z, segs); const S = solidMask(rasterize(segs, g), g, 2); zs.push(z); masks.push(S); }
  const cnt = S => { let c = 0; for (let i = 0; i < S.length; i++) if (S[i]) c++; return c; };
  const diff = (A, B) => { let d = 0, a = 0; for (let i = 0; i < A.length; i++) { if (A[i]) a++; if ((A[i] ? 1 : 0) !== (B[i] ? 1 : 0)) d++; } return d / Math.max(1, a); };
  const cuts = [zmin]; let ref = 0;
  for (let i = 1; i < zs.length; i++) {
    if (diff(masks[ref], masks[i]) > thr && diff(masks[ref], masks[Math.min(zs.length - 1, i + 1)]) > thr) { // persistent change
      const zc = (zs[i - 1] + zs[i]) / 2; if (zc - cuts[cuts.length - 1] >= minT) { cuts.push(zc); ref = i; }
    }
  }
  cuts.push(zmax);
  // snap cuts to nearby flat levels
  const flat = zLevels(P, F, fd2, opts.minGap || 0.8).map(l => l.z);
  const snapped = cuts.map((z, i) => { if (i === 0 || i === cuts.length - 1) return z; let b = z, bd = 1.6; for (const f of flat) if (Math.abs(f - z) < bd) { bd = Math.abs(f - z); b = f; } return b; });
  for (const f of flat) if (!snapped.some(z => Math.abs(z - f) < (opts.minGap || 0.8))) snapped.push(f);
  snapped.sort((a, b) => a - b); const out = [snapped[0]]; for (let i = 1; i < snapped.length; i++) if (snapped[i] - out[out.length - 1] >= (opts.minGap || 0.8)) out.push(snapped[i]);
  log('autoLevels', out.map(z => z.toFixed(1)).join(','));
  return out.map(z => ({ z, area: 0 }));
}
function run(V, F, opts) {
  opts = opts || {}; const log = opts.log || (() => { });
  const evalAxis = k => {
    let r = run1(V, F, opts, 0, k);
    if (!opts.noRefine) { let sx = 0, sy = 0, sw = 0; for (const ly of r.layers) for (const it of ly.outer.concat(ly.holes, ly.open)) for (const e of it.ents) if (e.type === 'LINE') { const dx = e.p1[0] - e.p0[0], dy = e.p1[1] - e.p0[1], l = Math.hypot(dx, dy); if (l < 8) continue; const th = Math.atan2(dy, dx); sx += l * l * Math.cos(4 * th); sy += l * l * Math.sin(4 * th); sw += l * l; }
      if (sw > 0) { const dl = Math.atan2(sy, sx) / 4; if (Math.abs(dl) > 0.04 * D2R && Math.abs(dl) < 3 * D2R) { const r2 = run1(V, F, opts, dl, k); r2.refinedDeg = dl / D2R; r = r2; } } }
    let sc = 0; for (const ly of r.layers) { const th = ly.z1 - ly.z0; for (const it of ly.outer) sc += th * it.area; for (const it of ly.open) { let L = 0; for (const e of it.ents) L += e.type === 'LINE' ? Math.hypot(e.p1[0] - e.p0[0], e.p1[1] - e.p0[1]) : e.type === 'ARC' ? e.r * e.sweepDeg * D2R : 2 * Math.PI * e.r; sc += th * L * 0.5; } if (ly.check) sc *= (0.5 + 0.5 * ly.check.within015); }
    r.axisIdx = k; r.score = sc; return r; };
  if (opts.axisIdx != null) return evalAxis(opts.axisIdx);
  const first = evalAxis(0); const scores = [first.score]; let best = first;
  const nd = Math.min(3, first.dirs.length);
  for (let k = 1; k < nd; k++) { log('axis', k); const r = evalAxis(k); scores.push(r.score); if (r.score > best.score * 1.05) best = r; }
  best.axisScores = scores; return best;
}
function run1(V, F, opts, rotAdd, axisIdx) {
  opts = opts || {}; const log = opts.log || (() => { }); const t0 = Date.now();
  const fd = faceData(V, F); log('normals', fd.m);
  const dirs = dominantDirs(fd, 8, 0.985, 1); log('directions', dirs.map(d => Math.round(d.area)));
  const fr = buildFrame(fd, dirs, axisIdx || 0);
  if (rotAdd) { const c = Math.cos(rotAdd), sn = Math.sin(rotAdd), u = fr.R[0], v = fr.R[1]; fr.R = [[u[0] * c + v[0] * sn, u[1] * c + v[1] * sn, u[2] * c + v[2] * sn], [v[0] * c - u[0] * sn, v[1] * c - u[1] * sn, v[2] * c - u[2] * sn], fr.R[2]]; }
  let c = [0, 0, 0]; const n = V.length / 3; for (let i = 0; i < n; i++) { c[0] += V[3 * i]; c[1] += V[3 * i + 1]; c[2] += V[3 * i + 2]; } c = c.map(v => v / n);
  let P = transform(V, fr.R, c);
  { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1]; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    if (b1 - b0 > a1 - a0) { fr.R = [fr.R[1], [-fr.R[0][0], -fr.R[0][1], -fr.R[0][2]], fr.R[2]]; fr.swapped = true; P = transform(V, fr.R, c); } }
  const fd2 = faceData(P, F);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bbox = { x0, y0, x1, y1 };
  const levels = opts.autoLevels ? autoLevels(P, F, bbox, fd2, opts) : zLevels(P, F, fd2, opts.minGap || 0.8); log('levels', levels.map(l => l.z.toFixed(2)));
  const layers = [];
  for (let i = 0; i + 1 < levels.length; i++) { const z0 = levels[i].z, z1 = levels[i + 1].z; if (z1 - z0 < (opts.minGap || 0.8)) continue;
    const ly = layerModel(P, F, z0, z1, bbox, opts); ly.holeInfo = regularize(ly, opts); ly.check = checkLayer(ly); layers.push(ly); log('layer', z0.toFixed(2), z1.toFixed(2), ly.outer.length, ly.holes.length); }
  // through-hole matching across layers
  const holeKey = ly => ly.holes.filter(h => h.ents.length === 1 && h.ents[0].type === 'CIRCLE').map(h => h.ents[0]);
  if (layers.length) { const base = holeKey(layers[0]); for (const h of base) { h.layers = layers.filter(ly => holeKey(ly).some(o => Math.hypot(o.c[0] - h.c[0], o.c[1] - h.c[1]) < 0.4 && Math.abs(o.r - h.r) < 0.5)).length; h.through = h.layers === layers.length; } }
  for (const ly of layers) { const gs = {}; for (const h of ly.holes) if (h.ents.length === 1 && h.ents[0].type === 'CIRCLE' && !h.bore) { const k = (2 * h.ents[0].r).toFixed(1); (gs[k] = gs[k] || []).push(2 * h.ents[0].r); }
    ly.holeInfo = Object.keys(gs).map(k => ({ n: gs[k].length, std: gs[k].reduce((a, b) => a + b, 0) / gs[k].length })); }
  const stp = Math.max(1, Math.floor(n / 70000)), Ps = []; for (let i = 0; i < n; i += stp) Ps.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]);
  return { frame: fr, c, levels, layers, bbox, dirs, Ps: Float32Array.from(Ps), ms: Date.now() - t0, size: [x1 - x0, y1 - y0, levels.length ? levels[levels.length - 1].z - levels[0].z : 0] };
}

function parseOBJ(text) {
  const vs = [], fs = []; const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) { const l = lines[i]; if (l.charCodeAt(0) === 118 && l.charCodeAt(1) === 32) { const p = l.trim().split(/\s+/); vs.push(+p[1], +p[2], +p[3]); } else if (l.charCodeAt(0) === 102 && l.charCodeAt(1) === 32) { const p = l.trim().split(/\s+/).slice(1).map(s => { let k = parseInt(s, 10); return k < 0 ? vs.length / 3 + k : k - 1; }); for (let k = 1; k + 1 < p.length; k++) fs.push(p[0], p[k], p[k + 1]); } }
  return { V: Float64Array.from(vs), F: Uint32Array.from(fs) };
}

const earcutFn=(function(){const E={};(function(t){"use strict";const n=new Set,e=[];let r=!1;function x(t,n,e,r,x){let o=null;if(x===D(t,n,e,r)>0)for(let x=n;x<e;x+=r)o=q(x/r|0,t[x],t[x+1],o);else for(let x=e-r;x>=n;x-=r)o=q(x/r|0,t[x],t[x+1],o);return o&&S(o,o.next)&&(B(o),o=o.next),o}function o(t,e=t){const x=e===t;let o,i=t;do{o=!1,i===i.next||0!==n.size&&n.has(i)||!S(i,i.next)&&0!==P(i.prev,i,i.next)?(x||i!==e)&&(i=i.next,o=!x):((x||i===e)&&(e=i.prev),r=!0,B(i),i=i.prev,o=!0)}while(o||i!==e);return e}function i(t,n,e,x,i){i&&function(t,n,e,r){let x=t,o=0;do{x.z=k(x.x,x.y,n,e,r),b[o++]=x,x=x.next}while(x!==t);!function(t){if(t<=32){for(let n=1;n<t;n++){const t=b[n],e=t.z;let r=n-1;for(;r>=0&&b[r].z>e;)b[r+1]=b[r],r--;b[r+1]=t}return}z.length<t&&(z=new Uint32Array(t),U=new Uint32Array(t),A=new Array(t));for(let n=0;n<t;n++)z[n]=b[n].z;j(t,b,z,A,U,0),j(t,A,U,b,z,8),j(t,b,z,A,U,16),j(t,A,U,b,z,24)}(o);let i=null;for(let t=0;t<o;t++){const n=b[t];n.prevZ=i,i&&(i.nextZ=n),i=n}i.nextZ=null,b.fill(null,0,o),A.fill(null,0,o)}(t,e,x,i);let y=t,s=!1,h=!!i&&function(t){let n=t;do{if(P(n.prev,n,n.next)>=0)return!1;n=n.next}while(n!==t);return!0}(t);for(;t.prev!==t.next;){const a=t.prev,p=t.next;if(P(a,t,p)<0&&(h||(i?f(t,e,x,i):l(t))))n.push(a.i,t.i,p.i),B(t),t=p,y=p;else if(h=!1,(t=p)===y){if(r=!1,t=o(t),r){y=t;continue}if(!s){y=t=u(t,n),s=!0;continue}c(t);break}}}function l(t){const n=t.prev,e=t,r=t.next,x=n.x,o=e.x,i=r.x,l=n.y,f=e.y,u=r.y,c=Math.min(x,o,i),y=Math.min(l,f,u),s=Math.max(x,o,i),h=Math.max(l,f,u);let a=r.next;for(;a!==n;){if(a.x>=c&&a.x<=s&&a.y>=y&&a.y<=h&&(x!==a.x||l!==a.y)&&N(x,l,o,f,i,u,a.x,a.y)&&P(a.prev,a,a.next)>=0)return!1;a=a.next}return!0}function f(t,n,e,r){const x=t.prev,o=t,i=t.next,l=x.x,f=o.x,u=i.x,c=x.y,y=o.y,s=i.y,h=Math.min(l,f,u),a=Math.min(c,y,s),p=Math.max(l,f,u),v=Math.max(c,y,s),M=k(h,a,n,e,r),d=k(p,v,n,e,r);let g=t.prevZ;for(;g&&g.z>=M;){if(g.x>=h&&g.x<=p&&g.y>=a&&g.y<=v&&g!==i&&(l!==g.x||c!==g.y)&&N(l,c,f,y,u,s,g.x,g.y)&&P(g.prev,g,g.next)>=0)return!1;g=g.prevZ}let m=t.nextZ;for(;m&&m.z<=d;){if(m.x>=h&&m.x<=p&&m.y>=a&&m.y<=v&&m!==i&&(l!==m.x||c!==m.y)&&N(l,c,f,y,u,s,m.x,m.y)&&P(m.prev,m,m.next)>=0)return!1;m=m.nextZ}return!0}function u(t,n){let e=t,r=!1;do{const x=e.prev,o=e.next.next;T(x,e,e.next,o,!1)&&E(x,o)&&E(o,x)&&(n.push(x.i,e.i,o.i),B(e),B(e.next),e=t=o,r=!0),e=e.next}while(e!==t);return r?o(e):e}function c(t){let n=t;do{let t=n.next.next;for(;t!==n.prev;){if(n.i!==t.i&&O(n,t)){let r=L(n,t);return n=o(n,n.next),r=o(r,r.next),void e.push(r,n)}t=t.next}n=n.next}while(n!==t)}let y=!1;function s(t,n){return t.x-n.x||t.y-n.y||(t.next.y-t.y)/(t.next.x-t.x)-(n.next.y-n.y)/(n.next.x-n.x)}function h(t,n){const e=function(t,n){let e=n;const r=t.x,x=t.y;let o,i=-1/0;if(S(t,e))return e;for(let n=0,l=0;n<v;n++,l+=4){if(x<p[l+1]||x>p[l+3]||p[l]>r||p[l+2]<=i)continue;const f=m(n);e=w(n);do{if(S(t,e.next))return e.next;if(x<=e.y&&x>=e.next.y&&e.next.y!==e.y){const t=e.x+(x-e.y)*(e.next.x-e.x)/(e.next.y-e.y);if(t<=r&&t>i&&(i=t,o=e.x<e.next.x?e:e.next,t===r))return o}e=e.next}while(e!==f)}if(!o)return null;const l=o.x,f=o.y,u=Math.min(x,f),c=Math.max(x,f);let y=1/0;for(let n=0,s=0;n<v;n++,s+=4){if(p[s+2]<l||p[s]>r||p[s+3]<u||p[s+1]>c)continue;const h=m(n);e=w(n);do{if(r>=e.x&&e.x>=l&&r!==e.x&&N(x<f?r:i,x,l,f,x<f?i:r,x,e.x,e.y)){const n=Math.abs(x-e.y)/(r-e.x);(E(e,t)||e.y===x&&e.next.y===x&&e.next.x>r)&&(n<y||n===y&&(e.x>o.x||e.x===o.x&&Z(o,e)))&&(o=e,y=n)}e=e.next}while(e!==h)}return o}(t,n);if(!e)return n;const r=L(e,t);g(e,r.next.next),o(r.prev,r);const x=e.prev;return 0===P(x,e,t)&&(x.x-e.x)*(t.x-e.x)+(x.y-e.y)*(t.y-e.y)<0?e:o(e,e.next)}const a=16;let p=new Float64Array(0),v=0;const M=[],d=[];function g(t,n){let e=t;do{const t=v++;M[t]=e;let r=e.x,x=e.y,o=e.x,i=e.y,l=0;do{const n=e.next;e.z=t,n.x<r&&(r=n.x),n.x>o&&(o=n.x),n.y<x&&(x=n.y),n.y>i&&(i=n.y),e=n}while(++l<a&&e!==n);d[t]=e;const f=4*t;p[f]=r,p[f+1]=x,p[f+2]=o,p[f+3]=i}while(e!==n)}function m(t){let n=d[t];for(;n.prev.next!==n;)n=n.next;return d[t]=n,n}function w(t){let n=M[t];for(;n.prev.next!==n;)n=n.next;return M[t]=n,n}function Z(t,n){return P(t.prev,t,n.prev)<0&&P(n.next,t,t.next)<0}const b=[];let A=[],z=new Uint32Array(0),U=new Uint32Array(0);const I=new Uint32Array(256);function j(t,n,e,r,x,o){I.fill(0);for(let n=0;n<t;n++)I[e[n]>>>o&255]++;let i=0;for(let t=0;t<256;t++){const n=I[t];I[t]=i,i+=n}for(let i=0;i<t;i++){const t=e[i],l=I[t>>>o&255]++;r[l]=n[i],x[l]=t}}function k(t,n,e,r,x){return(t=1431655765&((t=858993459&((t=252645135&((t=16711935&((t=(t-e)*x|0)|t<<8))|t<<4))|t<<2))|t<<1))|(n=1431655765&((n=858993459&((n=252645135&((n=16711935&((n=(n-r)*x|0)|n<<8))|n<<4))|n<<2))|n<<1))<<1}function F(t){let n=t,e=t;do{(n.x<e.x||n.x===e.x&&n.y<e.y)&&(e=n),n=n.next}while(n!==t);return e}function N(t,n,e,r,x,o,i,l){return(x-i)*(n-l)>=(t-i)*(o-l)&&(t-i)*(r-l)>=(e-i)*(n-l)&&(e-i)*(o-l)>=(x-i)*(r-l)}function O(t,n){const e=S(t,n)&&P(t.prev,t,t.next)>0&&P(n.prev,n,n.next)>0;return t.next.i!==n.i&&(e||E(t,n)&&E(n,t)&&(0!==P(t.prev,t,n.prev)||0!==P(t,n.prev,n)))&&!function(t,n){const e=Math.min(t.x,n.x),r=Math.max(t.x,n.x),x=Math.min(t.y,n.y),o=Math.max(t.y,n.y);let i=t;do{const l=i.next;if(i.x>r&&l.x>r||i.x<e&&l.x<e||i.y>o&&l.y>o||i.y<x&&l.y<x)i=l;else{if(i.i!==t.i&&l.i!==t.i&&i.i!==n.i&&l.i!==n.i&&T(i,l,t,n))return!0;i=l}}while(i!==t);return!1}(t,n)&&(e||function(t,n){let e=t,r=!1;const x=(t.x+n.x)/2,o=(t.y+n.y)/2;do{const t=e.next;e.y>o!=t.y>o&&x<(t.x-e.x)*(o-e.y)/(t.y-e.y)+e.x&&(r=!r),e=t}while(e!==t);return r}(t,n))}function P(t,n,e){return(n.y-t.y)*(e.x-n.x)-(n.x-t.x)*(e.y-n.y)}function S(t,n){return t.x===n.x&&t.y===n.y}function T(t,n,e,r,x=!0){const o=P(t,n,e),i=P(t,n,r),l=P(e,r,t),f=P(e,r,n);return(o>0&&i<0||o<0&&i>0)&&(l>0&&f<0||l<0&&f>0)||!!x&&(!(0!==o||!_(t,e,n))||(!(0!==i||!_(t,r,n))||(!(0!==l||!_(e,t,r))||!(0!==f||!_(e,n,r)))))}function _(t,n,e){return n.x<=Math.max(t.x,e.x)&&n.x>=Math.min(t.x,e.x)&&n.y<=Math.max(t.y,e.y)&&n.y>=Math.min(t.y,e.y)}function E(t,n){return P(t.prev,t,t.next)<0?P(t,n,t.next)>=0&&P(t,t.prev,n)>=0:P(t,n,t.prev)<0||P(t,t.next,n)<0}function L(t,n){const e=C(t.i,t.x,t.y),r=C(n.i,n.x,n.y),x=t.next,o=n.prev;return t.next=n,n.prev=t,e.next=x,x.prev=e,r.next=e,e.prev=r,o.next=r,r.prev=o,r}function q(t,n,e,r){const x=C(t,n,e);return r?(x.next=r.next,x.prev=r,r.next.prev=x,r.next=x):(x.prev=x,x.next=x),x}function B(t){t.next.prev=t.prev,t.prev.next=t.next,t.prevZ&&(t.prevZ.nextZ=t.nextZ),t.nextZ&&(t.nextZ.prevZ=t.prevZ),y&&function(t,n){const e=4*t.z;n.x<p[e]&&(p[e]=n.x),n.y<p[e+1]&&(p[e+1]=n.y),n.x>p[e+2]&&(p[e+2]=n.x),n.y>p[e+3]&&(p[e+3]=n.y)}(t.prev,t.next)}function C(t,n,e){return{i:t,x:n,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null}}function D(t,n,e,r){let x=0;for(let o=n,i=e-r;o<e;o+=r)x+=(t[i]-t[o])*(t[o+1]+t[i+1]),i=o;return x}let G,H,J,K,Q,R=0,V=0;function W(t,n,e,r,x,o){return(e-t)*(o-n)-(r-n)*(x-t)}function X(t,n,e,r,x,o,i,l){const f=t-i,u=n-l,c=e-i,y=r-l,s=x-i,h=o-l,a=f*f+u*u,p=c*c+y*y,v=s*s+h*h,M=a+p+v;return f*(y*v-p*h)-u*(c*v-p*s)+a*(c*h-y*s)<=1e-13*M*M}function Y(t){return t-t%3+(t+1)%3}t.default=function(t,r,l=2){const f=r&&r.length,u=f?r[0]*l:t.length;n.size&&n.clear();let c=x(t,0,u,l,!0);const M=[];if(!c||c.next===c.prev)return M;let d=0,m=0,w=0;if(f&&(c=function(t,e,r,i){const l=[];for(let r=0,o=e.length;r<o;r++){const f=x(t,e[r]*i,r<o-1?e[r+1]*i:t.length,i,!1);f===f.next&&n.add(f),l.push(F(f))}l.sort(s),function(t,n){const e=Math.ceil((t+2*n)/a)+n+2;p.length<4*e&&(p=new Float64Array(4*e));v=0}(t.length/i,e.length),g(r,r),y=!0;for(let t=0;t<l.length;t++)r=h(l[t],r);return y=!1,o(r)}(t,r,c,l)),t.length>80*l){d=t[0],m=t[1];let n=d,e=m;for(let r=l;r<u;r+=l){const x=t[r],o=t[r+1];x<d&&(d=x),o<m&&(m=o),x>n&&(n=x),o>e&&(e=o)}w=Math.max(n-d,e-m),w=0!==w?32767/w:0}for(i(c,M,d,m,w);e.length;)i(e.pop(),M,d,m,w);return M},t.deviation=function(t,n,e,r){const x=n&&n.length,o=x?n[0]*e:t.length;let i=Math.abs(D(t,0,o,e));if(x)for(let r=0,x=n.length;r<x;r++){const o=n[r]*e,l=r<x-1?n[r+1]*e:t.length;i-=Math.abs(D(t,o,l,e))}let l=0;for(let n=0;n<r.length;n+=3){const x=r[n]*e,o=r[n+1]*e,i=r[n+2]*e;l+=Math.abs((t[x]-t[i])*(t[o+1]-t[x+1])-(t[x]-t[o])*(t[i+1]-t[x+1]))}if(0===l){let n=0;for(let r=0;r<t.length;r+=e)n=Math.max(n,Math.abs(t[r]),Math.abs(t[r+1]));return Math.abs(i)<=t.length*n*n*Number.EPSILON?0:1}return Math.abs((l-i)/i)},t.flatten=function(t){const n=[],e=[],r=t[0][0].length;let x=0;for(const o of t){for(const t of o)for(let e=0;e<r;e++)n.push(t[e]);x&&o.length&&e.push(x),x+=o.length}return{vertices:n,holes:e,dimensions:r}},t.refine=function(t,n,e=2){const r=t,x=r.length;if(x<6)return;let o=!1;for(let t=0,i=0;0===i&&t<x;t+=3){const x=r[t]*e,l=r[t+1]*e,f=r[t+2]*e;i=W(n[x],n[x+1],n[l],n[l+1],n[f],n[f+1]),o=i<0}!function(t){(!G||G.length<t)&&(G=new Int32Array(t));(!H||H.length<t)&&(H=new Int32Array(t));(!Q||Q.length<t)&&(Q=new Uint8Array(t));let n=1;for(;n<4*t;)n<<=1;(!J||J.length<n)&&(J=new Int32Array(n),K=new Uint32Array(n));R=n-1}(x),V++,H.fill(-1,0,x);let i=0;for(let t=0;t<x;t++){const n=r[t],e=r[Y(t)],x=n<e?n:e,o=n<e?e:n;let l=(Math.imul(x,2654435761)^Math.imul(o,2246822507))&R;for(;K[l]===V;){const n=J[l];if(-1!==n){const e=r[n],f=r[Y(n)];if(e===x&&f===o||e===o&&f===x){H[t]=n,H[n]=t,J[l]=-1,Q[n]=1,G[i++]=n;break}}l=l+1&R}K[l]!==V&&(J[l]=t,K[l]=V)}for(;i>0;){const t=G[--i];Q[t]=0;const x=H[t];if(-1===x)continue;const l=t-t%3,f=x-x%3,u=l+(t+2)%3,c=l+(t+1)%3,y=f+(x+2)%3,s=f+(x+1)%3,h=r[u],a=r[o?c:t],p=r[o?t:c],v=r[y],M=n[h*e],d=n[h*e+1],g=n[a*e],m=n[a*e+1],w=n[p*e],Z=n[p*e+1],b=n[v*e],A=n[v*e+1];if(!X(M,d,g,m,w,Z,b,A)&&W(M,d,g,m,b,A)>0&&W(M,d,b,A,w,Z)>0){r[t]=v,r[x]=h;const n=H[y],e=H[u];H[t]=n,-1!==n&&(H[n]=t),H[x]=e,-1!==e&&(H[e]=x),H[u]=y,H[y]=u,-1!==n&&0===Q[t]&&(Q[t]=1,G[i++]=t),-1!==e&&0===Q[x]&&(Q[x]=1,G[i++]=x),-1!==H[c]&&0===Q[c]&&(Q[c]=1,G[i++]=c),-1!==H[s]&&0===Q[s]&&(Q[s]=1,G[i++]=s)}}},Object.defineProperty(t,"__esModule",{value:!0})})(E);return E.default;})();
/* ---------- 10: feature solid (castings / non-prismatic parts): silhouettes -> intervals -> prisms with holes ---------- */
function boxDil(M, W, H, r) {
  const T = new Int32Array(M.length), S = new Uint8Array(M.length);
  for (let y = 0; y < H; y++) { const o = y * W; let acc = 0; const pre = new Int32Array(W + 1); for (let x = 0; x < W; x++) { acc += M[o + x]; pre[x + 1] = acc; }
    for (let x = 0; x < W; x++) { const a = Math.max(0, x - r), b = Math.min(W, x + r + 1); T[o + x] = pre[b] - pre[a]; } }
  const pre = new Int32Array(H + 1);
  for (let x = 0; x < W; x++) { let acc = 0; for (let y = 0; y < H; y++) { acc += T[y * W + x] > 0 ? 1 : 0; pre[y + 1] = acc; }
    for (let y = 0; y < H; y++) { const a = Math.max(0, y - r), b = Math.min(H, y + r + 1); S[y * W + x] = pre[b] - pre[a] > 0 ? 1 : 0; } }
  return S;
}
function boxEro(M, W, H, r) { const I = new Uint8Array(M.length); for (let i = 0; i < M.length; i++) I[i] = M[i] ? 0 : 1; const D = boxDil(I, W, H, r); for (let i = 0; i < M.length; i++) D[i] = D[i] ? 0 : 1; return D; }
function closeM(M, W, H, r) { return boxEro(boxDil(M, W, H, r), W, H, r); }
function openM(M, W, H, r) { return boxDil(boxEro(M, W, H, r), W, H, r); }
function fillM(D, W, H) { const O = floodOutside(D, W, H), o = new Uint8Array(D.length); for (let i = 0; i < D.length; i++) o[i] = O[i] ? 0 : 1; return o; }
function cnt(M) { let s = 0; for (let i = 0; i < M.length; i++) s += M[i]; return s; }
function subLoops(M, W, H, blurN) { // sub-pixel contours: box-blur the mask, marching squares at 0.5, chained into closed loops (pixel units)
  let A = Float32Array.from(M); for (let it = 0; it < (blurN == null ? 2 : blurN); it++) { const B = new Float32Array(A.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, k = 0; for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; s += A[yy * W + xx]; k++; } } B[y * W + x] = s / 9; } A = B; }
  const pt = (id) => { const e = id & 1, c = id >> 1, x = c % W, y = (c / W) | 0; if (e === 0) { const v0 = A[y * W + x], v1 = A[y * W + x + 1]; return [x + 0.5 + (0.5 - v0) / (v1 - v0), y + 0.5]; } const v0 = A[y * W + x], v1 = A[(y + 1) * W + x]; return [x + 0.5, y + 0.5 + (0.5 - v0) / (v1 - v0)]; };
  const adj = new Map(); const add = (p, q) => { if (!adj.has(p)) adj.set(p, []); if (!adj.has(q)) adj.set(q, []); adj.get(p).push(q); adj.get(q).push(p); };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = A[y * W + x] >= 0.5 ? 1 : 0, b = A[y * W + x + 1] >= 0.5 ? 1 : 0, c = A[(y + 1) * W + x + 1] >= 0.5 ? 1 : 0, d = A[(y + 1) * W + x] >= 0.5 ? 1 : 0, k = a | b << 1 | c << 2 | d << 3; if (k === 0 || k === 15) continue;
    const base = (y * W + x) * 2, T = base * 1, Rr = ((y * W + x + 1) * 2) | 1, Bt = (((y + 1) * W + x) * 2), Lf = base | 1;
    const seg = { 1: [[Lf, T]], 2: [[T, Rr]], 3: [[Lf, Rr]], 4: [[Rr, Bt]], 5: [[Lf, T], [Rr, Bt]], 6: [[T, Bt]], 7: [[Lf, Bt]], 8: [[Lf, Bt]], 9: [[T, Bt]], 10: [[T, Rr], [Lf, Bt]], 11: [[Rr, Bt]], 12: [[Lf, Rr]], 13: [[T, Rr]], 14: [[Lf, T]] }[k];
    for (const [p, q] of seg) add(p, q); }
  const seen = new Set(), loops = [];
  for (const [s0] of adj) { if (seen.has(s0)) continue; const lp = []; let prev = -1, cur = s0; let guard = 0;
    while (guard++ < 5e6) { seen.add(cur); lp.push(pt(cur)); const nb = adj.get(cur); let nx = nb[0] === prev && nb.length > 1 ? nb[1] : nb[0]; if (nb.length === 2 && nb[0] === prev) nx = nb[1]; if (nx === s0 || seen.has(nx)) break; prev = cur; cur = nx; }
    if (lp.length > 8) loops.push(lp); }
  return loops.map(lp => polyArea(lp) < 0 ? lp.reverse() : lp);
}
function maskItems(S, g, tol, opts, minFrac) {
  const loops = (opts.subpixel === false ? traceLoops(S, g.W, g.H) : subLoops(S, g.W, g.H)), res = g.res, out = []; let amax = 0;
  const L = loops.map(lp => ({ lp, area: polyArea(lp) * res * res })); for (const l of L) if (l.area > amax) amax = l.area;
  for (const { lp, area } of L) { if (area <= 0 || area < Math.max(opts.minArea || 3, amax * (minFrac == null ? 0.005 : minFrac))) continue;
    let pts = lp.map(p => [g.x0 + p[0] * res, g.y0 + p[1] * res]); pts = resampleClosed(pts, Math.max(0.4, res)); pts = smoothClosed(pts, 2);
    out.push({ ents: closedEnts(pts, tol, opts), area, pts }); }
  return out;
}
function pip(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

function featureRun(V, F, opts) {
  opts = opts || {}; const log = opts.log || (() => { }); const t0 = Date.now();
  const fd = faceData(V, F); log('normals', fd.m);
  const dirs = dominantDirs(fd, 8, 0.985, 1); log('directions', dirs.map(d => Math.round(d.area)));
  const fr = buildFrame(fd, dirs, opts.axisIdx || 0);
  const n = V.length / 3; let c = [0, 0, 0]; for (let i = 0; i < n; i++) { c[0] += V[3 * i]; c[1] += V[3 * i + 1]; c[2] += V[3 * i + 2]; } c = c.map(v => v / n);
  let P = transform(V, fr.R, c);
  { let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1]; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    if (b1 - b0 > a1 - a0) { fr.R = [fr.R[1], [-fr.R[0][0], -fr.R[0][1], -fr.R[0][2]], fr.R[2]]; P = transform(V, fr.R, c); } }
  const fd2 = faceData(P, F);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zmin = 1e9, zmax = -1e9;
  for (let i = 0; i < n; i++) { const x = P[3 * i], y = P[3 * i + 1], z = P[3 * i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < zmin) zmin = z; if (z > zmax) zmax = z; }
  const bbox = { x0, y0, x1, y1 }, diag = Math.hypot(x1 - x0, y1 - y0);
  const res = opts.res || Math.max(0.25, diag / 650), g = makeGrid(bbox, res), W = g.W, H = g.H, tol = opts.tol || Math.max(0.35, res * 0.6); if (opts.tinyLen == null) opts.tinyLen = 3;
  const rpx = mm => Math.max(1, Math.round(mm / res));
  // vertices bucketed by z
  const BIN = 0.1, nb = Math.ceil((zmax - zmin) / BIN) + 2, cntB = new Int32Array(nb + 1);
  for (let i = 0; i < n; i++) cntB[Math.floor((P[3 * i + 2] - zmin) / BIN) + 1]++;
  for (let i = 0; i < nb; i++) cntB[i + 1] += cntB[i];
  const fill = cntB.slice(), byZ = new Uint32Array(n); for (let i = 0; i < n; i++) byZ[fill[Math.floor((P[3 * i + 2] - zmin) / BIN)]++] = i;
  const slabPts = (za, zb) => { const out = []; const b0 = Math.max(0, Math.floor((za - zmin) / BIN)), b1 = Math.min(nb - 1, Math.floor((zb - zmin) / BIN)); for (let b = b0; b <= b1; b++) for (let k = cntB[b]; k < cntB[b + 1]; k++) { const i = byZ[k], z = P[3 * i + 2]; if (z >= za && z <= zb) out.push(i); } return out; };
  const ixOf = i => Math.floor((P[3 * i] - g.x0) / res), iyOf = i => Math.floor((P[3 * i + 1] - g.y0) / res);
  const rawSlab = (za, zb) => { const M = new Uint8Array(W * H); for (const i of slabPts(za, zb)) { const x = ixOf(i), y = iyOf(i); if (x >= 0 && y >= 0 && x < W && y < H) M[y * W + x] = 1; } return M; };
  const sil = (za, zb, refArea) => { const raw = rawSlab(za, zb); let cl = raw, f = raw;
    for (const rm of [2, 3.5, 5, 7]) { cl = closeM(raw, W, H, rpx(rm)); f = fillM(cl, W, H); if (refArea == null || cnt(f) * res * res > 0.6 * refArea) break; }
    return { f, c: cl }; };
  // mandatory flat levels
  const lv = zLevels(P, F, fd2, 2.5, opts.flatThr || 0.003).map(l => l.z).filter(z => z > zmin + 0.8 && z < zmax - 0.8);
  const FL = [zmin].concat(lv, [zmax]); log('flats', FL.map(z => z.toFixed(2)));
  const mg = z => (z === zmin || z === zmax) ? 0.15 : (opts.flatMargin || 0.5);
  const height = zmax - zmin, step = Math.max(1, height / 150), zc = []; for (let q = zmin + step / 2; q < zmax; q += step) zc.push(q);
  const S = []; let prev = null;
  for (const q of zc) { let lo = zmin, hi = zmax; for (const f of FL) { if (f <= q) lo = f; } for (let k = FL.length - 1; k >= 0; k--) if (FL[k] > q) hi = FL[k];
    let za = Math.max(q - 1.5 * step, lo + mg(lo)), zb = Math.min(q + 1.5 * step, hi - mg(hi)); if (zb <= za) { za = q - 0.2; zb = q + 0.2; }
    const r = sil(za, zb, prev); S.push(r.f); const a = cnt(r.f) * res * res; if (a > 750) prev = a; }
  log('slices', S.length);
  const diff = (a, b) => { let d = 0, s = 0; for (let i = 0; i < a.length; i++) { if (a[i] !== b[i]) d++; s += a[i]; } return d / Math.max(1, s); };
  const cuts = [zmin]; let ref = 0;
  for (let i = 1; i < zc.length; i++) if (diff(S[ref], S[i]) > 0.05 && diff(S[ref], S[Math.min(zc.length - 1, i + 1)]) > 0.05 && zc[i] - cuts[cuts.length - 1] >= 3.0) { cuts.push((zc[i - 1] + zc[i]) / 2); ref = i; }
  cuts.push(zmax);
  const MAND = new Set(FL); const all = Array.from(new Set(FL.concat(cuts))).sort((a, b) => a - b); const lev = [all[0]];
  for (let k = 1; k < all.length; k++) { const q = all[k]; if (q - lev[lev.length - 1] < 2.5) { if (MAND.has(q) && !MAND.has(lev[lev.length - 1])) lev[lev.length - 1] = q; continue; } lev.push(q); }
  // a non-flat cut closely above a flat is a fillet / draft blur: drop it
  for (let k = lev.length - 2; k > 0; k--) if (!MAND.has(lev[k]) && lev.some(m => MAND.has(m) && Math.abs(m - lev[k]) < (opts.blurMm || 3.5))) lev.splice(k, 1);
  if (zmax - lev[lev.length - 1] < 2.5 && lev.length > 1) lev.pop(); if (lev[lev.length - 1] < zmax) lev.push(zmax);
  log('levels', lev.map(z => z.toFixed(1)));
  // intervals
  const layers = [], ivs = [];
  for (let k = 0; k + 1 < lev.length; k++) {
    const a = lev[k], b = lev[k + 1]; const thick = b - a;
    const edge = thick > 3.5 ? 0.3 : 0; let sel = []; zc.forEach((q, i) => { if (q > a + edge && q < b - edge) sel.push(i); });
    if (!sel.length) { let bi = 0, bd = 1e9; zc.forEach((q, i) => { const d = Math.abs(q - (a + b) / 2); if (d < bd) { bd = d; bi = i; } }); sel = [bi]; }
    const acc = new Float32Array(W * H); for (const i of sel) { const s = S[i]; for (let j = 0; j < acc.length; j++) acc[j] += s[j]; }
    const mask = new Uint8Array(W * H); for (let j = 0; j < acc.length; j++) mask[j] = acc[j] >= sel.length * 0.5 ? 1 : 0;
    const area = cnt(mask) * res * res;
    const mid = (a + b) / 2, hw = Math.min(1.5, thick / 2), cl = sil(mid - hw, mid + hw, area).c;
    // plate-like: flat faces at the interval ends
    let fb = 0, ft = 0; for (let i = 0; i < fd2.m; i++) { const nz = fd2.N[3 * i + 2], cz = fd2.C[3 * i + 2]; if (nz < -0.95 && Math.abs(cz - a) < 0.9) fb += fd2.A[i]; if (nz > 0.95 && Math.abs(cz - b) < 0.9) ft += fd2.A[i]; }
    const plate = Math.max(fb, ft) / Math.max(1, area) > 0.3;
    const items = maskItems(mask, g, tol, opts);
    const ly = { z0: a, z1: b, res, tol, mode: plate ? 'plate' : 'body', outer: items, holes: [], open: [], holeInfo: [], check: null, segs: new Float32Array(0), plate, area };
    log('interval', a.toFixed(1), b.toFixed(1), 'area', Math.round(area), plate ? 'plate' : '', 'contours', items.length);
    // holes in plate-like intervals
    if (plate) {
      const cov = new Uint8Array(W * H);
      for (const i of slabPts(a + 0.3, b - 0.3)) { const x = ixOf(i), y = iyOf(i); if (x >= 0 && y >= 0 && x < W && y < H) cov[y * W + x] = 1; }
      for (let i = 0; i < fd2.m; i++) { if (Math.abs(fd2.N[3 * i + 2]) > 0.95 && (Math.abs(fd2.C[3 * i + 2] - a) < 0.9 || Math.abs(fd2.C[3 * i + 2] - b) < 0.9)) { const x = Math.floor((fd2.C[3 * i] - g.x0) / res), y = Math.floor((fd2.C[3 * i + 1] - g.y0) / res); if (x >= 0 && y >= 0 && x < W && y < H) cov[y * W + x] = 1; } }
      const cc = closeM(cov, W, H, rpx(1.0)); const bgm = new Uint8Array(W * H); for (let j = 0; j < bgm.length; j++) bgm[j] = (mask[j] && !cc[j]) ? 1 : 0;
      const bg = openM(bgm, W, H, rpx(1.0));
      const lab = new Int32Array(W * H); let nl = 0;
      for (let s0 = 0; s0 < lab.length; s0++) { if (!bg[s0] || lab[s0]) continue; nl++; lab[s0] = nl; const st = [s0];
        while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0 && bg[i - 1] && !lab[i - 1]) { lab[i - 1] = nl; st.push(i - 1); } if (x < W - 1 && bg[i + 1] && !lab[i + 1]) { lab[i + 1] = nl; st.push(i + 1); } if (y > 0 && bg[i - W] && !lab[i - W]) { lab[i - W] = nl; st.push(i - W); } if (y < H - 1 && bg[i + W] && !lab[i + W]) { lab[i + W] = nl; st.push(i + W); } } }
      const wallIdx = slabPts(a + 1, b - 1);
      for (let L = 1; L <= nl; L++) {
        const m = new Uint8Array(W * H); let np = 0; for (let j = 0; j < lab.length; j++) if (lab[j] === L) { m[j] = 1; np++; } const har = np * res * res; if (har < 5) continue;
        const loops = traceLoops(m, W, H); if (!loops.length) continue; let lp = loops[0], la = 0; for (const q of loops) { const aa = Math.abs(polyArea(q)); if (aa > la) { la = aa; lp = q; } }
        let pts = lp.map(p => [g.x0 + p[0] * res, g.y0 + p[1] * res]); pts = resampleClosed(pts, Math.max(0.4, res)); pts = smoothClosed(pts, 2);
        const cf = fitCircle(pts);
        if (cf && cf.rms < 0.3 && cf.max < 0.7) {
          let cx = cf.c[0], cy = cf.c[1], r = cf.r;
          for (let it = 0; it < 3; it++) { const q = []; for (const i of wallIdx) { const dx = P[3 * i] - cx, dy = P[3 * i + 1] - cy; if (Math.abs(Math.hypot(dx, dy) - r) < 1.0) q.push([P[3 * i], P[3 * i + 1]]); }
            if (q.length < 40) break; let f2 = fitCircle(q); if (!f2) break; const q2 = q.filter(p => Math.abs(Math.hypot(p[0] - f2.c[0], p[1] - f2.c[1]) - f2.r) < 0.25); if (q2.length < 40) break; f2 = fitCircle(q2); if (!f2) break; cx = f2.c[0]; cy = f2.c[1]; r = f2.r; }
          ly.holes.push({ ents: [{ type: 'CIRCLE', c: [cx, cy], r }], area: -Math.PI * r * r });
        } else ly.holes.push({ ents: closedEnts(pts, tol, opts), area: -har });
      }
      log('  holes', ly.holes.map(h => h.ents.length === 1 && h.ents[0].type === 'CIRCLE' ? 'Ø' + (2 * h.ents[0].r).toFixed(2) : 'poly').join(' '));
    }
    layers.push(ly);
  }
  { const amax = Math.max(...layers.map(l => l.area)); for (let k = layers.length - 1; k >= 0; k--) if (layers[k].area < 0.02 * amax) { log('drop noise interval', layers[k].z0.toFixed(1), layers[k].z1.toFixed(1)); layers.splice(k, 1); } }
  // large circular bore (> 15% of the part width) goes through every interval it falls inside
  const minXY = Math.min(x1 - x0, y1 - y0); let bore = null;
  const bores = []; { // bore voting: the large circle that repeats in most intervals
    const cand = []; layers.forEach((ly, li) => ly.holes.forEach(h => { if (h.ents.length === 1 && h.ents[0].type === 'CIRCLE' && h.ents[0].r > 0.15 * minXY) cand.push({ e: h.ents[0], li }); }));
    let bestC = null; for (const a of cand) { const grp = cand.filter(b => Math.hypot(a.e.c[0] - b.e.c[0], a.e.c[1] - b.e.c[1]) < 2 && Math.abs(a.e.r - b.e.r) < 1.5); const nl = new Set(grp.map(g => g.li)).size; if (!bestC || nl > bestC.nl) bestC = { nl, grp }; }
    if (bestC) { const g = bestC.grp, m = g.reduce((s, q) => [s[0] + q.e.c[0] / g.length, s[1] + q.e.c[1] / g.length, s[2] + q.e.r / g.length], [0, 0, 0]); bore = { c: [m[0], m[1]], r: m[2] }; } }
  for (const ly of layers) ly.holes = ly.holes.filter(h => { if (!bore) return true; if (h.ents.length === 1 && h.ents[0].type === 'CIRCLE' && h.ents[0].r > 0.15 * minXY) return false;
    const q = sampleEnts(h.ents, 2); const mx = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]); if (Math.hypot(mx[0] - bore.c[0], mx[1] - bore.c[1]) <= bore.r * 0.98) return false; return !q.every(p => Math.abs(Math.hypot(p[0] - bore.c[0], p[1] - bore.c[1]) - bore.r) < 3.5); });
  if (bore) { log('bore Ø' + (2 * bore.r).toFixed(2), bore.c.map(v => v.toFixed(2)).join(','));
    for (const ly of layers) if (ly.outer.some(o => pip(bore.c, o.pts))) ly.holes.push({ ents: [{ type: 'CIRCLE', c: bore.c.slice(), r: bore.r }], area: -Math.PI * bore.r * bore.r, bore: true }); }
  for (const ly of layers) { // holes must lie strictly inside an outer contour and must not overlap each other
    const hp = ly.holes.map(h => ({ h, q: sampleEnts(h.ents, 1.0) }));
    const keep = hp.filter(a => ly.outer.some(o => a.q.every(p => pip(p, o.pts))));
    keep.sort((a, b) => Math.abs(b.h.area) - Math.abs(a.h.area)); const ok = [];
    for (const a of keep) if (!ok.some(b => a.q.some(p => pip(p, b.q)) || b.q.some(p => pip(p, a.q)))) ok.push(a); else log('drop overlapping hole', ly.z0.toFixed(1), Math.abs(a.h.area).toFixed(0));
    ly.holes = ok.map(a => a.h); }
  const stp = Math.max(1, Math.floor(n / 70000)), Ps = []; for (let i = 0; i < n; i += stp) Ps.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]);
  const levels = lev.map(z => ({ z }));
  return { frame: fr, c, levels, layers, bbox, dirs, Ps: Float32Array.from(Ps), ms: Date.now() - t0, size: [x1 - x0, y1 - y0, zmax - zmin], bore, feature: true, res };
}

/* solid from feature model: triangulated prisms (one closed shell per interval) */
function solidMesh(model) {
  const shells = [];
  for (const ly of model.layers) {
    const pos = [], idx = []; const step = 0.4;
    const addLoop = (pts, ccw) => { // side walls; pts oriented so that material is on the left
      const m = pts.length; const b = pos.length / 3;
      for (const p of pts) pos.push(p[0], p[1], ly.z0); for (const p of pts) pos.push(p[0], p[1], ly.z1);
      for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(b + i, b + j, b + m + j, b + i, b + m + j, b + m + i); } };
    const orient = (pts, want) => { const a = polyArea(pts); return (a > 0) === want ? pts : pts.slice().reverse(); };
    for (const o of ly.outer) {
      const outer = orient(sampleEnts(o.ents, step).filter((p, i, A) => i === 0 || Math.hypot(p[0] - A[i - 1][0], p[1] - A[i - 1][1]) > 1e-6), true);
      const holes = []; for (const h of ly.holes) { const pts = sampleEnts(h.ents, step); if (pts.length >= 3 && pip(pts[0], outer)) holes.push(orient(pts, false)); }
      addLoop(outer); for (const h of holes) addLoop(h);
      // caps
      const flat = [], hi = []; for (const p of outer) flat.push(p[0], p[1]); for (const h of holes) { hi.push(flat.length / 2); for (const p of h) flat.push(p[0], p[1]); }
      const tri = earcutFn(flat, hi, 2), nv = flat.length / 2, b = pos.length / 3;
      for (let i = 0; i < nv; i++) pos.push(flat[2 * i], flat[2 * i + 1], ly.z0); for (let i = 0; i < nv; i++) pos.push(flat[2 * i], flat[2 * i + 1], ly.z1);
      for (let t = 0; t < tri.length; t += 3) { let u = tri[t], v = tri[t + 1], w = tri[t + 2]; const ar = (flat[2 * v] - flat[2 * u]) * (flat[2 * w + 1] - flat[2 * u + 1]) - (flat[2 * v + 1] - flat[2 * u + 1]) * (flat[2 * w] - flat[2 * u]); if (ar < 0) { const q = v; v = w; w = q; }
        idx.push(b + u, b + w, b + v); idx.push(b + nv + u, b + nv + v, b + nv + w); }
    }
    shells.push({ z0: ly.z0, z1: ly.z1, pos: Float64Array.from(pos), idx: Uint32Array.from(idx) });
  }
  return shells;
}
function shellsToArrays(shells, R, c) { // optional back-transform to the scan frame: p = R^T q + c
  let np = 0, ni = 0; for (const s of shells) { np += s.pos.length; ni += s.idx.length; }
  const pos = new Float64Array(np), idx = new Uint32Array(ni); let po = 0, io = 0;
  for (const s of shells) { const b = po / 3;
    for (let i = 0; i < s.pos.length; i += 3) { const x = s.pos[i], y = s.pos[i + 1], z = s.pos[i + 2];
      if (R) { pos[po++] = R[0][0] * x + R[1][0] * y + R[2][0] * z + c[0]; pos[po++] = R[0][1] * x + R[1][1] * y + R[2][1] * z + c[1]; pos[po++] = R[0][2] * x + R[1][2] * y + R[2][2] * z + c[2]; } else { pos[po++] = x; pos[po++] = y; pos[po++] = z; } }
    for (let i = 0; i < s.idx.length; i++) idx[io++] = s.idx[i] + b; }
  return { pos, idx };
}
function toSTL(shells, name) {
  let nt = 0; for (const s of shells) nt += s.idx.length / 3; const buf = new ArrayBuffer(84 + 50 * nt), dv = new DataView(buf); const hd = (name || 'solid'); for (let i = 0; i < Math.min(80, hd.length); i++) dv.setUint8(i, hd.charCodeAt(i) & 127);
  dv.setUint32(80, nt, true); let o = 84;
  for (const s of shells) for (let t = 0; t < s.idx.length; t += 3) { const a = s.idx[t] * 3, b = s.idx[t + 1] * 3, c = s.idx[t + 2] * 3, P = s.pos;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    dv.setFloat32(o, nx, true); dv.setFloat32(o + 4, ny, true); dv.setFloat32(o + 8, nz, true); o += 12;
    for (const q of [a, b, c]) { dv.setFloat32(o, P[q], true); dv.setFloat32(o + 4, P[q + 1], true); dv.setFloat32(o + 8, P[q + 2], true); o += 12; } dv.setUint16(o, 0, true); o += 2; }
  return buf;
}
function toSTEP(shells, name) { // faceted B-rep, one closed shell per interval
  const L = []; let id = 0; const E = s => { L.push('#' + (++id) + '=' + s + ';'); return id; };
  const f = v => { let s = (+v).toFixed(5); return s.indexOf('.') < 0 ? s + '.' : s; };
  const appc = E("APPLICATION_CONTEXT('design')"); E("APPLICATION_PROTOCOL_DEFINITION('international standard','config_control_design',1994," + '#' + appc + ')');
  const pc = E("PRODUCT_CONTEXT('',#" + appc + ",'mechanical')"), pr = E("PRODUCT('" + name + "','" + name + "','',(#" + pc + '))'); E("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#" + pr + '))');
  const pf = E("PRODUCT_DEFINITION_FORMATION('',$,#" + pr + ')'), pdc = E("PRODUCT_DEFINITION_CONTEXT('part definition',#" + appc + ",'design')"), pd = E("PRODUCT_DEFINITION('',$,#" + pf + ',#' + pdc + ')'), pds = E("PRODUCT_DEFINITION_SHAPE('',$,#" + pd + ')');
  const lu = E('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), au = E('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), su = E('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const um = E("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-5),#" + lu + ",'distance_accuracy_value','')");
  const ctx = E("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#" + um + '))GLOBAL_UNIT_ASSIGNED_CONTEXT((#' + lu + ',#' + au + ',#' + su + "))REPRESENTATION_CONTEXT('','3D'))");
  const o0 = E("CARTESIAN_POINT('',(0.,0.,0.))"), dz = E("DIRECTION('',(0.,0.,1.))"), dx = E("DIRECTION('',(1.,0.,0.))"), ax = E("AXIS2_PLACEMENT_3D('',#" + o0 + ',#' + dz + ',#' + dx + ')');
  const breps = [];
  for (const s of shells) { const pid = new Map(); const pt = i => { const k = s.pos[3 * i].toFixed(4) + ',' + s.pos[3 * i + 1].toFixed(4) + ',' + s.pos[3 * i + 2].toFixed(4); let q = pid.get(k); if (!q) { q = E("CARTESIAN_POINT('',(" + f(s.pos[3 * i]) + ',' + f(s.pos[3 * i + 1]) + ',' + f(s.pos[3 * i + 2]) + '))'); pid.set(k, q); } return q; };
    const faces = []; for (let t = 0; t < s.idx.length; t += 3) { const a = pt(s.idx[t]), b = pt(s.idx[t + 1]), c = pt(s.idx[t + 2]); if (a === b || b === c || a === c) continue;
      const lp = E("POLY_LOOP('',(#" + a + ',#' + b + ',#' + c + '))'), fb = E("FACE_OUTER_BOUND('',#" + lp + ',.T.)'); faces.push(E("FACE('',(#" + fb + '))')); }
    const sh = E("CLOSED_SHELL('',(" + faces.map(x => '#' + x).join(',') + '))'); breps.push(E("FACETED_BREP('" + name + "',#" + sh + ')')); }
  const sr = E("SHAPE_REPRESENTATION('',(#" + ax + ',' + breps.map(x => '#' + x).join(',') + '),#' + ctx + ')'); E('SHAPE_DEFINITION_REPRESENTATION(#' + pds + ',#' + sr + ')');
  return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('SnarkAuto feature solid'),'2;1');\nFILE_NAME('" + name + ".step','',(''),(''),'SnarkAuto','','');\nFILE_SCHEMA(('CONFIG_CONTROL_DESIGN'));\nENDSEC;\nDATA;\n" + L.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n';
}
function toSTEPExact(layers, name) { // exact B-rep: planes, cylinders, circle/line edges; one manifold solid per interval
  const L = []; let id = 0; const E = s => { L.push('#' + (++id) + '=' + s + ';'); return id; };
  const f = v => { let s = (+v).toFixed(6); if (s === '-0.000000') s = '0.000000'; return s; };
  const appc = E("APPLICATION_CONTEXT('design')"); E("APPLICATION_PROTOCOL_DEFINITION('international standard','config_control_design',1994,#" + appc + ')');
  const pc = E("PRODUCT_CONTEXT('',#" + appc + ",'mechanical')"), pr = E("PRODUCT('" + name + "','" + name + "','',(#" + pc + '))'); E("PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(#" + pr + '))');
  const pf = E("PRODUCT_DEFINITION_FORMATION('',$,#" + pr + ')'), pdc = E("PRODUCT_DEFINITION_CONTEXT('part definition',#" + appc + ",'design')"), pd = E("PRODUCT_DEFINITION('',$,#" + pf + ',#' + pdc + ')'), pds = E("PRODUCT_DEFINITION_SHAPE('',$,#" + pd + ')');
  const lu = E('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'), au = E('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'), su = E('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())');
  const um = E("UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-4),#" + lu + ",'distance_accuracy_value','')");
  const ctx = E("(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#" + um + '))GLOBAL_UNIT_ASSIGNED_CONTEXT((#' + lu + ',#' + au + ',#' + su + "))REPRESENTATION_CONTEXT('','3D'))");
  const pt = (x, y, z) => E("CARTESIAN_POINT('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))'), dir = (x, y, z) => E("DIRECTION('',(" + f(x) + ',' + f(y) + ',' + f(z) + '))');
  const ax = (p, n, r) => E("AXIS2_PLACEMENT_3D('',#" + p + ',#' + n + ',#' + r + ')');
  const DZ = dir(0, 0, 1), DX = dir(1, 0, 0), O = pt(0, 0, 0), ax0 = ax(O, DZ, DX);
  const items = [ax0];
  const revEnts = ents => ents.slice().reverse().map(e => e.type === 'LINE' ? { type: 'LINE', p0: e.p1, p1: e.p0 } : e.type === 'ARC' ? Object.assign({}, e, { p0: e.p1, p1: e.p0, ccw: !e.ccw }) : e);
  for (const ly of layers) {
    const z0 = ly.z0, z1 = ly.z1, h = z1 - z0;
    // profile loops: [{ents (material on the left), circ}]
    const loops = [];
    for (const o of ly.outer) { const outer = o.ents; // CCW by construction
      const lp = [{ ents: outer }]; const op = o.pts;
      for (const hh of ly.holes) { const q = sampleEnts(hh.ents, 2); if (q.length < 3 || !pip(q[0], op)) continue; let ents = hh.ents;
        if (ents.length === 1 && ents[0].type === 'CIRCLE') lp.push({ ents: [{ type: 'CIRCLE', c: ents[0].c, r: ents[0].r, cw: true }] }); else lp.push({ ents: revEnts(ents) }); }
      loops.push(lp); }
    for (const lp of loops) {
      const topLoops = [], botLoops = [], faces = [];
      for (let li = 0; li < lp.length; li++) {
        const ents = lp[li].ents, n = ents.length;
        // vertices
        const vs = ents.map(e => e.type === 'CIRCLE' ? [e.c[0] + e.r, e.c[1]] : e.p0);
        const vb = vs.map(p => E("VERTEX_POINT('',#" + pt(p[0], p[1], z0) + ')')), vt = vs.map(p => E("VERTEX_POINT('',#" + pt(p[0], p[1], z1) + ')'));
        const Vv = vs.map((p, i) => E("EDGE_CURVE('',#" + vb[i] + ',#' + vt[i] + ',#' + E("LINE('',#" + pt(p[0], p[1], z0) + ',#' + E("VECTOR('',#" + DZ + ',' + f(h) + ')') + ')') + ',.T.)'));
        const mk = (e, i, z, va, vbv) => { const j = (i + 1) % n; let curve, same = true;
          if (e.type === 'LINE') { const dx = e.p1[0] - e.p0[0], dy = e.p1[1] - e.p0[1], l = Math.hypot(dx, dy) || 1e-9;
            curve = E("LINE('',#" + pt(e.p0[0], e.p0[1], z) + ',#' + E("VECTOR('',#" + dir(dx / l, dy / l, 0) + ',' + f(l) + ')') + ')'); return E("EDGE_CURVE('',#" + va[i] + ',#' + va[j] + ',#' + curve + ',.T.)'); }
          const cc = e.type === 'CIRCLE' ? !e.cw : e.ccw; curve = E("CIRCLE('',#" + ax(pt(e.c[0], e.c[1], z), DZ, DX) + ',' + f(e.r) + ')');
          return E("EDGE_CURVE('',#" + va[i] + ',#' + va[j] + ',#' + curve + (cc ? ',.T.)' : ',.F.)')); };
        const Eb = ents.map((e, i) => mk(e, i, z0, vb)), Et = ents.map((e, i) => mk(e, i, z1, vt));
        const OE = (e, o) => E('ORIENTED_EDGE(\'\',*,*,#' + e + (o ? ',.T.)' : ',.F.)'));
        topLoops.push(E("EDGE_LOOP('',(" + ents.map((e, i) => '#' + OE(Et[i], true)).join(',') + '))'));
        botLoops.push(E("EDGE_LOOP('',(" + ents.slice().map((e, i) => i).reverse().map(i => '#' + OE(Eb[i], false)).join(',') + '))'));
        ents.forEach((e, i) => { const j = (i + 1) % n;
          const loop = E("EDGE_LOOP('',(#" + [OE(Eb[i], true), OE(Vv[j], true), OE(Et[i], false), OE(Vv[i], false)].join(',#') + '))');
          let surf, same = true;
          if (e.type === 'LINE') { const dx = e.p1[0] - e.p0[0], dy = e.p1[1] - e.p0[1], l = Math.hypot(dx, dy) || 1e-9; surf = E("PLANE('',#" + ax(pt(e.p0[0], e.p0[1], z0), dir(dy / l, -dx / l, 0), dir(dx / l, dy / l, 0)) + ')'); }
          else { const cc = e.type === 'CIRCLE' ? !e.cw : e.ccw; surf = E("CYLINDRICAL_SURFACE('',#" + ax(pt(e.c[0], e.c[1], z0), DZ, DX) + ',' + f(e.r) + ')'); same = cc; }
          faces.push(E("ADVANCED_FACE('',(#" + E("FACE_OUTER_BOUND('',#" + loop + ',.T.)') + '),#' + surf + (same ? ',.T.)' : ',.F.)'))); });
      }
      const cap = (loopsIds, z, nz) => { const bounds = loopsIds.map((l, k) => '#' + E((k === 0 ? 'FACE_OUTER_BOUND' : 'FACE_BOUND') + "('',#" + l + ',.T.)')).join(',');
        return E("ADVANCED_FACE('',(" + bounds + '),#' + E("PLANE('',#" + ax(pt(0, 0, z), dir(0, 0, nz), DX) + ')') + ',.T.)'); };
      faces.push(cap(topLoops, z1, 1)); faces.push(cap(botLoops, z0, -1));
      const sh = E("CLOSED_SHELL('',(" + faces.map(x => '#' + x).join(',') + '))'); items.push(E("MANIFOLD_SOLID_BREP('" + name + "',#" + sh + ')'));
    }
  }
  const sr = E("SHAPE_REPRESENTATION('',(" + items.map(x => '#' + x).join(',') + '),#' + ctx + ')'); E('SHAPE_DEFINITION_REPRESENTATION(#' + pds + ',#' + sr + ')');
  return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('SnarkAuto feature solid'),'2;1');\nFILE_NAME('" + name + ".step','',(''),(''),'SnarkAuto','','');\nFILE_SCHEMA(('CONFIG_CONTROL_DESIGN'));\nENDSEC;\nDATA;\n" + L.join('\n') + '\nENDSEC;\nEND-ISO-10303-21;\n';
}

const API = { run, parseOBJ, toDXF, sampleEnts, featureRun, solidMesh, shellsToArrays, toSTL, toSTEP, toSTEPExact };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.ScanAuto = API;
})(typeof self !== 'undefined' ? self : this);
