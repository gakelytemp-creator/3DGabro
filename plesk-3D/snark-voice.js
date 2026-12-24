/* SNARK voice — ONE voice assistant for every page and editor of Googuly 3D (the 3D editor's assistant, made common).
   Written once, here: recording (hold the microphone button, or Space), Gemini (through the site — its key stays on the server —
   or the person's own key, kept only in this browser: 🔑 or "KEY <key>;"), the spoken answer (Gemini's voice, Georgian too),
   the conversation, the BASE prompt, commands, the teacher (show-me steps: the button blinks, the words are spoken, the command runs;
   any action of the person stops it), and a bar with day and night styles for pages that have no bar of their own.

   Each page or editor gives only its own part:
     SnarkVoice.init({
       lang:    ()=>'ka',                      // the site language
       api:     (action, body)=>Promise,       // the page's call to personal-cabinet/api (CSRF); omit → window.SNARKCabinet.call
       prompt:  ()=>'who you are HERE, the screen, the commands, examples',   // added to the base prompt
       context: ()=>'what is on the screen now',                             // sent with every question
       exec:    cmd=>({text, kind:'ok'|'er'}), // runs ONE command of this page
       flash, flashOff, batch:{begin,end}, after(persp), teachIgnore(e)    // optional, for the teacher and Undo
       attach:  ()=>parts[],                   // optional: files the person attached (Gemini parts)
       ui:      {ask(label)->{heard(t),reply(t,kind)}, note(t,kind), state(st), level(pct)}   // a page with its own bar (a terminal)
       where:   element,                       // or: where the common bar goes
       canHold: e=>bool, onHold: ()=>[lines], speakTyped: bool
     })
   Every answer is ONE JSON object: {"heard","reply","commands":[...],"steps":[{"say","cmd"}]}. */
