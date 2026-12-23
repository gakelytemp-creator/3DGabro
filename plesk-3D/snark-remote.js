/* SNARK remote — the phone as the remote of this page (computer side), and the link both sides share.
   The computer shows a QR code (2 minutes, one use, same account); the phone opens remote.html and joins.
   Our server only introduces them (WebRTC offer/answer); on the same Wi-Fi the data then goes through the router only.
   If a direct link cannot be made in a few seconds, small messages go through our server instead.
   While the phone is connected: the page's assistant bar hides, the phone's voice goes to the assistant here,
   the spoken answer is played by the phone, and the phone moves a cursor here and clicks with it.
   Use (computer): SnarkRemote.mount({api, lang:()=>'ka'})          Use (phone): SnarkRemote.join({api, channel, token, onMsg}) */
(function () {
  const T = {
    ka: { btn: '📱 ტელეფონი', title: 'ტელეფონი — პულტი', scan: 'ტელეფონის კამერით დაასკანერე ეს კოდი (2 წუთი). ტელეფონზე იმავე ანგარიშით უნდა იყო შესული.',
      wait: 'ველოდები ტელეფონს…', on: '📱 ტელეფონი მიერთებულია', direct: 'პირდაპირ', relay: 'სერვერით', off: 'გათიშვა', expired: 'კოდს ვადა გაუვიდა — დახურე და თავიდან სცადე.', close: 'დახურვა', err: 'ვერ მოხერხდა: ' },
    en: { btn: '📱 Phone', title: 'Phone — remote', scan: 'Scan this code with the phone camera (2 minutes). Be signed in on the phone with the same account.',
      wait: 'Waiting for the phone…', on: '📱 Phone connected', direct: 'direct', relay: 'via server', off: 'Disconnect', expired: 'The code expired — close and try again.', close: 'Close', err: 'Failed: ' }
  };
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const iceDone = pc => new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const f = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', f); res(); } }; pc.addEventListener('icegatheringstatechange', f); setTimeout(res, 3000); });

  /* ---------- the link: a data channel, or our server when there is none ---------- */
  function Link(api, channel, side, onMsg) {
    const L = { dc: null, relay: false, out: [], parts: {}, alive: true, mode: '' };
    const deliver = m => { if (m && m.t === 'part') { const P = L.parts[m.id] || (L.parts[m.id] = []); P[m.i] = m.s; if (P.filter(x => x != null).length === m.n) { delete L.parts[m.id]; try { onMsg(JSON.parse(P.join(''))); } catch (e) {} } return; } onMsg(m); };
    L.send = m => {
      if (L.dc && L.dc.readyState === 'open') { const s = JSON.stringify(m);
        if (s.length <= 60000) L.dc.send(s); else { const id = Math.random().toString(36).slice(2), n = Math.ceil(s.length / 60000); for (let i = 0; i < n; i++) L.dc.send(JSON.stringify({ t: 'part', id, i, n, s: s.slice(i * 60000, (i + 1) * 60000) })); }
        return; }
      L.out.push(m);
    };
    L.useDC = dc => { L.dc = dc; dc.onmessage = e => { try { deliver(JSON.parse(e.data)); } catch (x) {} }; dc.onopen = () => { L.mode = 'direct'; onMsg({ t: '_mode', mode: 'direct' }); }; dc.onclose = () => { if (L.alive) onMsg({ t: '_mode', mode: 'relay' }); }; };
    L.poll = async () => {   /* the server side of the link: small messages both ways (and the offer/answer while they meet) */
      while (L.alive) {
        try {
          if (L.out.length && !(L.dc && L.dc.readyState === 'open')) { const msgs = L.out.splice(0, 50); await api('remote_put', { channel, side, msgs }); }
          const r = await api('remote_get', { channel, side }); L.last = r;
          for (const m of r.msgs || []) deliver(m);
          if (L.onState) await L.onState(r);
        } catch (e) { if (e.status === 404 || e.status === 410) { L.alive = false; onMsg({ t: '_gone', why: e.status }); return; } }
        await wait(L.dc && L.dc.readyState === 'open' ? 2500 : 600);
      }
    };
    L.close = () => { L.alive = false; try { L.dc && L.dc.close(); } catch (e) {} try { L.pc && L.pc.close(); } catch (e) {} };
    return L;
  }

  /* ---------- computer side ---------- */
  let o = {}, link = null, cur = null, cx = 0, cy = 0, down = 0;
  const t = k => (T[(o.lang && o.lang()) || 'ka'] || T.en)[k];
  const css = `
.srm-btn{position:fixed;left:12px;bottom:12px;z-index:60;padding:8px 14px;border:1px solid #c9d0da;background:#fff;color:#0b4fae;font:700 14px 'Noto Sans Georgian',sans-serif;cursor:pointer;border-radius:7px!important;box-shadow:0 3px 10px rgba(0,0,0,.15)}
.srm-btn.on{background:#e8f6ec;color:#1d7a3a;border-color:#9fd3ae}
body.night .srm-btn{background:#0f1726;border-color:#33445e;color:#8fc1ff}body.night .srm-btn.on{background:#10291a;color:#7fd69a}
.srm-back{position:fixed;inset:0;z-index:120;background:rgba(15,25,40,.45);display:grid;place-items:center}
.srm{width:min(380px,92vw);background:linear-gradient(#f7f9fb,#e9eef3);padding:20px;box-shadow:0 10px 30px rgba(0,0,0,.35);font:15px/1.5 'Noto Sans Georgian',sans-serif;color:#1d2533;display:flex;flex-direction:column;gap:12px;align-items:center;text-align:center}
.srm h3{margin:0;color:#0b4fae;font-size:20px}.srm .qr{background:#fff;padding:12px;line-height:0}.srm .qr img,.srm .qr canvas{width:240px;height:240px;image-rendering:pixelated}
.srm button{padding:8px 16px;border:1px solid #c9d0da;background:#fff;cursor:pointer;font:600 14px 'Noto Sans Georgian',sans-serif;border-radius:7px!important}
body.night .srm{background:linear-gradient(#1d2738,#141c2a);color:#e6edf8}body.night .srm h3{color:#8fc1ff}
.srm-cur{position:fixed;z-index:110;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%!important;border:3px solid #f28c1b;background:rgba(242,140,27,.25);pointer-events:none;box-shadow:0 0 0 2px #fff}
.srm-cur.dn{background:#f28c1b}`;
  const E = (tag, a = {}, ...k) => { const e = document.createElement(tag); for (const x in a) { if (x === 'text') e.textContent = a[x]; else if (x.startsWith('on')) e.addEventListener(x.slice(2), a[x]); else e.setAttribute(x, a[x]); } e.append(...k); return e; };
  const qrLib = () => window.qrcode ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
  function btnPaint() { const b = document.getElementById('srmBtn'); if (!b) return; const on = !!(link && link.joined); b.classList.toggle('on', on); b.textContent = on ? t('on') + ' · ' + (link.mode === 'direct' ? t('direct') : t('relay')) : t('btn'); }
  function cursor(show) { if (show && !cur) { cur = E('div', { class: 'srm-cur' }); document.body.append(cur); cx = innerWidth / 2; cy = innerHeight / 2; place(); } if (!show && cur) { cur.remove(); cur = null; } }
  function place() { cx = Math.max(0, Math.min(innerWidth - 1, cx)); cy = Math.max(0, Math.min(innerHeight - 1, cy)); cur.style.left = cx + 'px'; cur.style.top = cy + 'px'; }
  function fire(type, button, extra) {   /* a real-looking mouse event at the cursor, on what lies under it */
    if (!cur) return; cur.style.display = 'none'; const el = document.elementFromPoint(cx, cy) || document.body; cur.style.display = '';
    const init = Object.assign({ bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy, button: button || 0, buttons: down, pointerId: 1, pointerType: 'mouse', isPrimary: true, view: window }, extra || {});
    const P = type.startsWith('pointer') ? PointerEvent : type === 'wheel' ? WheelEvent : MouseEvent;
    el.dispatchEvent(new P(type, init)); return el;
  }
  function onMsg(m) {
    if (!m) return;
    if (m.t === '_mode') { link.mode = m.mode; btnPaint(); return; }
    if (m.t === '_gone') { stop(); return; }
    if (m.t === 'hello') { link.joined = true; closeBox(); cursor(true); hideBar(true); window.SnarkVoice && SnarkVoice.voiceOut(text => link.send({ t: 'speak', text })); btnPaint(); return; }
    if (m.t === 'bye') { stop(); return; }
    if (m.t === 'move') { if (!cur) cursor(true); cx += m.dx; cy += m.dy; place(); if (down) fire('pointermove', 0), fire('mousemove', 0); else fire('pointermove', 0), fire('mousemove', 0); return; }
    if (m.t === 'down') { const b = m.b === 'right' ? 2 : 0; down = b === 2 ? 2 : 1; cur && cur.classList.add('dn'); fire('pointerdown', b); fire('mousedown', b); return; }
    if (m.t === 'up') { const b = m.b === 'right' ? 2 : 0; down = 0; cur && cur.classList.remove('dn'); fire('pointerup', b); fire('mouseup', b); const el = fire(b === 2 ? 'contextmenu' : 'click', b); if (b === 0 && el && el.focus && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.focus(); return; }
    if (m.t === 'wheel') { fire('wheel', 0, { deltaY: m.dy, deltaMode: 0 }); return; }
    if (m.t === 'center') { cx = innerWidth / 2; cy = innerHeight / 2; if (cur) place(); return; }
    if (m.t === 'voice' && window.SnarkVoice) { SnarkVoice.askVoice({ b64: m.b64, sec: m.sec }); return; }
    if (m.t === 'say' && window.SnarkVoice) { SnarkVoice.ask(m.text); return; }
  }
  function hideBar(h) { document.querySelectorAll('.gas').forEach(b => { b.style.display = h ? 'none' : ''; }); }
  function stop() { if (link) { try { link.send({ t: 'bye' }); } catch (e) {} const L = link; link = null; setTimeout(() => L.close(), 300); if (L.channel) o.api('remote_close', { channel: L.channel }).catch(() => {}); }
    cursor(false); hideBar(false); window.SnarkVoice && SnarkVoice.voiceOut(null); closeBox(); btnPaint(); }
  function closeBox() { document.querySelectorAll('.srm-back').forEach(b => b.remove()); }
  async function openBox() {
    if (link && link.joined) { stop(); return; }
    if (link) { link.close(); link = null; }
    const qr = E('div', { class: 'qr' }), st = E('div', { text: t('wait') });
    const box = E('div', { class: 'srm', role: 'dialog', 'aria-modal': 'true' }, E('h3', { text: t('title') }), qr, E('div', { text: t('scan') }), st,
      E('button', { type: 'button', text: t('close'), onclick: () => { stop(); } }));
    document.body.append(E('div', { class: 'srm-back', onclick: e => { if (e.target.classList.contains('srm-back')) stop(); } }, box));
    try {
      const r = await o.api('remote_open', {});
      const L = link = Link(o.api, r.channel, 'pc', onMsg); L.channel = r.channel;
      const pc = L.pc = new RTCPeerConnection(ICE); L.useDC(pc.createDataChannel('snark'));
      await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
      await o.api('remote_put', { channel: r.channel, side: 'pc', offer: JSON.stringify(pc.localDescription) });
      await qrLib(); const q = qrcode(0, 'M'); q.addData(r.url); q.make(); qr.innerHTML = q.createImgTag(6, 0);
      const t0 = Date.now();
      L.onState = async s => {
        if (s.answer && !L.answered) { L.answered = true; try { await pc.setRemoteDescription(JSON.parse(s.answer)); } catch (e) {} }
        if (!s.joined && Date.now() - t0 > 120000) { st.textContent = t('expired'); L.alive = false; }
      };
      L.poll();
    } catch (e) { st.textContent = t('err') + (e.message || e); }
  }
  function mount(opts) {
    o = opts || {};
    if (!document.getElementById('srm-css')) document.head.append(E('style', { id: 'srm-css' }, css));
    if (!document.getElementById('srmBtn')) document.body.append(E('button', { type: 'button', id: 'srmBtn', class: 'srm-btn', style: o.place || '', onclick: openBox }));
    btnPaint();
    addEventListener('beforeunload', () => { if (link && link.joined) link.send({ t: 'bye' }); });
  }

  /* ---------- phone side: join the computer's channel ---------- */
  async function join(p) {
    const L = Link(p.api, p.channel, 'phone', p.onMsg);
    const r = await p.api('remote_join', { channel: p.channel, token: p.token });
    let offer = r.offer, n = 0;
    while (!offer && n++ < 10) { await wait(500); const g = await p.api('remote_get', { channel: p.channel, side: 'phone' }); offer = g.offer; }
    try {
      const pc = L.pc = new RTCPeerConnection(ICE);
      pc.ondatachannel = e => L.useDC(e.channel);
      await pc.setRemoteDescription(JSON.parse(offer)); await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc);
      await p.api('remote_put', { channel: p.channel, side: 'phone', answer: JSON.stringify(pc.localDescription) });
    } catch (e) {}
    L.send({ t: 'hello' }); L.poll();
    return L;
  }
  window.SnarkRemote = { mount, join, repaint: btnPaint, stop };
})();
