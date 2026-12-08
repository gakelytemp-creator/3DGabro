/* snark_fasteners.js — standard fasteners for the Snark editor. Two parts, kept apart on purpose:
     STD  — the numbers of the standards (data: standards/fasteners/fasteners_std_v2.json), no geometry;
     GEN  — builds a closed mesh from plain numbers; knows no standard, so it also builds a part that is in none.
   PART glues them: part('bolt', 'ISO4017', 'M8', 40) asks STD, hands the numbers to GEN.
   Pure JS, no DOM: runs in node (tests) and is inlined into the editor page.
   A part is a surface of revolution (rings of N points at equal angles, so a hexagon and a circle stitch directly)
   along +Z: the tip / bottom at z = 0. Left-hand thread is kept as metadata (hand=L); the mesh is the same. */
function makeFasteners(DATA) {
  const N = 48, TAU = Math.PI * 2, D30 = Math.PI / 6, FLAT = Math.PI / 3;
  /* ── STD ── */
  const STD = {
    list: () => Object.keys(DATA.std),
    sizes: std => Object.keys((DATA.std[std] || { rows: {} }).rows),
    get(std, size) {
      const S = DATA.std[std]; if (!S) throw Error('standard? ' + Object.keys(DATA.std).join(', '));
      const row = S.rows[size.toUpperCase()]; if (!row) throw Error(std + ' has no ' + size + ' — ' + Object.keys(S.rows).join(', '));
      const th = DATA.thread[size.toUpperCase()];
      return { std, size: size.toUpperCase(), name: S.name, head: S.head || null, verified: !!S.verified, d: th.d, P: th.P, ...row };
    },
    chamfer: () => ({ angle_deg: 30, dw_factor: 0.95, hole_countersink_factor: 1.05, ...(DATA.chamfer || {}) }),      // v81: the chamfer numbers (not from a standard table)
    lengths: () => DATA.lengths.series.slice(),
    nearestLength(l, series = DATA.lengths.series) { for (const x of series) if (x >= l - 1e-9) return x; return series[series.length - 1]; },
  };
  /* ── GEN: rings → closed mesh ── */
  const hexR = (s, th) => { const a = (((th + D30) % FLAT) + FLAT) % FLAT, dl = a <= D30 ? a : FLAT - a; return (s / 2) / Math.cos(dl); };
  const ringR = (r, th) => typeof r === 'function' ? r(th) : r;
  function revolve(rings, closed) {
    const pos = [], ids = [];
    for (const rg of rings) {
      if (rg.r === 0) { ids.push([pos.length / 3]); pos.push(0, 0, rg.z); continue; }
      const row = []; for (let i = 0; i < N; i++) { const th = i * TAU / N, r = ringR(rg.r, th); row.push(pos.length / 3); pos.push(r * Math.cos(th), r * Math.sin(th), rg.z); }
      ids.push(row);
    }
    const faces = [], n = rings.length;
    const link = (A, B) => {
      for (let i = 0; i < N; i++) { const j = (i + 1) % N;
        if (A.length === 1 && B.length === 1) continue;
        if (A.length === 1) faces.push([A[0], B[j], B[i]]);
        else if (B.length === 1) faces.push([A[i], A[j], B[0]]);
        else { faces.push([A[i], A[j], B[j]]); faces.push([A[i], B[j], B[i]]); } }
    };
    for (let k = 0; k + 1 < n; k++) link(ids[k], ids[k + 1]);
    if (closed) link(ids[n - 1], ids[0]);
    return orient({ pos, faces });
  }
  function volume(m) { let v = 0; const p = m.pos; for (const f of m.faces) { const a = f[0] * 3, b = f[1] * 3, c = f[2] * 3;
    v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return v / 6; }
  function orient(m) { if (volume(m) < 0) m.faces = m.faces.map(f => f.slice().reverse()); return m; }
  const cap = (r, rc) => th => Math.min(r(th), rc);
  /* 45° chamfer of c mm on a hexagonal edge: a cone from the corner circle R (c below the face) to R − c at the face; it also bites into the flats, as on a real head */
  const cone = (h, R, c, zFace, up) => Array.from({ length: 5 }, (_, i) => { const t = i / 4; return { z: up ? zFace - c + c * t : zFace + c - c * t, r: cap(h, R - c * t) }; });
  /* each builder takes plain numbers only */
  const GEN = {
    /* hex head screw: d thread ⌀, P pitch, s across flats, k head height, l length under the head */
    boltHex({ d, P, s, k, l }) {
      const h = th => hexR(s, th), R = s / Math.sqrt(3), c = Math.min(2, 0.4 * k), rt = d / 2 - Math.min(P * 0.75, d * 0.2);   // c: the 2 mm chamfer on top (less on a small head)
      return revolve([{ z: 0, r: 0 }, { z: 0, r: rt }, { z: P, r: d / 2 }, { z: l, r: d / 2 }, { z: l, r: h }, ...cone(h, R, c, l + k, true), { z: l + k, r: 0 }]);
    },
    /* socket head cap screw: dk head ⌀, k head height, sk socket across flats */
    boltSocket({ d, P, dk, k, sk, l }) {
      const c = Math.max(0.04 * dk, 0.2), t = Math.max(0.5 * k, 1), hs = th => hexR(sk, th), rt = d / 2 - Math.min(P * 0.75, d * 0.2);
      return revolve([{ z: 0, r: 0 }, { z: 0, r: rt }, { z: P, r: d / 2 }, { z: l, r: d / 2 }, { z: l, r: dk / 2 }, { z: l + k - c, r: dk / 2 }, { z: l + k, r: dk / 2 - c },
        { z: l + k, r: hs }, { z: l + k - t, r: hs }, { z: l + k - t, r: 0 }]);
    },
    /* hex nut: d thread ⌀, P pitch, m thickness, s across flats; the hole is drawn at the minor diameter */
    nutHex({ d, P, m, s }) {
      const h = th => hexR(s, th), R = s / Math.sqrt(3), c = Math.min(2, 0.25 * m), rh = (d - 1.0825 * P) / 2;   // both faces chamfered
      return revolve([{ z: 0, r: rh }, ...cone(h, R, c, 0, false).reverse(), ...cone(h, R, c, m, true), { z: m, r: rh }], true);
    },
    /* plain washer: d1 hole ⌀, d2 outer ⌀, h thickness */
    washer({ d1, d2, h }) { return revolve([{ z: 0, r: d1 / 2 }, { z: 0, r: d2 / 2 }, { z: h, r: d2 / 2 }, { z: h, r: d1 / 2 }], true); },
    /* spring (Grover) washer: one turn with a gap; section (d2−d1)/2 × s; free height 2 s */
    spring({ d1, d2, s }) {
      const w = (d2 - d1) / 2, rc = (d1 + d2) / 4, M = N - 2, pos = [], faces = [], st = [];
      for (let j = 0; j <= M; j++) { const th = j * TAU / N, z0 = s * (j / M), row = [];
        for (const [r, z] of [[rc - w / 2, z0], [rc + w / 2, z0], [rc + w / 2, z0 + s], [rc - w / 2, z0 + s]]) { row.push(pos.length / 3); pos.push(r * Math.cos(th), r * Math.sin(th), z); } st.push(row); }
      for (let j = 0; j < M; j++) for (let q = 0; q < 4; q++) { const q2 = (q + 1) % 4; faces.push([st[j][q], st[j][q2], st[j + 1][q2]]); faces.push([st[j][q], st[j + 1][q2], st[j + 1][q]]); }
      faces.push([st[0][0], st[0][2], st[0][1]], [st[0][0], st[0][3], st[0][2]]); faces.push([st[M][0], st[M][1], st[M][2]], [st[M][0], st[M][2], st[M][3]]);
      return orient({ pos, faces });
    },
    /* threaded rod / stud with no head: d, P, l */
    rod({ d, P, l }) { const rt = d / 2 - Math.min(P * 0.75, d * 0.2);
      return revolve([{ z: 0, r: 0 }, { z: 0, r: rt }, { z: P, r: d / 2 }, { z: l - P, r: d / 2 }, { z: l, r: rt }, { z: l, r: 0 }]); },
  };
  /* ── PART: STD → GEN, with the metadata that makes a part replaceable ── */
  const KINDS = {
    bolt: { std: ['ISO4017', 'ISO4762'], defStd: 'ISO4017' }, nut: { std: ['ISO4032'], defStd: 'ISO4032' },
    washer: { std: ['ISO7089', 'DIN127B'], defStd: 'ISO7089' }, rod: { std: ['DIN975'], defStd: 'DIN975' },
  };
  function part(kind, std, size, l, hand) {
    if (!KINDS[kind]) throw Error('kind? ' + Object.keys(KINDS).join(', '));
    std = (std || KINDS[kind].defStd).toUpperCase(); hand = (hand || 'R').toUpperCase(); if (hand !== 'R' && hand !== 'L') throw Error('hand? R or L');
    const r = STD.get(std, size); let mesh, len = null, expect;
    if (kind === 'bolt') { len = +l; if (!(len > 0)) throw Error('length? mm, above 0');
      mesh = std === 'ISO4762' ? GEN.boltSocket({ d: r.d, P: r.P, dk: r.dk, k: r.k, sk: r.s, l: len }) : GEN.boltHex({ d: r.d, P: r.P, s: r.s, k: r.k, l: len });
      expect = [Math.max(r.dk || 0, r.s ? r.s / Math.cos(D30) : 0), len + r.k]; }
    else if (kind === 'rod') { len = +l || DATA.std.DIN975.lengths[0]; mesh = GEN.rod({ d: r.d, P: r.P, l: len }); expect = [r.d, len]; }
    else if (kind === 'nut') { mesh = GEN.nutHex({ d: r.d, P: r.P, m: r.m, s: r.s }); expect = [r.s / Math.cos(D30), r.m]; }
    else if (std === 'DIN127B') { mesh = GEN.spring({ d1: r.d1, d2: r.d2, s: r.s }); expect = [r.d2, 2 * r.s]; }
    else { mesh = GEN.washer({ d1: r.d1, d2: r.d2, h: r.h }); expect = [r.d2, r.h]; }
    const name = `${std}_${r.size}` + (len ? 'x' + len : '') + (hand === 'L' ? '_LH' : '');
    const meta = { kind, std, size: r.size, l: len, hand, P: r.P, verified: r.verified ? 1 : 0 };
    return { name, mesh, meta, expect };
  }
  const metaText = (patch, m) => `#@fastener ${patch} ` + Object.entries(m).filter(([, v]) => v !== null && v !== '').map(([k, v]) => k + '=' + v).join(' ');
  const metaParse = raw => { const m = /^#@fastener\s+(\S+)\s*(.*)$/.exec(raw || ''); if (!m) return null; const o = { patch: m[1] };
    for (const t of m[2].split(/\s+/)) { const e = t.indexOf('='); if (e > 0) { const v = t.slice(e + 1); o[t.slice(0, e)] = /^-?\d+(\.\d+)?$/.test(v) ? +v : v; } } return o; };
  /* OBJ text of a mesh moved by (x, y, z) — the editor reads it like any imported OBJ */
  const toObj = (name, mesh, x = 0, y = 0, z = 0) => `# fastener ${name}\ng ${name}\n` +
    Array.from({ length: mesh.pos.length / 3 }, (_, i) => `v ${+(mesh.pos[3 * i] + x).toFixed(5)} ${+(mesh.pos[3 * i + 1] + y).toFixed(5)} ${+(mesh.pos[3 * i + 2] + z).toFixed(5)}`).join('\n') + '\n' +
    mesh.faces.map(f => 'f ' + f.map(i => i + 1).join(' ')).join('\n') + '\n';
  return { STD, GEN, KINDS, part, metaText, metaParse, toObj, volume, revolve };
}
if (typeof module !== 'undefined') module.exports = { makeFasteners };