(function () {
  const KEYN = 'snark00.geminiKey', MODN = 'snark00.relisModel', TTSN = 'snark00.voiceTts';
  const ls = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} };
  const T = {
    ka: { ph: 'ჰკითხე ასისტენტს ან უთხარი, რა გააკეთოს…', hold: 'დააჭირე და ილაპარაკე (ან Space)', send: 'გაგზავნა', key: 'საკუთარი გასაღები',
      keyph: 'საკუთარი Gemini გასაღები (არასავალდებულო) — ინახება მხოლოდ ამ ბრაუზერში', keysave: 'შენახვა', keydel: 'წაშლა', keyok: 'გასაღები შენახულია ამ ბრაუზერში.',
      nokey: 'ასისტენტისთვის შედით საიტზე — ან ჩაწერეთ საკუთარი: KEY შენი_გასაღები;', nomic: 'მიკროფონი ვერ ჩაირთო: ', think: 'ვფიქრობ…', heard: 'თქვენ: ',
      err: 'შეცდომა: ', short: 'ძალიან მოკლე იყო — დაიჭირე და ილაპარაკე.', limit: 'დღევანდელი ლიმიტი ამოიწურა — ხვალ ისევ იმუშავებს.', failed: 'ვერ შესრულდა — ',
      stopped: 'ჩვენება შეწყდა — ', empty: 'ცარიელი პასუხი', voice: '🔊 ხმა: ', notdone: 'ვერ შევასრულე: ' },
    en: { ph: 'Ask the assistant or tell it what to do…', hold: 'Hold and speak (or Space)', send: 'Send', key: 'Own key',
      keyph: 'Your own Gemini key (optional) — kept only in this browser', keysave: 'Save', keydel: 'Delete', keyok: 'The key is saved in this browser.',
      nokey: 'Sign in to use the assistant — or give your own: KEY your_key;', nomic: 'The microphone did not start: ', think: 'Thinking…', heard: 'You: ',
      err: 'Error: ', short: 'Too short — hold and speak.', limit: "Today's limit is used up — it works again tomorrow.", failed: 'Not done — ',
      stopped: 'The show stopped — ', empty: 'empty answer', voice: '🔊 voice: ', notdone: 'Could not do it: ' }
  };
  let o = {}; const chat = [];
  const t = k => (T[(o.lang && o.lang()) || 'ka'] || T.en)[k];
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const callApi = (a, b) => o.api ? o.api(a, b) : window.SNARKCabinet ? window.SNARKCabinet.call(a, b) : Promise.reject(Object.assign(Error(t('nokey')), { status: 401 }));
  const ready = () => !!ls(KEYN, '') || !!o.api || !!window.SNARKCabinet;
  const SEARCH = [{ google_search: {} }];   /* Gemini may look up what changes: weather, news */

  /* ---------- the BASE prompt: the same on every page; the page adds its own part and its state ---------- */
  const BASE = voice => {
    const d = new Date(); let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
    return 'You are the voice assistant of Googuly 3D (SNARK), a web CAD for engineers and workshops — a patient, exact helper and teacher. ' +
      'Answer in the language the person speaks (the site language now is "' + ((o.lang && o.lang()) || 'ka') + '"), plainly, without markdown. ' +
      'First understand what is asked: an action on this page, a question about it, or a general question. ' +
      'For an action write commands — ONLY from the page\'s command list below, exactly in that form. Never invent commands, files, tools or buttons. ' +
      'If it is ambiguous, leave commands empty and ask ONE short question. For a general question answer like an ordinary assistant (you may search the web for what changes). ' +
      'TEACHING: when asked to show or teach how something is done ("show me", "how do I", "teach me"), do not just do it: give steps — each step {"say": one short sentence about what you press and why, "cmd": the command of that step or ""}. ' +
      'Each step: the button blinks, your words are spoken, then the command runs; any action of the person stops the show. ' +
      (voice ? 'This is a VOICE conversation: the recording is the person speaking; your reply is read aloud — 1 to 3 short sentences, no symbols or lists. If you did not understand, ask to repeat. ' : '') +
      'Reply with ONE JSON object only, no other text: {"heard": what you heard (voice only, in the letters of its language), "reply": your answer, "commands": [commands or empty], "steps": [steps or empty]}. ' +
      'Now: ' + d.toLocaleString() + (tz ? ' (' + tz + ')' : '') + '.\n\n' +
      (o.prompt ? o.prompt() : '') + '\n\nThe page now:\n' + (o.context ? o.context() : '');
  };
  function readJ(txt) {
    try { const m = /\{[\s\S]*\}/.exec(txt); const a = JSON.parse(m ? m[0] : txt);
      return { heard: String(a.heard || ''), reply: String(a.reply || ''), commands: Array.isArray(a.commands) ? a.commands.map(String) : [],
        steps: Array.isArray(a.steps) ? a.steps.filter(x => x && typeof x === 'object') : [] }; }
    catch (e) { return { heard: '', reply: txt, commands: [], steps: [] }; }
  }

  /* ---------- Gemini: own key → straight from the browser; otherwise through the site ---------- */
  async function gemini(contents, extra, model) {
    model = model || ls(MODN, 'gemini-flash-latest');
    const payload = Object.assign({ contents }, extra || {});
    const key = ls(KEYN, '');
    if (!key) {
      if (window.SNARKCabinet && !o.api && window.SNARKCabinet.isGuest()) { try { await window.SNARKCabinet.refresh(); } catch (e) {} if (window.SNARKCabinet.isGuest()) throw Object.assign(Error(t('nokey')), { status: 401 }); }
      const d = await callApi('ai', { model, payload });
      const c = d.candidates && d.candidates[0];
      return { c, txt: c && c.content && c.content.parts ? c.content.parts.map(x => x.text || '').join('').trim() : '' };
    }
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 45000);
    let r, d;
    try { r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent',
        { signal: ac.signal, method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(payload) });
      d = await r.json().catch(() => ({})); }
    catch (e) { throw Error(e.name === 'AbortError' ? '45 s' : e.message); } finally { clearTimeout(to); }
    if (!r.ok) throw Error((d.error && d.error.message) || 'HTTP ' + r.status);
    const c = d.candidates && d.candidates[0];
    return { c, txt: c && c.content && c.content.parts ? c.content.parts.map(x => x.text || '').join('').trim() : '' };
  }
  const why = e => e.status === 429 ? t('limit') : e.status === 401 ? t('nokey') : e.message;

  /* ---------- the spoken answer (Gemini TTS) ---------- */
  const V = { ctx: null, src: null, stream: null, buf: [], rec: false, t0: 0, rate: 48000, tel: null };
  function hush() { V.gen = (V.gen || 0) + 1; if (V.src) { try { V.src.onended = null; V.src.stop(); } catch (e) {} V.src = null; } if (V.end) { const f = V.end; V.end = null; f(); } }   /* only the last one speaks */
  function pcmWav(u8, rate) { const b = new ArrayBuffer(44 + u8.length), v = new DataView(b), w = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + u8.length, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, u8.length, true);
    new Uint8Array(b, 44).set(u8); return b; }
  let voiceOut = null;   /* set while a phone is connected: the answer is spoken by the phone */
  async function speak(text, tok) {
    if (!text || (tok && tok.dead)) return;
    if (voiceOut) { voiceOut(text); return; }
    hush(); const my = V.gen;
    try {
      const { c } = await gemini([{ parts: [{ text }] }], { generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: ls('gas-voice', 'Kore') } } } } }, ls(TTSN, 'gemini-3.8-flash-lite-tts'));
      const part = c && c.content && c.content.parts && c.content.parts.find(x => x.inlineData || x.inline_data); if (!part) throw Error('no audio');
      const inl = part.inlineData || part.inline_data, bin = atob(inl.data), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const rate = +((/rate=(\d+)/.exec(inl.mimeType || inl.mime_type || '') || [])[1] || 24000);
      const C = V.ctx || (V.ctx = new (window.AudioContext || window.webkitAudioContext)()); if (C.state !== 'running') await C.resume().catch(() => {});
      const buf = await C.decodeAudioData(bin.startsWith('RIFF') ? u8.buffer : pcmWav(u8, rate));
      if (V.rec || (tok && tok.dead) || my !== V.gen) return;   /* a newer one was asked for meanwhile */
      ui().state('speak');
      await new Promise(res => { const s = C.createBufferSource(); s.buffer = buf; s.connect(C.destination); s.onended = () => { V.end = null; res(); }; V.end = res; V.src = s; s.start(); });
      V.src = null;
    } catch (e) { if (my === V.gen) ui().note(t('voice') + why(e), 'er'); }
    finally { if (my === V.gen && !V.rec && !(TEACH.tok && TEACH.tok !== tok)) ui().state(null); }
  }

  /* ---------- the teacher: steps shown one by one; any action of the person stops it (one Undo for all) ---------- */
  const TEACH = { tok: null };
  function teachStop() { const k = TEACH.tok; if (k) { k.dead = true; TEACH.tok = null; for (const [n, f] of k.ls) removeEventListener(n, f, true); if (k.batch) { k.batch = false; o.batch && o.batch.end(); } }
    hush(); o.flashOff && o.flashOff(); if (!V.rec) ui().state(null); }
  function teachBegin() { teachStop(); const tok = { dead: false, ls: [] }; TEACH.tok = tok;
    setTimeout(() => { if (tok.dead) return; const f = e => { if (e.type === 'keydown' && (e.key === 'Shift' || e.key === 'Control')) return;
        if (o.teachIgnore && o.teachIgnore(e, tok)) return; teachStop(); };
      for (const n of ['pointerdown', 'keydown', 'wheel']) { addEventListener(n, f, true); tok.ls.push([n, f]); } }, 350);
    return tok; }
  function exec1(c) { try { const r = o.exec ? o.exec(c) : null; return r && typeof r === 'object' ? r : { text: String(r || ''), kind: 'ok' }; } catch (e) { return { text: e.message, kind: 'er' }; } }
  async function runSteps(steps, intro) {
    const tok = teachBegin(); if (o.batch) { o.batch.begin(); tok.batch = true; }
    try {
      if (intro) { ui().note(intro, 'ok'); await speak(intro, tok); }
      for (const st of steps) {
        if (tok.dead) break; const c = String(st.cmd || '').trim().replace(/;+$/, '');
        if (c && o.flash) o.flash(c);
        if (st.say) { ui().note('👉 ' + st.say, 'ok'); await speak(String(st.say), tok); }
        if (tok.dead) break;
        if (c) { await wait(250); const r = exec1(c); ui().line && ui().line(c + ';', r.text, r.kind); if (r.kind === 'er') { ui().note(t('stopped') + c + ': ' + r.text, 'er'); break; } o.after && o.after(!!tok.persp); }
        await wait(600);
      }
    } finally { if (tok.batch) { tok.batch = false; o.batch && o.batch.end(); } if (TEACH.tok === tok) teachStop(); }
  }
  function runCmds(L) {
    if (!L.length) return null; o.batch && o.batch.begin(); let bad = null;
    try { for (let c of L) { c = c.trim().replace(/;+$/, ''); if (!c) continue; const r = exec1(c); ui().line && ui().line(c + ';', r.text, r.kind); if (r.kind === 'er') { bad = c + ': ' + r.text; break; } } }
    finally { o.batch && o.batch.end(); o.after && o.after(); }
    return bad;
  }

  /* ---------- one question: typed words, or the recorded voice (with what the person clicked meanwhile) ---------- */
  async function ask(text, wav, tel) {
    if (!ready()) { ui().note(t('nokey'), 'er'); keyBox(true); return; }
    const voice = !!wav, at = o.attach ? o.attach() : [], tt = tel && tel.length ? [{ text: 'telemetry (seconds from the press):\n' + tel.join('\n') }] : [];
    const h = ui().ask(voice ? '🎤 ' + wav.sec.toFixed(1) + ' s' : text, at); ui().state('think');
    const part = voice ? { inlineData: { mimeType: 'audio/wav', data: wav.b64 } } : { text: text || '(attached file)' };
    try {
      const { c, txt } = await gemini(chat.slice(-20).concat([{ role: 'user', parts: at.concat(tt, [part]) }]),
        { system_instruction: { parts: [{ text: BASE(voice) }] }, tools: SEARCH, generationConfig: { temperature: voice ? 0.4 : 0.3 } });
      if (!txt) throw Error(t('empty') + (c && c.finishReason ? ' (' + c.finishReason + ')' : ''));
      const a = readJ(txt);
      if (voice) h.heard(a.heard || '?');
      h.reply(a.reply, 'ai');
      chat.push({ role: 'user', parts: at.concat(tt, [{ text: voice ? (a.heard || '(voice)') : (text || '(attached file)') }]) },
        { role: 'model', parts: [{ text: JSON.stringify({ reply: a.reply, commands: a.commands }) }] });
      if (a.steps.length) { ui().state(null); await runSteps(a.steps, voice ? a.reply : ''); return; }
      const bad = runCmds(a.commands); if (bad) ui().note(t('failed') + bad, 'er');
      if (voice || (ls('gas-typed', '') === 'on' ? true : ls('gas-typed', '') === 'off' ? false : o.speakTyped)) await speak(bad ? t('notdone') + bad.replace(/^[^:]*:\s*/, '') : a.reply);
    } catch (e) { h.reply(why(e), 'er'); }
    if (!V.rec && !TEACH.tok) ui().state(null);
  }
  /* a plain answer (no JSON), e.g. "explain this button" */
  async function plain(q) { const { txt } = await gemini([{ role: 'user', parts: [{ text: q }] }], { system_instruction: { parts: [{ text: BASE(false).split('Reply with ONE JSON')[0] + '\n\n' + (o.prompt ? o.prompt() : '') }] } }); return txt; }

  /* ---------- the microphone: nothing is recorded or sent unless it is held ---------- */
  async function open() {
    if (V.stream) return;
    const C = V.ctx || (V.ctx = new (window.AudioContext || window.webkitAudioContext)());
    V.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    if (C.state !== 'running') await C.resume().catch(() => {}); V.rate = C.sampleRate;
    const src = C.createMediaStreamSource(V.stream), node = C.createScriptProcessor(4096, 1, 1);
    node.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); if (V.rec) V.buf.push(new Float32Array(d));
      if (ui().level) { let q = 0; for (let i = 0; i < d.length; i++) q += d[i] * d[i]; const db = 20 * Math.log10(Math.sqrt(q / d.length) + 1e-9); ui().level(Math.max(0, Math.min(100, (db + 60) / 50 * 100))); } };
    src.connect(node); node.connect(C.destination);
    const go = () => { if (V.ctx && V.ctx.state !== 'running') V.ctx.resume().catch(() => {}); };
    addEventListener('pointerdown', go, { once: true, capture: true }); addEventListener('keydown', go, { once: true, capture: true });
  }
  function wav16(chunks, rate) { let n = 0; for (const c of chunks) n += c.length; const all = new Float32Array(n); let p = 0; for (const c of chunks) { all.set(c, p); p += c.length; }
    const R = 16000, k = rate / R, m = Math.floor(n / k), pcm = new Int16Array(m); for (let i = 0; i < m; i++) { const x = Math.max(-1, Math.min(1, all[Math.floor(i * k)])); pcm[i] = x < 0 ? x * 0x8000 : x * 0x7fff; }
    const u = new Uint8Array(pcmWav(new Uint8Array(pcm.buffer), R)); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return { b64: btoa(s), sec: m / R }; }
  async function hold() {
    if (V.rec) return; hush(); teachStop();
    if (!ready()) { ui().note(t('nokey'), 'er'); keyBox(true); return; }
    try { await open(); if (V.ctx.state !== 'running') await V.ctx.resume(); } catch (e) { ui().note(t('nomic') + (e.name === 'NotAllowedError' ? '✕' : e.message), 'er'); ui().state(null); return; }
    V.buf = []; V.rec = true; V.t0 = performance.now(); V.tel = o.onHold ? (o.onHold() || []) : []; ui().state('rec');
  }
  function release() {
    if (!V.rec) return; V.rec = false;
    if (performance.now() - V.t0 < 350) { ui().state(null); ui().note(t('short'), 'ai'); V.tel = null; return; }
    const tel = V.tel || []; V.tel = null; const w = wav16(V.buf, V.rate);
    if (o.onVoice) { ui().state(null); o.onVoice(w); return; }   /* the phone as a remote: its voice goes to the computer */
    ask(null, w, tel);
  }
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
  addEventListener('keydown', e => {
    if (e.code === 'Space' && V.rec) { e.preventDefault(); return; }
    if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.altKey || e.metaKey || !o.lang || document.querySelector('.gga-back')) return;
    if (o.canHold ? !o.canHold(e) : typing()) return;
    e.preventDefault(); hold();
  });
  addEventListener('keyup', e => { if (e.code === 'Space' && V.rec) { e.preventDefault(); release(); } });
  addEventListener('blur', () => { if (V.rec) { V.rec = false; ui().state(null); } });

  /* ---------- the common bar (day and night), for pages without their own ---------- */
  const css = `
.gas{position:sticky;bottom:0;z-index:40;margin:24px auto 0;max-width:1240px;padding:12px 16px;border:1px solid #c9d0da;border-bottom:0;background:linear-gradient(#f7f9fb,#e9eef3);box-shadow:0 -4px 14px rgba(0,0,0,.08)}
.gas .row{display:flex;gap:10px;align-items:center}
.gas .mic{flex:none;width:52px;height:52px;border-radius:50%!important;border:0;background:linear-gradient(#3a93f5,#0b63d1);color:#fff;cursor:pointer;display:grid;place-items:center;box-shadow:0 4px 12px rgba(11,99,209,.35);touch-action:none}
.gas .mic svg{width:22px;height:26px}.gas .mic.rec{background:linear-gradient(#ff6b5b,#d0281b);animation:gasp 1s infinite}.gas .mic.think{background:#8a98ab}.gas .mic.speak{background:linear-gradient(#ffb347,#f28c1b)}
@keyframes gasp{50%{box-shadow:0 0 0 8px rgba(208,40,27,.18)}}
.gas input{flex:1;min-width:0;height:48px;padding:0 14px;border:1px solid #c4cbd5;background:#fff;font:16px 'Noto Sans Georgian',sans-serif;color:var(--ink,#1d2533);border-radius:7px}
.gas .go{flex:none;height:48px;padding:0 18px;border:0;border-radius:7px;background:linear-gradient(#3a93f5,#0b63d1);color:#fff;font:700 16px 'Noto Sans Georgian',sans-serif;cursor:pointer}
.gas .k{flex:none;width:44px;height:44px;border:1px solid #c9d0da;background:#fff;border-radius:7px;cursor:pointer;font-size:18px}
.gas .out{margin:0 0 8px;font-size:15px;line-height:1.5;max-height:9em;overflow:auto}.gas .out:empty{display:none}
.gas .out .h{color:var(--muted,#5d6675)}.gas .out .ai,.gas .out .ok{color:#0b4fae;font-weight:600}.gas .out .er{color:#a5281b}
.gas .keyrow{display:flex;gap:8px;margin:0 0 8px}.gas .keyrow[hidden]{display:none}
body.night .gas{background:linear-gradient(#1d2738,#141c2a);border-color:#33445e}body.night .gas input,body.night .gas .k{background:#0f1726;border-color:#33445e;color:#e6edf8}body.night .gas .out .ai,body.night .gas .out .ok{color:#8fc1ff}`;
  const MIC = '<svg viewBox="0 0 20 24" aria-hidden="true"><path d="M10 1a4 4 0 0 0-4 4v7a4 4 0 0 0 8 0V5a4 4 0 0 0-4-4z" fill="currentColor"/><path d="M3 11a7 7 0 0 0 14 0M10 18v4M6 22h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const barUI = {
    ask(label) { const out = $('gasOut'); out.textContent = ''; const a = document.createElement('div'); a.className = 'h'; a.textContent = (label && label[0] === '🎤' ? '' : t('heard')) + label; out.append(a);
      const b = document.createElement('div'); b.className = 'h'; b.textContent = t('think'); out.append(b);
      return { heard: x => { a.textContent = t('heard') + x; }, reply: (x, k) => { b.className = k; b.textContent = x; } }; },
    note(x, k) { const out = $('gasOut'); const d = document.createElement('div'); d.className = k; d.textContent = x; out.append(d); out.scrollTop = out.scrollHeight; },
    state(st) { const m = $('gasMic'); if (m) m.className = 'mic' + (st ? ' ' + st : ''); }
  };
  const NOUI = { ask: () => ({ heard() {}, reply() {} }), note() {}, state() {} };
  const ui = () => o.ui || ($('gasMic') ? barUI : NOUI);
  function keyBox(open) { const r = $('gasKey'); if (!r) return; r.hidden = !open; if (open) $('gasKeyIn').focus(); }
  function paint() { if (!$('gasIn')) return; $('gasIn').placeholder = t('ph'); $('gasMic').title = t('hold'); $('gasMic').setAttribute('aria-label', t('hold'));
    $('gasGo').textContent = t('send'); $('gasK').title = t('key'); $('gasKeyIn').placeholder = t('keyph'); $('gasKeySave').textContent = t('keysave'); $('gasKeyDel').textContent = t('keydel'); }
  function build(where) {
    if (!$('gas-css')) { const s = document.createElement('style'); s.id = 'gas-css'; s.textContent = css; document.head.append(s); }
    const box = document.createElement('section'); box.className = 'gas'; box.setAttribute('aria-label', 'assistant');
    box.innerHTML = '<div class="out" id="gasOut" aria-live="polite"></div>' +
      '<div class="keyrow" id="gasKey" hidden><input id="gasKeyIn" type="password" autocomplete="off" spellcheck="false"><button type="button" class="go" id="gasKeySave"></button><button type="button" class="k" id="gasKeyDel" style="width:auto;padding:0 12px"></button></div>' +
      '<form class="row" id="gasForm"><button type="button" class="mic" id="gasMic">' + MIC + '</button><input id="gasIn" autocomplete="off"><button type="submit" class="go" id="gasGo"></button><button type="button" class="k" id="gasK">🔑</button></form>';
    where.append(box);
    const mic = $('gasMic');
    mic.addEventListener('pointerdown', e => { e.preventDefault(); mic.setPointerCapture(e.pointerId); hold(); });
    mic.addEventListener('pointerup', release); mic.addEventListener('pointercancel', release);
    $('gasForm').addEventListener('submit', e => { e.preventDefault(); const v = $('gasIn').value.trim(); if (!v) return; $('gasIn').value = '';
      if (key(v)) return; ask(v); });
    $('gasK').addEventListener('click', () => keyBox($('gasKey').hidden));
    $('gasKeySave').addEventListener('click', () => { const v = $('gasKeyIn').value.trim(); if (!v) return; lsSet(KEYN, v); $('gasKeyIn').value = ''; keyBox(false); barUI.note(t('keyok'), 'ok'); });
    $('gasKeyDel').addEventListener('click', () => { lsSet(KEYN, ''); $('gasKeyIn').value = ''; keyBox(false); });
    paint();
  }
  /* "KEY <key>;" — the same command everywhere */
  function key(v) { const m = /^KEY\s+(\S+?);?$/i.exec(v.trim()); if (!m) return false; lsSet(KEYN, m[1]); ui().note(t('keyok'), 'ok'); return true; }

  window.SnarkVoice = {
    init(opts) { o = opts || {}; if (o.where && !$('gasMic')) build(o.where);
      /* the phone remote comes with the assistant on every page (the phone's own page does not show it) */
      if (!o.onVoice && o.remote !== false) { const go = () => window.SnarkRemote && SnarkRemote.mount({ api: o.api || ((a, b) => window.SNARKCabinet.call(a, b)), lang: o.lang, place: o.remotePlace, button: o.remoteButton });
        document.body ? go() : addEventListener('DOMContentLoaded', go, { once: true }); } },
    askVoice: w => ask(null, w, []), voiceOut: f => { voiceOut = f || null; },
    repaint: paint, ask: (text) => ask(text), hold, release, open, speak, hush, plain, key,
    teachBegin, teachStop, runSteps, runCmds,
    tel: line => { if (V.rec && V.tel) V.tel.push(line); }, since: () => ((performance.now() - V.t0) / 1000).toFixed(1),
    recording: () => V.rec, speaking: () => !!V.src, hasKey: ready
  };
})();

