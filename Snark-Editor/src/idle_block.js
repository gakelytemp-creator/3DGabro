/* ═══════════════════ v82: the quiet loupe — the view refines itself while you look ═══════════════════
   When nothing has moved for IDLE.wait seconds (no mouse, no key, no wheel, no change of the scene), the view is drawn
   again finer, level by level, up to IDLE.top, out of sight; the picture on the screen stays as it is meanwhile.
   A finished level fades in over the old one (no jump). The bar over the terminal is cut into IDLE.top parts and
   fills smoothly with the work. Any press, wheel, key or change: the live view at once (between two passes, ≤ one
   frame). Only the pixels are refined here (bigger picture, several jittered passes, soft shadow): a finer MESH
   takes seconds in one piece and would hold the page, so that stays with the loupe button (L).
   Commands: RENDER.IDLE(ON|OFF|n) · RENDER.IDLE.WAIT(seconds) */
var IDLE = { on: store.get('idleOn', '1') !== '0', top: Math.max(1, Math.min(10, +store.get('idleTop', 3) || 3)), wait: Math.max(0.3, Math.min(30, +store.get('idleWait', 1) || 1)),
  last: performance.now(), done: false, restore: null, level: 0 };
for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown']) window.addEventListener(ev, () => { IDLE.last = performance.now(); }, { capture: true, passive: true });
window.addEventListener('keydown', () => { if (REF.idle && (REF.busy || REF.shown)) refCancel('key'); }, true);
const refFade = document.createElement('canvas'); refFade.id = 'refineFade'; canvas.parentElement.appendChild(refFade);
function idleBlocked() {      // something on the screen moves or is about to: no quiet loupe now
  if (!IDLE.on || IDLE.done || REF.busy || REF.shown || DESK === 'scan' || ANIM.on || GZ.drag || document.hidden) return true;
  if (typeof FLYING !== 'undefined' && FLYING.length) return true;
  const db = document.getElementById('demoBar'); if (db && db.style.display !== 'none' && !/⏸/.test(db.textContent)) return true;
  if (window.SNARK && window.SNARK.termBusy) return true;
  return performance.now() - IDLE.last < IDLE.wait * 1000;
}
setInterval(() => { if (!idleBlocked()) idleGo().catch(e => { REF.busy = false; REF.idle = false; console.warn('quiet loupe:', e); }); }, 200);
function idleBar(f) {      // the bar, cut into IDLE.top parts; f = 0 … 1 of all the work
  refBar.classList.add('seg'); refBar.style.setProperty('--seg', (100 / IDLE.top) + '%'); refProgress(Math.max(0.01, Math.min(1, f)));
}
async function idleGo() {
  const token = ++REF.token; REF.busy = true; REF.idle = true; IDLE.level = 0;
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const Q = refQuad(), db = renderer.getDrawingBufferSize(new THREE.Vector2()), W = db.x, H = db.y, maxT = renderer.capabilities.maxTextureSize;
  const gl2 = renderer.capabilities.isWebGL2, fl = gl2 && renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const keep = { gz: GZ.group ? GZ.group.visible : false, sh: shadowSun.shadow.mapSize.x, sp: shadowSun.position.clone(), clear: renderer.getClearAlpha(), lw: [] };
  for (const G of [ED_GROUP, CUT.lines]) G.traverse(o => { if (o.material && o.material.resolution) keep.lw.push([o.material, o.material.linewidth, o.material.resolution.clone()]); });
  let restored = false;
  const restore = IDLE.restore = () => { if (restored) return; restored = true; camera.clearViewOffset(); if (GZ.group) GZ.group.visible = keep.gz; shadowSun.position.copy(keep.sp);
    for (const [m, w, r] of keep.lw) { m.linewidth = w; m.resolution.copy(r); }
    if (shadowSun.shadow.mapSize.x !== keep.sh) { shadowSun.shadow.mapSize.set(keep.sh, keep.sh); if (shadowSun.shadow.map) { shadowSun.shadow.map.dispose(); shadowSun.shadow.map = null; } }
    renderer.setRenderTarget(null); renderer.setClearAlpha(keep.clear); };
  const lightDir = shadowSun.position.clone().sub(shadowSun.target.position), Rl = lightDir.length() * 0.035, u1 = new THREE.Vector3().crossVectors(lightDir, new THREE.Vector3(0, 0, 1)).normalize(), u2 = new THREE.Vector3().crossVectors(lightDir, u1).normalize();
  // the whole work, in passes (each pass costs s² of the picture), so that the bar moves with the real work
  const plan = []; for (let L = 1; L <= IDLE.top; L++) { const s = Math.max(1, Math.min(RLV[L].s, Math.floor(maxT / Math.max(W, H)), Math.floor(Math.sqrt(14e6 / (W * H))))); plan.push({ L, s, n: RLV[L].n, sh: Math.min(RLV[L].sh, maxT), w: RLV[L].n * s * s }); }
  const total = plan.reduce((a, p) => a + p.w, 0); let doneW = 0, first = true;
  idleBar(0); refBadge(); window.SNARK.idleState = 'busy';
  try {
    for (const P of plan) {
      const big = new THREE.WebGLRenderTarget(W * P.s, H * P.s, { type: fl, samples: P.n === 1 && !CUT.on ? 4 : 0, stencilBuffer: true, depthBuffer: true });
      const A = [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { type: fl, depthBuffer: false })), out8 = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      let cur = 0;
      try {
        for (const [m, w, r] of keep.lw) { m.linewidth = w * P.s; m.resolution.set(W * P.s, H * P.s); }
        if (shadowSun.castShadow && shadowSun.shadow.mapSize.x !== P.sh) { shadowSun.shadow.mapSize.set(P.sh, P.sh); if (shadowSun.shadow.map) { shadowSun.shadow.map.dispose(); shadowSun.shadow.map = null; } }
        for (let i = 0; i < P.n; i++) {
          await frame(); if (token !== REF.token) return;      // one pass a frame: a touch waits at most one pass
          if (GZ.group) GZ.group.visible = false;
          const jx = P.n > 1 ? (refHalton(i + 1, 2) - 0.5) * P.s : 0, jy = P.n > 1 ? (refHalton(i + 1, 3) - 0.5) * P.s : 0;
          if (P.n > 1) camera.setViewOffset(W * P.s, H * P.s, jx, jy, W * P.s, H * P.s); else camera.clearViewOffset();
          if (shadowSun.castShadow && P.n > 1) { const a = 2 * Math.PI * refHalton(i + 1, 5), r = Rl * Math.sqrt(refHalton(i + 1, 7)); shadowSun.position.copy(keep.sp).addScaledVector(u1, r * Math.cos(a)).addScaledVector(u2, r * Math.sin(a)); }
          renderer.setRenderTarget(big); renderer.setClearAlpha(keep.clear); renderer.clear(); refDraw();
          Q.mesh.material = Q.acc; Q.acc.uniforms.big.value = big.texture; Q.acc.uniforms.prev.value = A[cur].texture; Q.acc.uniforms.s.value = P.s; Q.acc.uniforms.w.value = 1 / (i + 1);
          renderer.setRenderTarget(A[1 - cur]); renderer.render(Q.sc, Q.cam); cur = 1 - cur;
          camera.clearViewOffset(); shadowSun.position.copy(keep.sp); renderer.setRenderTarget(null);
          doneW += P.s * P.s; idleBar(doneW / total);
        }
        // the level is done: read it once, and let it fade in over what is on the screen
        Q.mesh.material = Q.fin; Q.fin.uniforms.src.value = A[cur].texture; renderer.setRenderTarget(out8); renderer.render(Q.sc, Q.cam);
        const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(out8, 0, 0, W, H, px); renderer.setRenderTarget(null);
        refFade.width = W; refFade.height = H; const cx = refFade.getContext('2d'), im = cx.createImageData(W, H);
        for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
        cx.putImageData(im, 0, 0);
      } finally { big.dispose(); A.forEach(a => a.dispose()); out8.dispose(); }
      if (token !== REF.token) return;
      refFade.style.transition = 'none'; refFade.style.opacity = '0'; refFade.style.display = 'block'; void refFade.offsetWidth;
      refFade.style.transition = 'opacity .45s ease'; refFade.style.opacity = '1';
      await new Promise(r => setTimeout(r, 470)); if (token !== REF.token) return;
      refOverlay.width = W; refOverlay.height = H; refOverlay.getContext('2d').drawImage(refFade, 0, 0); refOverlay.style.display = 'block'; refFade.style.display = 'none';
      REF.shown = true; REF.level = IDLE.level = P.L; refBadge();
      if (first) { first = false; renderer.setRenderTarget(null); renderer.setClearAlpha(keep.clear); renderer.clear(); }      // the live frame under it: cleared, half-transparent floors are not counted twice
      REF.info = `quiet loupe: level ${P.L}/${IDLE.top} · ${P.s}× bigger · ${P.n} pass${P.n > 1 ? 'es' : ''}`;
    }
    IDLE.done = true; window.SNARK.idleState = 'done'; setTimeout(() => { if (REF.idle && REF.shown && !REF.busy) refProgress(null); }, 900);
    try { window.SNARK.idleDone && window.SNARK.idleDone(); } catch (e) {}
  } finally {
    restore(); if (token === REF.token) { REF.busy = false; refBadge(); }
  }
}
const idleText = () => `quiet loupe: ${IDLE.on ? 'on' : 'off'} · after ${fmt(IDLE.wait)} s of stillness · up to level ${IDLE.top} (the pixels only; the finer mesh is the loupe button L) · now: ${REF.idle && REF.busy ? 'working' : REF.idle && REF.shown ? 'level ' + REF.level + ' on the screen' : 'the live view'}`;
Object.assign(window.SNARK.commands, {
  'RENDER IDLE': (a = '') => { const x = a.trim().toUpperCase(); if (!x) return { changed: false, info: idleText() };
    if (x === 'ON' || x === 'OFF') { IDLE.on = x === 'ON'; store.set('idleOn', IDLE.on ? '1' : '0'); if (!IDLE.on && REF.idle) refCancel('off'); IDLE.done = false; return { changed: false, info: idleText() }; }
    if (!/^(10|[1-9])$/.test(x)) throw Error('ON, OFF, or how high it climbs: 1 … 10');
    IDLE.top = +x; IDLE.on = true; store.set('idleTop', x); store.set('idleOn', '1'); if (REF.idle) refCancel('top'); IDLE.done = false; return { changed: false, info: idleText() }; },
  'RENDER IDLE WAIT': (a = '') => { const x = parseFloat(String(a).replace(',', '.')); if (!String(a).trim()) return { changed: false, info: idleText() };
    if (!(x >= 0.3 && x <= 30)) throw Error('how many seconds of stillness: 0.3 … 30'); IDLE.wait = x; store.set('idleWait', String(x)); return { changed: false, info: idleText() }; }
});
window.SNARK.idle = { get on() { return IDLE.on; }, get top() { return IDLE.top; }, get level() { return IDLE.level; }, get done() { return IDLE.done; }, get busy() { return !!(REF.idle && REF.busy); } };

