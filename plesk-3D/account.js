/* Googuly 3D — the account window, one file for every page built from template.html.
   Click on your name in the header → e-mail (confirmed or not, resend), change password, change e-mail.
   A thin bar under the header reminds to confirm the e-mail until it is confirmed.
   Use: GGAccount.init({api, lang:()=>lang, me})  — api(action, body) is the page's own API call (with CSRF). */
(function () {
  const T = {
    ka: { acc: 'ანგარიში', mail: 'ელ. ფოსტა', ok: '✓ დადასტურებულია', no: 'დაუდასტურებელია', resend: 'ბმულის ხელახლა გაგზავნა',
      sent: 'წერილი გაიგზავნა — გახსენით ბმული. შეამოწმეთ სპამიც.', bar: 'დაადასტურეთ ელ. ფოსტა — ასე პაროლის აღდგენა ყოველთვის იმუშავებს:',
      pw: 'პაროლის შეცვლა', old: 'ახლანდელი პაროლი', new: 'ახალი პაროლი (12+ სიმბოლო)', change: 'შეცვლა', pwdone: 'პაროლი შეიცვალა. სხვა მოწყობილობებზე ანგარიშიდან გამოსვლა მოხდა.',
      em: 'ელ. ფოსტის შეცვლა', newmail: 'ახალი ელ. ფოსტა', yourpw: 'პაროლი', send: 'ბმულის გაგზავნა ახალ მისამართზე',
      emdone: 'ახალ მისამართზე წერილი გაიგზავნა. ელ. ფოსტა შეიცვლება, როცა იქ ბმულს გახსნით.',
      wrong: 'პაროლი არასწორია.', short: 'პაროლი მინიმუმ 12 სიმბოლო უნდა იყოს.', taken: 'ეს ელ. ფოსტა უკვე სხვა ანგარიშს ეკუთვნის.',
      bad: 'ელ. ფოსტა არასწორია.', same: 'ეს უკვე თქვენი ელ. ფოსტაა.', many: 'ძალიან ბევრი ცდა — სცადეთ მოგვიანებით.', err: 'სერვერი ახლა ვერ პასუხობს.', close: 'დახურვა' },
    en: { acc: 'Account', mail: 'E-mail', ok: '✓ confirmed', no: 'not confirmed', resend: 'Send the link again',
      sent: 'A letter was sent — open the link. Check spam too.', bar: 'Confirm your e-mail — then password recovery always works:',
      pw: 'Change password', old: 'Current password', new: 'New password (12+ characters)', change: 'Change', pwdone: 'Password changed. Other devices were signed out.',
      em: 'Change e-mail', newmail: 'New e-mail', yourpw: 'Password', send: 'Send the link to the new address',
      emdone: 'A letter was sent to the new address. The e-mail changes when you open the link there.',
      wrong: 'Incorrect password.', short: 'Password must be at least 12 characters.', taken: 'This e-mail belongs to another account.',
      bad: 'Invalid e-mail.', same: 'This is already your e-mail.', many: 'Too many attempts — try again later.', err: 'The server is not answering right now.', close: 'Close' }
  };
  const css = `
.gga-bar{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:8px 16px;background:#fff3e6;border:1px solid #f0c48f;color:#7a4510;font-size:15px}
.gga-bar button,.gga-link{border:0;background:none;color:var(--blue,#0b63d1);font:600 15px 'Noto Sans Georgian',sans-serif;text-decoration:underline;cursor:pointer;padding:0}
#whoname{cursor:pointer;text-decoration:underline dotted;text-underline-offset:4px}
.gga-back{position:fixed;inset:0;z-index:100;background:rgba(15,25,40,.45);display:grid;place-items:center;padding:16px}
.gga{width:min(440px,100%);max-height:calc(100vh - 32px);overflow:auto;background:linear-gradient(#f7f9fb,#e9eef3);box-shadow:0 10px 30px rgba(0,0,0,.35);padding:20px 22px;display:flex;flex-direction:column;gap:12px;font:16px/1.5 'Noto Sans Georgian','Segoe UI',Arial,sans-serif;color:var(--ink,#1d2533)}
.gga h3{margin:0;display:flex;justify-content:space-between;align-items:center;font-size:22px;font-weight:800;color:#0b4fae}
.gga h4{margin:8px 0 0;padding-top:12px;border-top:1px solid #c9d0da;font-size:16px}
.gga .x{width:34px;height:34px;border:1px solid #c9d0da;background:#fff;font-size:18px;cursor:pointer;border-radius:7px}
.gga input{height:46px;padding:0 12px;border:1px solid #c4cbd5;background:#fff;font:16px 'Noto Sans Georgian',sans-serif;color:var(--ink,#1d2533);border-radius:7px}
.gga .go{min-height:46px;border:0;border-radius:7px;color:#fff;font:700 16px 'Noto Sans Georgian',sans-serif;background:linear-gradient(#3a93f5,#0b63d1);cursor:pointer}
.gga .go:disabled{opacity:.6}
.gga .st{font-weight:700}.gga .st.ok{color:#1d7a3a}.gga .st.no{color:#b5641a}
.gga .m{margin:0;font-size:14px}.gga .m.e{color:#a5281b}.gga .m.g{color:#1d7a3a}.gga .m:empty{display:none}
body.night .gga{background:linear-gradient(#1d2738,#141c2a);color:#e6edf8}body.night .gga h3{color:#8fc1ff}body.night .gga input,body.night .gga .x{background:#0f1726;border-color:#33445e;color:#e6edf8}
body.night .gga-bar{background:#2a2118;border-color:#5a3d1c;color:#f2c48f}`;
  let o = null, me = null;
  const t = k => (T[o.lang()] || T.en)[k];
  const E = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) { if (k === 'text') e.textContent = a[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]); else e.setAttribute(k, a[k]); } e.append(...kids); return e; };
  const why = err => err.status === 401 ? t('wrong') : err.status === 409 ? t('taken') : err.status === 429 ? t('many')
    : /12/.test(err.message) ? t('short') : /same/.test(err.message) ? t('same') : /email/.test(err.message) ? t('bad') : t('err');
  async function act(btn, msg, action, body, done) {
    msg.className = 'm'; msg.textContent = ''; btn.disabled = true;
    try { await o.api(action, Object.assign({ lang: o.lang() }, body)); msg.className = 'm g'; msg.textContent = t(done); return true; }
    catch (err) { msg.className = 'm e'; msg.textContent = why(err); return false; }
    finally { btn.disabled = false; }
  }
  function bar() {
    document.querySelectorAll('.gga-bar').forEach(b => b.remove());
    if (!me || me.email_verified !== false) return;
    const msg = E('span');
    const b = E('div', { class: 'gga-bar' }, E('span', { text: t('bar') }), E('b', { text: me.email }),
      E('button', { type: 'button', text: t('resend'), onclick: async e => { const ok = await act(e.currentTarget, msg, 'verify_resend', {}, 'sent'); if (ok) msg.className = ''; } }), msg);
    document.querySelector('header').after(b);
  }
  function open() {
    close();
    const box = E('div', { class: 'gga', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('acc') });
    box.append(E('h3', {}, E('span', { text: t('acc') }), E('button', { type: 'button', class: 'x', 'aria-label': t('close'), text: '✕', onclick: close })));
    // e-mail and its state
    const m1 = E('p', { class: 'm' });
    const st = E('span', { class: 'st ' + (me.email_verified ? 'ok' : 'no'), text: me.email_verified ? t('ok') : t('no') });
    box.append(E('div', {}, E('div', { text: t('mail') + ': ' }, E('b', { text: me.email || '' })), st));
    if (!me.email_verified) box.append(E('button', { type: 'button', class: 'gga-link', text: t('resend'), onclick: e => act(e.currentTarget, m1, 'verify_resend', {}, 'sent') }), m1);
    // password
    const oldp = E('input', { type: 'password', autocomplete: 'current-password', placeholder: t('old') });
    const newp = E('input', { type: 'password', autocomplete: 'new-password', placeholder: t('new') });
    const m2 = E('p', { class: 'm' }), b2 = E('button', { type: 'submit', class: 'go', text: t('change') });
    box.append(E('h4', { text: t('pw') }), E('form', { style: 'display:flex;flex-direction:column;gap:10px', onsubmit: async e => {
      e.preventDefault(); if (newp.value.length < 12) { m2.className = 'm e'; m2.textContent = t('short'); return; }
      if (await act(b2, m2, 'password_change', { old: oldp.value, new: newp.value }, 'pwdone')) { oldp.value = newp.value = ''; }
    } }, oldp, newp, b2, m2));
    // e-mail change
    const nm = E('input', { type: 'text', inputmode: 'email', name: 'gga-new-address', autocomplete: 'off', spellcheck: 'false', placeholder: t('newmail') });
    const pw = E('input', { type: 'password', name: 'gga-confirm', autocomplete: 'new-password', placeholder: t('yourpw'), readonly: '' });
    pw.addEventListener('focus', () => pw.removeAttribute('readonly'), { once: true });   /* the browser does not fill it by itself */
    const m3 = E('p', { class: 'm' }), b3 = E('button', { type: 'submit', class: 'go', text: t('send') });
    box.append(E('h4', { text: t('em') }), E('form', { style: 'display:flex;flex-direction:column;gap:10px', onsubmit: async e => {
      e.preventDefault(); if (await act(b3, m3, 'email_change', { email: nm.value.trim(), password: pw.value }, 'emdone')) { pw.value = ''; }
    } }, nm, pw, b3, m3));
    const back = E('div', { class: 'gga-back', onclick: e => { if (e.target === back) close(); } }, box);
    document.body.append(back); oldp.focus();
  }
  function close() { document.querySelectorAll('.gga-back').forEach(b => b.remove()); }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.GGAccount = {
    init(opts) {
      o = opts; me = opts.me;
      if (!document.getElementById('gga-css')) document.head.append(E('style', { id: 'gga-css' }, css));
      const n = document.getElementById('whoname');
      if (n && !n.dataset.gga) { n.dataset.gga = 1; n.setAttribute('role', 'button'); n.tabIndex = 0;
        n.addEventListener('click', () => me && me.email && open());
        n.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); me && me.email && open(); } }); }
      bar();
    },
    repaint() { if (o) { bar(); if (document.querySelector('.gga-back')) open(); } }
  };
})();