/* ======================================================================================================
   PART 2 — the phone as the remote (it comes with the assistant: every page that has the assistant gets the 📱 button)
   ====================================================================================================== */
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
      wait: 'ველოდები ტელეფონს…', on: '📱 ტელეფონი მიერთებულია', direct: 'პირდაპირ', relay: 'სერვერით', off: 'გათიშვა', expired: 'კოდს ვადა გაუვიდა — დახურე და თავიდან სცადე.', close: 'დახურვა', err: 'ვერ მოხერხდა: ',
      intro: 'ტელეფონი ამ გვერდის პულტი ხდება: კურსორი, დაჭერა და ხმა. გვერდიდან გვერდზე გადასვლისას კავშირი რჩება.', show: 'QR კოდის ჩვენება' },
    en: { btn: '📱 Phone', title: 'Phone — remote', scan: 'Scan this code with the phone camera (2 minutes). Be signed in on the phone with the same account.',
      wait: 'Waiting for the phone…', on: '📱 Phone connected', direct: 'direct', relay: 'via server', off: 'Disconnect', expired: 'The code expired — close and try again.', close: 'Close', err: 'Failed: ',
      intro: 'The phone becomes the remote of this page: cursor, clicks and voice. The link stays when you go to another page.', show: 'Show the QR code' }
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
  let o = {}, link = null, cur = null, cx = 0, cy = 0, down = 0, lastClk = null;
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
.srm.srm-in{width:auto;max-width:520px;margin:0 auto;box-shadow:none;border:1px solid #c9d0da;border-radius:12px!important}
.srm .srm-go{padding:12px 22px;border:0;color:#fff;background:linear-gradient(#3a93f5,#0b63d1);font-size:16px}
body.night .srm.srm-in{border-color:#33445e}body.night .srm button:not(.srm-go){background:#0f1726;color:#e6edf8;border-color:#33445e}
.srm-cur{position:fixed;z-index:110;width:0;height:0;pointer-events:none}
.srm-cur i{position:absolute;display:block;background:#10161f;box-shadow:0 0 0 1px rgba(255,255,255,.8)}
.srm-cur.dn i{background:#e8590c}
.srm-cur svg{position:absolute;left:-1px;top:-1px;width:20px;height:26px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.4))}.srm-cur.dn svg path{fill:#e8590c}`;
  const E = (tag, a = {}, ...k) => { const e = document.createElement(tag); for (const x in a) { if (x === 'text') e.textContent = a[x]; else if (x.startsWith('on')) e.addEventListener(x.slice(2), a[x]); else e.setAttribute(x, a[x]); } e.append(...k); return e; };
  const qrLib = () => window.qrcode ? Promise.resolve() : new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
  let panelEl = null; const listeners = [];
  function btnPaint() { listeners.forEach(f => { try { f(); } catch (e) {} }); if (panelEl && panelEl.isConnected && !panelEl.querySelector('.qr img')) panelPaint();
    const b = document.getElementById('srmBtn'); if (!b) return; const on = !!(link && link.joined); b.classList.toggle('on', on); b.textContent = on ? t('on') + (link.who ? ' (' + link.who + ')' : '') + ' · ' + (link.mode === 'direct' ? t('direct') : t('relay')) : t('btn'); }
  let shape = (() => { try { return localStorage.getItem('srm-cur') || 'cross'; } catch (e) { return 'cross'; } })();
  function curShape(sh) { if (sh) { shape = sh; try { localStorage.setItem('srm-cur', sh); } catch (e) {} } if (!cur) return;
    const seg = (l, t, w, h) => '<i style="left:' + l + 'px;top:' + t + 'px;width:' + w + 'px;height:' + h + 'px"></i>';
    cur.innerHTML = shape === 'arrow' ? '<svg viewBox="0 0 20 26"><path d="M1 1v19l5-5 3.5 8 3-1.3-3.4-7.7H16z" fill="#fff" stroke="#10161f" stroke-width="1.4" stroke-linejoin="round"/></svg>'
      : shape === 'big' ? '<i style="left:-300vw;top:0;width:600vw;height:1px"></i><i style="left:0;top:-300vh;width:1px;height:600vh"></i>'
      : seg(-14, 0, 10, 1) + seg(5, 0, 10, 1) + seg(0, -14, 1, 10) + seg(0, 5, 1, 10) + seg(0, 0, 1, 1); }   /* a thin cross, a little gap in the middle — as in CAD */
  function cursor(show) { if (show && !cur) { cur = E('div', { class: 'srm-cur' }); document.body.append(cur); curShape(); cx = innerWidth / 2; cy = innerHeight / 2; place(); } if (!show && cur) { cur.remove(); cur = null; } }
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
    if (m.t === '_gone') { try { sessionStorage.removeItem('srm-ch'); } catch (e) {} stop(); return; }
    if (m.t === 'hello') { link.joined = true; try { sessionStorage.setItem('srm-ch', link.channel); } catch (e) {} closeBox(); cursor(true); hideBar(true); window.SnarkVoice && SnarkVoice.voiceOut(text => link.send({ t: 'speak', text })); btnPaint(); return; }
    if (m.t === 'bye') { stop(); return; }
    if (m.t === 'move') { if (!cur) cursor(true); cx += m.dx; cy += m.dy; place(); if (down) fire('pointermove', 0), fire('mousemove', 0); else fire('pointermove', 0), fire('mousemove', 0); return; }
    if (m.t === 'down') { const b = m.b === 'right' ? 2 : 0; down = b === 2 ? 2 : 1; cur && cur.classList.add('dn'); fire('pointerdown', b); fire('mousedown', b); return; }
    if (m.t === 'up') { const b = m.b === 'right' ? 2 : 0; down = 0; cur && cur.classList.remove('dn'); fire('pointerup', b); fire('mouseup', b); const el = fire(b === 2 ? 'contextmenu' : 'click', b); if (b === 0 && el && el.focus && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.focus();
      if (b === 0) { const now = performance.now(); if (lastClk && now - lastClk.t < 450 && Math.hypot(cx - lastClk.x, cy - lastClk.y) < 8) { fire('dblclick', 0, { detail: 2 }); lastClk = null; } else lastClk = { t: now, x: cx, y: cy }; } return; }   /* two clicks close together: a double click */
    if (m.t === 'wheel') { fire('wheel', 0, { deltaY: m.dy, deltaMode: 0 }); return; }
    if (m.t === 'cur') { curShape(['cross', 'big', 'arrow'].includes(m.shape) ? m.shape : 'cross'); return; }
    if (m.t === 'center') { cx = innerWidth / 2; cy = innerHeight / 2; if (cur) place(); return; }
    if (m.t === 'voice' && window.SnarkVoice) { SnarkVoice.askVoice({ b64: m.b64, sec: m.sec }); return; }
    if (m.t === 'say' && window.SnarkVoice) { SnarkVoice.ask(m.text); return; }
  }
  function hideBar(h) { document.querySelectorAll('.gas').forEach(b => { b.style.display = h ? 'none' : ''; }); }
  function stop() { try { sessionStorage.removeItem('srm-ch'); } catch (e) {} if (link) { try { link.send({ t: 'bye' }); } catch (e) {} const L = link; link = null; setTimeout(() => L.close(), 300); if (L.channel) o.api('remote_close', { channel: L.channel }).catch(() => {}); }
    cursor(false); hideBar(false); window.SnarkVoice && SnarkVoice.voiceOut(null); closeBox(); btnPaint(); }
  function closeBox() { document.querySelectorAll('.srm-back').forEach(b => b.remove()); if (panelEl && panelEl.isConnected) panelPaint(); }
  /* the menu panel "Remote": the same QR, inside the page instead of a window */
  function panelPaint() {
    if (!panelEl) return; panelEl.textContent = '';
    if (link && link.joined) {
      panelEl.append(E('div', { class: 'srm srm-in' }, E('h3', { text: t('on') }), E('div', { text: link.mode === 'direct' ? t('direct') : t('relay') }),
        E('button', { type: 'button', text: t('off'), onclick: () => stop() })));
    } else panelEl.append(E('div', { class: 'srm srm-in' }, E('h3', { text: t('title') }), E('div', { text: t('intro') }),
      E('button', { type: 'button', class: 'srm-go', text: t('show'), onclick: () => openBox(panelEl) })));
  }
  function panel(el) { panelEl = el; if (!document.getElementById('srm-css')) document.head.append(E('style', { id: 'srm-css' }, css)); panelPaint(); }
  async function openBox(target) {
    if (link && link.joined) { stop(); return; }
    if (link) { link.close(); link = null; }
    const inPanel = !!(target && target.nodeType === 1);
    const qr = E('div', { class: 'qr' }), st = E('div', { text: t('wait') });
    const box = E('div', { class: 'srm' + (inPanel ? ' srm-in' : ''), role: inPanel ? 'region' : 'dialog', 'aria-modal': inPanel ? null : 'true' }, E('h3', { text: t('title') }), qr, E('div', { text: t('scan') }), st,
      E('button', { type: 'button', text: t('close'), onclick: () => { stop(); } }));
    if (inPanel) { target.textContent = ''; target.append(box); }
    else document.body.append(E('div', { class: 'srm-back', onclick: e => { if (e.target.classList.contains('srm-back')) stop(); } }, box));
    try {
      const r = await o.api('remote_open', {});
      const L = link = Link(o.api, r.channel, 'pc', onMsg); L.channel = r.channel;
      const pc = L.pc = new RTCPeerConnection(ICE); L.useDC(pc.createDataChannel('snark'));
      await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
      await o.api('remote_put', { channel: r.channel, side: 'pc', offer: JSON.stringify(pc.localDescription) });
      await qrLib(); const q = qrcode(0, 'M'); q.addData(String(r.url).replace('remote.html#', 'remote.html?v=' + Date.now().toString(36) + '#'));   /* a new address each time: the phone never opens an old, kept copy */ q.make(); qr.innerHTML = q.createImgTag(6, 0);
      const t0 = Date.now();
      L.onState = async s => {
        if (s.phone && L.who !== s.phone) { L.who = s.phone; btnPaint(); }   /* who holds the phone: the computer shows it */
        if (s.answer && !L.answered) { L.answered = true; try { await pc.setRemoteDescription(JSON.parse(s.answer)); } catch (e) {} }
        if (!s.joined && Date.now() - t0 > 120000) { st.textContent = t('expired'); L.alive = false; }
      };
      L.poll();
    } catch (e) { st.textContent = t('err') + (e.message || e); }
  }
  async function resume(ch) {   /* the next page of the same tab takes the phone over: a new direct link, same channel */
    const L = link = Link(o.api, ch, 'pc', onMsg); L.channel = ch; L.joined = true;
    cursor(true); hideBar(true); window.SnarkVoice && SnarkVoice.voiceOut(text => L.send({ t: 'speak', text })); btnPaint();
    try { const pc = L.pc = new RTCPeerConnection(ICE); L.useDC(pc.createDataChannel('snark'));
      await pc.setLocalDescription(await pc.createOffer()); await iceDone(pc);
      await o.api('remote_put', { channel: ch, side: 'pc', offer: JSON.stringify(pc.localDescription) });
      L.onState = async s => { if (s.phone && L.who !== s.phone) { L.who = s.phone; btnPaint(); } if (s.answer && !L.answered) { L.answered = true; try { await pc.setRemoteDescription(JSON.parse(s.answer)); } catch (e) {} } };
    } catch (e) {}
    L.send({ t: 'back' }); L.poll();
  }
  function mount(opts) {
    o = Object.assign({}, o, opts || {});
    if (!document.getElementById('srm-css')) document.head.append(E('style', { id: 'srm-css' }, css));
    const ex = document.getElementById('srmBtn');
    if (o.button === false) { if (ex) ex.remove(); }   /* the site frame has its own phone button in the top bar */
    else if (ex) { if (o.place) ex.setAttribute('style', o.place); } else document.body.append(E('button', { type: 'button', id: 'srmBtn', class: 'srm-btn', style: o.place || '', onclick: () => openBox() }));
    if (mount.done) return; mount.done = true;
    btnPaint();
    addEventListener('beforeunload', () => { if (link && link.joined) { link.send({ t: 'away' }); o.api('remote_put', { channel: link.channel, side: 'pc', msgs: [{ t: 'away' }] }).catch(() => {}); } });   /* another page of the site comes: the phone waits */
    let ch = null; try { ch = sessionStorage.getItem('srm-ch'); } catch (e) {}
    if (ch && !link) resume(ch);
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
    L.offerUsed = offer;
    L.onState = async s => {   /* the computer opened another page: it sends a new offer, the phone answers again */
      if (s.offer && s.offer !== L.offerUsed) { L.offerUsed = s.offer;
        try { try { L.pc && L.pc.close(); } catch (e) {} const pc = L.pc = new RTCPeerConnection(ICE); pc.ondatachannel = e => L.useDC(e.channel);
          await pc.setRemoteDescription(JSON.parse(s.offer)); await pc.setLocalDescription(await pc.createAnswer()); await iceDone(pc);
          await p.api('remote_put', { channel: p.channel, side: 'phone', answer: JSON.stringify(pc.localDescription) }); } catch (e) {} } };
    L.send({ t: 'hello' }); L.poll();
    return L;
  }
  window.SnarkRemote = { mount, join, repaint: btnPaint, stop, panel, open: () => openBox(), state: () => ({ joined: !!(link && link.joined), mode: link ? link.mode : '', who: link ? link.who || '' : '' }), onChange: f => listeners.push(f) };
})();