/* ═══════════════════ v82: a knock when bodies meet — small bodies high, big ones low; the notes of a pentatonic scale ═══════════════════ */
var KNOCK = { on: store.get('knockOn', '1') !== '0', ac: null, last: 0 };
function knock(size, strength = 1) {      // size: the body's diagonal in mm
  if (!KNOCK.on) return; const now = performance.now(); if (now - KNOCK.last < 70) return; KNOCK.last = now;
  try {
    const C = KNOCK.ac || (KNOCK.ac = new (window.AudioContext || window.webkitAudioContext)()); if (C.state === 'suspended') C.resume();
    const L = Math.max(2, Math.min(400, size || 20));
    let f = 1400 * Math.pow(12 / L, 0.75); f = Math.max(55, Math.min(2600, f));
    const PENTA = [0, 3, 5, 7, 10], semi = Math.round(12 * Math.log2(f / 220)), oct = Math.floor(semi / 12), r = ((semi % 12) + 12) % 12;      // to the nearest note of A minor pentatonic: they always sound together
    const nr = PENTA.reduce((b, p) => Math.abs(p - r) < Math.abs(b - r) ? p : b, PENTA[0]); f = 220 * Math.pow(2, oct + nr / 12);
    const t = C.currentTime, dur = 0.07 + 0.5 * Math.min(1, L / 160), g = 0.22 * Math.min(1, strength);
    const o = C.createOscillator(), og = C.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.025);
    og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(g, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(og).connect(C.destination); o.start(t); o.stop(t + dur + 0.02);
    const nb = C.createBuffer(1, Math.ceil(C.sampleRate * 0.04), C.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const ns = C.createBufferSource(), bp = C.createBiquadFilter(), ng = C.createGain(); ns.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = Math.min(6000, f * 3); bp.Q.value = 1.2; ng.gain.value = g * 0.8;
    ns.connect(bp).connect(ng).connect(C.destination); ns.start(t);
    window.SNARK.lastKnock = { size: L, f: Math.round(f), t: now };
  } catch (e) {}
}
window.SNARK.knock = knock;
const knockSize = bi => { try { const b = gzBox(bi, null); if (b.isEmpty()) return 20; const v = b.getSize(new THREE.Vector3()); return v.length(); } catch (e) { return 20; } };
Object.assign(window.SNARK.commands, {
  'SOUND': (a = '') => { const x = a.trim().toUpperCase(); if (x && x !== 'ON' && x !== 'OFF') throw Error('ON or OFF');
    if (x) { KNOCK.on = x === 'ON'; store.set('knockOn', KNOCK.on ? '1' : '0'); if (KNOCK.on) knock(20); }
    return { changed: false, info: 'the knock of bodies that meet: ' + (KNOCK.on ? 'on' : 'off') + ' (small bodies high, big ones low)' }; }
});
