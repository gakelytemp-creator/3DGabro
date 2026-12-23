/* SNARK voice — ONE voice assistant for every page and editor of Googuly 3D.
   Here, once: recording (hold the microphone button, or Space when not typing), Gemini (through the site — its key stays on the
   server — or the person's own key, kept only in this browser), the spoken answer (Gemini's voice, Georgian too), the conversation,
   the BASE prompt (who it is, language, answer format), and the bar (day and night style, follows the site's day/night).
   Each page or editor gives only its own part:
     SnarkVoice.init({
       lang:   ()=>'ka',                      // the site language
       api:    (action, body)=>Promise,       // the page's call to personal-cabinet/api (with CSRF); without it only an own key works
       prompt: ()=>'what this page is, its commands, the JSON fields it wants', // the page's prompt, added to the base one
       context:()=>'what is on the screen now',                                 // sent with every question
       act:    (answer)=>{...},               // the whole JSON answer: the page does what its own fields say
       where:  element                        // where the bar goes (omit when the page has its own bar, e.g. a terminal)
     })
   The answer is always ONE JSON object {"heard","reply", ...the page's own fields}. */
(function () {
  const KEYN = 'snark00.geminiKey', MODN = 'snark00.relisModel', TTSN = 'snark00.voiceTts';
  const ls = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
  const T = {
    ka: { ph: 'ჰკითხე ასისტენტს ან უთხარი, რა გახსნას…', hold: 'დააჭირე და ილაპარაკე (ან Space)', send: 'გაგზავნა', key: 'გასაღები',
      keyph: 'საკუთარი Gemini გასაღები (არასავალდებულო) — ინახება მხოლოდ ამ ბრაუზერში', keysave: 'შენახვა', keydel: 'წაშლა', keyok: 'გასაღები შენახულია ამ ბრაუზერში.',
      nokey: 'ასისტენტს Gemini-ს გასაღები სჭირდება — დააჭირე 🔑-ს.', nomic: 'მიკროფონი ვერ ჩაირთო: ', think: 'ვფიქრობ…', heard: 'თქვენ: ', err: 'შეცდომა: ', short: 'ძალიან მოკლე იყო — დაიჭირე და ილაპარაკე.', limit: 'დღევანდელი ლიმიტი ამოიწურა — ხვალ ისევ იმუშავებს.', login: 'ასისტენტისთვის შედით საიტზე.' },
    en: { ph: 'Ask the assistant or tell it what to open…', hold: 'Hold and speak (or Space)', send: 'Send', key: 'Key',
      keyph: 'Your own Gemini key (optional) — kept only in this browser', keysave: 'Save', keydel: 'Delete', keyok: 'The key is saved in this browser.',
      nokey: 'The assistant needs a Gemini key — press 🔑.', nomic: 'The microphone did not start: ', think: 'Thinking…', heard: 'You: ', err: 'Error: ', short: 'Too short — hold and speak.', limit: 'Today\'s limit is used up — it works again tomorrow.', login: 'Sign in to use the assistant.' }
  };
  let o = null; const chat = [];
  const ready = () => !!ls(KEYN, '') || !!(o && o.api);   /* own key, or the site's (signed in) */
  const t = k => (T[o.lang()] || T.en)[k];
  const $ = id => document.getElementById(id);
  const css = `
.gas{position:sticky;bottom:0;z-index:40;margin:24px auto 0;max-width:1240px;padding:12px 16px;border:1px solid #c9d0da;border-bottom:0;background:linear-gradient(#f7f9fb,#e9eef3);border-top:1px solid #c9d0da;box-shadow:0 -4px 14px rgba(0,0,0,.08)}
.gas .row{display:flex;gap:10px;align-items:center;max-width:1240px;margin:0 auto}
.gas .mic{flex:none;width:52px;height:52px;border-radius:50%!important;border:0;background:linear-gradient(#3a93f5,#0b63d1);color:#fff;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 12px rgba(11,99,209,.35);touch-action:none}
.gas .mic svg{width:22px;height:26px}.gas .mic.rec{background:linear-gradient(#ff6b5b,#d0281b);animation:gasp 1s infinite}.gas .mic.think{background:#8a98ab}.gas .mic.speak{background:linear-gradient(#ffb347,#f28c1b)}
@keyframes gasp{50%{box-shadow:0 0 0 8px rgba(208,40,27,.18)}}
.gas input{flex:1;min-width:0;height:48px;padding:0 14px;border:1px solid #c4cbd5;background:#fff;font:16px 'Noto Sans Georgian',sans-serif;color:var(--ink,#1d2533);border-radius:7px}
.gas .go{flex:none;height:48px;padding:0 18px;border:0;border-radius:7px;background:linear-gradient(#3a93f5,#0b63d1);color:#fff;font:700 16px 'Noto Sans Georgian',sans-serif;cursor:pointer}
.gas .k{flex:none;width:44px;height:44px;border:1px solid #c9d0da;background:#fff;border-radius:7px;cursor:pointer;font-size:18px}
.gas .out{max-width:1240px;margin:0 auto 8px;font-size:15px;line-height:1.5}.gas .out:empty{display:none}
.gas .out .h{color:var(--muted,#5d6675)}.gas .out .a{color:#0b4fae;font-weight:600}.gas .out .e{color:#a5281b}
.gas .keyrow{display:flex;gap:8px;max-width:1240px;margin:0 auto 8px}.gas .keyrow[hidden]{display:none}
body.night .gas{background:linear-gradient(#1d2738,#141c2a);border-color:#33445e}body.night .gas input,body.night .gas .k{background:#0f1726;border-color:#33445e;color:#e6edf8}body.night .gas .out .a{color:#8fc1ff}`;
  const MIC = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1a4 4 0 0 0-4 4v7a4 4 0 0 0 8 0V5a4 4 0 0 0-4-4z" fill="currentColor"/><path d="M3 11a7 7 0 0 0 14 0M10 18v4M6 22h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  /* ---- Gemini ---- */
  async function gemini(contents, extra, model) {
    const key = ls(KEYN, '');
    model = model || ls(MODN, 'gemini-flash-latest');
    if (!key) {                                   /* no own key: through the site (its key stays on the server) */
      if (!o.api) throw Error(t('nokey'));
      const d = await o.api('ai', { model, payload: Object.assign({ contents }, extra || {}) });
      const c = d.candidates && d.candidates[0];
      return { c, txt: c && c.content && c.content.parts ? c.content.parts.map(x => x.text || '').join('').trim() : '' };
    }
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 45000);
    let r, d;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
        { signal: ac.signal, method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(Object.assign({ contents }, extra || {})) });
      d = await r.json().catch(() => ({})); }
    catch (e) { throw Error(e.name === 'AbortError' ? '45 s' : e.message); } finally { clearTimeout(to); }
    if (!r.ok) throw Error((d.error && d.error.message) || 'HTTP ' + r.status);
    const c = d.candidates && d.candidates[0];
    return { c, txt: c && c.content && c.content.parts ? c.content.parts.map(x => x.text || '').join('').trim() : '' };
  }
  /* the BASE prompt — the same everywhere; the page adds its own part and its state */
  const BASE = () => 'You are the voice assistant of Googuly 3D (SNARK), a web CAD for engineers and workshops. ' +
    'Answer in the language the person uses (the site language now is "' + o.lang() + '"), briefly, plainly, without markdown, like a friendly expert. ' +
    'If a request is unclear, ask ONE short question and do nothing. Never invent commands, files or tools that the page did not give you. ' +
    'Reply with ONE JSON object only, no other text: {"heard": what you heard (for voice, in the letters of its language), "reply": your answer to say aloud, ' +
    'plus the fields the page describes below}. Today is ' + new Date().toLocaleString() + '.';
  const SYS = () => BASE() + '\n\n' + (o.prompt ? o.prompt() : '') + '\n\nThe page now:\n' + (o.context ? o.context() : '');
  function readJ(txt) { try { const m = /\{[\s\S]*\}/.exec(txt); const a = JSON.parse(m ? m[0] : txt); a.heard = String(a.heard || ''); a.reply = String(a.reply || ''); return a; }
    catch (e) { return { heard: '', reply: txt }; } }

  /* ---- the answer spoken by Gemini TTS (knows Georgian and many languages) ---- */
  const V = { ctx: null, src: null, stream: null, node: null, buf: [], rec: false, t0: 0, rate: 48000, tok: 0 };
  function hush() { V.tok++; if (V.src) { try { V.src.onended = null; V.src.stop(); } catch (e) {} V.src = null; } state(null); }
  function pcmWav(u8, rate) { const b = new ArrayBuffer(44 + u8.length), v = new DataView(b), w = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + u8.length, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, u8.length, true);
    new Uint8Array(b, 44).set(u8); return b; }
  async function speak(text, onEnd) {
    hush(); const my = V.tok;
    try {
      const { c } = await gemini([{ parts: [{ text }] }], { generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } }, ls(TTSN, 'gemini-3.8-flash-lite-tts'));
      const part = c && c.content && c.content.parts && c.content.parts.find(x => x.inlineData || x.inline_data); if (!part) throw Error('no audio');
      const inl = part.inlineData || part.inline_data, bin = atob(inl.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const rate = +((/rate=(\d+)/.exec(inl.mimeType || inl.mime_type || '') || [])[1] || 24000);
      const C = V.ctx || (V.ctx = new AudioContext()); if (C.state !== 'running') await C.resume().catch(() => {});
      const buf = await C.decodeAudioData(bin.startsWith('RIFF') ? u8.buffer : pcmWav(u8, rate));
      if (my !== V.tok || V.rec) return;
      state('speak');
      await new Promise(res => { const s = C.createBufferSource(); s.buffer = buf; s.connect(C.destination); s.onended = res; V.src = s; s.start(); });
      V.src = null; if (my === V.tok) state(null);
    } catch (e) { if (my === V.tok) { state(null); show('e', t('err') + e.message); } }
    finally { onEnd && onEnd(); }
  }

  /* ---- microphone: hold the button (or Space) — nothing is recorded or sent unless it is held ---- */
  async function vOpen() {
    if (V.stream) return;
    const C = V.ctx || (V.ctx = new (window.AudioContext || window.webkitAudioContext)());
    V.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    if (C.state !== 'running') await C.resume().catch(() => {}); V.rate = C.sampleRate;
    const src = C.createMediaStreamSource(V.stream), node = C.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = e => { if (V.rec) V.buf.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
    src.connect(node); node.connect(C.destination); V.node = node;
  }
  function wav16(chunks, rate) { let n = 0; for (const c of chunks) n += c.length; const all = new Float32Array(n); let p = 0; for (const c of chunks) { all.set(c, p); p += c.length; }
    const R = 16000, k = rate / R, m = Math.floor(n / k), pcm = new Int16Array(m); for (let i = 0; i < m; i++) { const x = Math.max(-1, Math.min(1, all[Math.floor(i * k)])); pcm[i] = x < 0 ? x * 0x8000 : x * 0x7fff; }
    const u = new Uint8Array(pcmWav(new Uint8Array(pcm.buffer), R)); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { b64: btoa(s), sec: m / R }; }
  async function recStart() {
    if (V.rec) return; hush();
    if (!ready()) { show('e', t('nokey')); keyBox(true); return; }
    try { await vOpen(); } catch (e) { show('e', t('nomic') + (e.name === 'NotAllowedError' ? '✕' : e.message)); return; }
    V.buf = []; V.rec = true; V.t0 = performance.now(); state('rec');
  }
  function recStop() {
    if (!V.rec) return; V.rec = false;
    if (performance.now() - V.t0 < 350) { state(null); show('h', t('short')); return; }
    ask(null, wav16(V.buf, V.rate));
  }

  /* ---- one question: typed text or recorded voice ---- */
  async function ask(text, wav) {
    if (!ready()) { show('e', t('nokey')); keyBox(true); return; }
    state('think'); show('h', text ? t('heard') + text : '🎤 ' + wav.sec.toFixed(1) + ' s', t('think'));
    const part = text ? { text } : { inlineData: { mimeType: 'audio/wav', data: wav.b64 } };
    try {
      const { c, txt } = await gemini(chat.slice(-16).concat([{ role: 'user', parts: [part] }]),
        { system_instruction: { parts: [{ text: SYS() }] }, generationConfig: { temperature: 0.4 } });
      if (!txt) throw Error('empty' + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
      const a = readJ(txt);
      const keep = Object.assign({}, a); delete keep.heard;
      chat.push({ role: 'user', parts: [{ text: text || a.heard || '(voice)' }] }, { role: 'model', parts: [{ text: JSON.stringify(keep) }] });
      show('h', t('heard') + (text || a.heard || '?'), a.reply);
      state(null);
      const go = () => { if (o.act) try { o.act(a); } catch (e) {} };
      if (a.reply) await speak(a.reply, go); else go();
    } catch (e) { state(null); show('e', e.status === 429 ? t('limit') : e.status === 401 ? t('login') : t('err') + e.message); }
  }

  /* ---- the bar ---- */
  function state(st) { const m = $('gasMic'); if (!m) return; m.className = 'mic' + (st ? ' ' + st : ''); }
  function show(kind, line1, line2) { const out = $('gasOut'); if (!out) return; out.textContent = '';
    const a = document.createElement('div'); a.className = kind === 'e' ? 'e' : 'h'; a.textContent = line1; out.append(a);
    if (line2) { const b = document.createElement('div'); b.className = 'a'; b.textContent = line2; out.append(b); } }
  function keyBox(open) { const r = $('gasKey'); r.hidden = !open; if (open) $('gasKeyIn').focus(); }
  function paint() { if (!$('gasIn')) return; $('gasIn').placeholder = t('ph'); $('gasMic').title = t('hold'); $('gasMic').setAttribute('aria-label', t('hold'));
    $('gasGo').textContent = t('send'); $('gasK').title = t('key'); $('gasKeyIn').placeholder = t('keyph'); $('gasKeySave').textContent = t('keysave'); $('gasKeyDel').textContent = t('keydel'); }
  function build(where) {
    if (!document.getElementById('gas-css')) { const s = document.createElement('style'); s.id = 'gas-css'; s.textContent = css; document.head.append(s); }
    const box = document.createElement('section'); box.className = 'gas'; box.setAttribute('aria-label', 'assistant');
    box.innerHTML = '<div class="out" id="gasOut" aria-live="polite"></div>' +
      '<div class="keyrow" id="gasKey" hidden><input id="gasKeyIn" type="password" autocomplete="off" spellcheck="false"><button type="button" class="go" id="gasKeySave"></button><button type="button" class="k" id="gasKeyDel" style="width:auto;padding:0 12px"></button></div>' +
      '<form class="row" id="gasForm"><button type="button" class="mic" id="gasMic">' + MIC + '</button><input id="gasIn" autocomplete="off"><button type="submit" class="go" id="gasGo"></button><button type="button" class="k" id="gasK">🔑</button></form>';
    where.append(box);
    const mic = $('gasMic');
    mic.addEventListener('pointerdown', e => { e.preventDefault(); mic.setPointerCapture(e.pointerId); recStart(); });
    mic.addEventListener('pointerup', recStop); mic.addEventListener('pointercancel', recStop);
    $('gasForm').addEventListener('submit', e => { e.preventDefault(); const v = $('gasIn').value.trim(); if (!v) return;
      const m = /^KEY\s+(\S+);?$/i.exec(v); if (m) { lsSet(KEYN, m[1]); $('gasIn').value = ''; show('h', t('keyok')); return; }   /* the same KEY command as in the 3D editor */
      $('gasIn').value = ''; ask(v); });
    $('gasK').addEventListener('click', () => keyBox($('gasKey').hidden));
    $('gasKeySave').addEventListener('click', () => { const v = $('gasKeyIn').value.trim(); if (!v) return; lsSet(KEYN, v); $('gasKeyIn').value = ''; keyBox(false); show('h', t('keyok')); });
    $('gasKeyDel').addEventListener('click', () => { lsSet(KEYN, ''); $('gasKeyIn').value = ''; keyBox(false); });
    const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
    addEventListener('keydown', e => { if (e.code !== 'Space' || e.repeat || typing() || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('.gga-back')) return; e.preventDefault(); recStart(); });
    addEventListener('keyup', e => { if (e.code === 'Space' && V.rec) { e.preventDefault(); recStop(); } });
    addEventListener('blur', () => { if (V.rec) { V.rec = false; state(null); } });
    paint();
  }
  window.SnarkVoice = {
    init(opts) { o = opts; if (opts.where && !$('gasMic')) build(opts.where); },
    ask: (text) => ask(text), hold: recStart, release: recStop,   /* for pages with their own bar (a terminal) */
    repaint: paint,
    hasKey: () => ready(),
    speak, hush,
    speaking: () => !!V.src
  };
})();
