/* Googuly 3D — THE SITE FRAME. One file for every page (see FRAME.md).
   It draws: the top bar (logo · bell · money · day/night · phone · account ring, or languages + "Guest"),
   the top menu (Tools · My files · 3D search · Gallery · Remote), the account menu under the ring,
   the confirm-e-mail bar, small dialogs (feedback, help, price breakdown) and messages.
   A page only writes its own content inside <main id="content" class="page">.

   Use:
     <script src="site.js"></script>
     GGSite.start({ need:'user',            // 'user' = guests go to the sign-in panel first; 'any' = open to everyone
                    tabs:true, tab:'tools',  // show the top menu, which item is open
                    onTab:id=>true,          // the page shows that menu item itself (workspace); otherwise it opens workspace.html#id
                    onLang:()=>{} })         // the language changed: repaint the page
       .then(me => …)                        // me = the answer of api('me') (null for a guest on an 'any' page)
     GGSite.api(action, body)  GGSite.lang()  GGSite.me  GGSite.E(tag, attrs, ...kids)  GGSite.toast(text)
     GGSite.setBalance(newBalance)           // after a payment: the money in the bar flashes and shows the change
     GGSite.prices()  GGSite.priceTag(op)  GGSite.showPrice(op)  GGSite.pay(op)   // prices are the server's, never the page's
     GGSite.feedback()  GGSite.tab(id)  GGSite.repaintBar() */
(function () {
  'use strict';
  const API = 'personal-cabinet/api/api.php';
  const LANGS = {"ka": ["ქართული", "Georgian", 0, "ინჟინერი ღრუბელზე"], "en": ["English", "English", 0, "Engineer in the cloud"], "uk": ["Українська", "Ukrainian", 0, "Інженер у хмарі"], "de": ["Deutsch", "German", 0, "Ingenieur in der Cloud"], "fr": ["Français", "French", 0, "L'ingénieur dans le cloud"], "es": ["Español", "Spanish", 0, "Ingeniero en la nube"], "it": ["Italiano", "Italian", 0, "Ingegnere nel cloud"], "pt": ["Português", "Portuguese", 0, "Engenheiro na nuvem"], "tr": ["Türkçe", "Turkish", 0, "Buluttaki mühendis"], "pl": ["Polski", "Polish", 0, "Inżynier w chmurze"], "hy": ["Հայերեն", "Armenian", 0, "Ինժեներ ամպում"], "az": ["Azərbaycanca", "Azerbaijani", 0, "Buludda mühəndis"], "ar": ["العربية", "Arabic", 1, "مهندس في السحابة"], "he": ["עברית", "Hebrew", 1, "מהנדס בענן"], "fa": ["فارسی", "Persian", 1, "مهندس در ابر"], "zh": ["中文", "Chinese", 0, "云端工程师"], "ja": ["日本語", "Japanese", 0, "クラウドのエンジニア"], "ko": ["한국어", "Korean", 0, "클라우드 속 엔지니어"], "hi": ["हिन्दी", "Hindi", 0, "क्लाउड में इंजीनियर"], "ru": ["Русский", "Russian", 0, "Инженер в облаке"]};
  /* flags: pictures in flags/<language>.svg (flag-icons, MIT) — emoji flags do not show on Windows. A flag stands for the language. */
  const CODE = { ka: 'GE', en: 'EN', uk: 'UA' };   /* the short mark next to the flag; others: the language code */
  const code = l => CODE[l] || l.toUpperCase();
  const flag = l => E('img', { class: 'gs-flag', src: 'flags/' + l + '.svg', alt: '', width: '24', height: '18', loading: 'lazy' });
  const COUNTRY = { GE: 'ka', GB: 'en', US: 'en', IE: 'en', AU: 'en', NZ: 'en', CA: 'en', RU: 'ru', BY: 'ru', KZ: 'ru', UA: 'uk', FR: 'fr', DE: 'de', ES: 'es', IT: 'it', TR: 'tr', AZ: 'az', AM: 'hy', PL: 'pl', PT: 'pt', BR: 'pt', CN: 'zh', JP: 'ja', KR: 'ko' };
  const T = {
    ka: { guest: 'სტუმარი', signin: 'შესვლა', tools: 'ინსტრუმენტები', files: 'ჩემი ფაილები', search: '3D ძებნა', gallery: 'გალერეა', remote: 'რემოუთი',
      bell: 'შეტყობინებები', nonote: 'ახალი შეტყობინება არ არის.', money: 'საფულე', phone: 'ტელეფონი (რემოუთი)', phoneon: 'ტელეფონი მიერთებულია',
      security: 'უსაფრთხოება', wallet: 'საფულე', data: 'ჩემი მონაცემები', assistant: 'ასისტენტი', year: 'ჩემი წელი', theme: 'გაფორმება', day: 'დღე', night: 'ღამე', auto: 'ავტომატური',
      language: 'ენა', admin: 'ადმინკა', feedback: 'უკუკავშირი', help: 'დახმარება', out: 'გასვლა', profile: 'პირადი მონაცემები', other: 'სხვა ენები',
      lsearch: 'ენის ძებნა…', nores: 'ვერ მოიძებნა', close: 'დახურვა', soon: 'ეს ნაწილი კეთდება.', helpsoon: 'დახმარების გვერდი კეთდება. მანამდე კითხვა „უკუკავშირით“ მოგვწერეთ ან ასისტენტს ჰკითხეთ.',
      fbtitle: 'უკუკავშირი', fbbug: 'შეცდომა', fbidea: 'იდეა', fbother: 'სხვა', fbph: 'რა მოხდა, ან რა გინდათ, რომ იყოს? (რომელ გვერდზე, რას აკეთებდით)', send: 'გაგზავნა',
      fbok: 'მადლობა! წერილი მივიდა.', fbshort: 'დაწერეთ რამდენიმე სიტყვა.', err: 'ვერ მოხერხდა — სცადეთ ცოტა ხანში.', many: 'ძალიან ბევრი ცდა — სცადეთ ხვალ.',
      bar: 'დაადასტურეთ ელ. ფოსტა — ასე პაროლის აღდგენა ყოველთვის იმუშავებს:', resend: 'ბმულის ხელახლა გაგზავნა', sent: 'წერილი გაიგზავნა — გახსენით ბმული. შეამოწმეთ სპამიც.',
      price: 'ფასი', pricewhy: 'რისგან შედგება ფასი', total: 'სულ', pnone: 'ამ მოქმედებას ფასი არ აქვს.', low: 'ბალანსზე ცოტა დარჩა', zero: 'ბალანსი ამოიწურა',
      wtopic: 'საფულე', ntopic: 'თემაში ახალი შეტყობინება:' },
    en: { guest: 'Guest', signin: 'Sign in', tools: 'Tools', files: 'My files', search: '3D search', gallery: 'Gallery', remote: 'Remote',
      bell: 'Notifications', nonote: 'No new notifications.', money: 'Wallet', phone: 'Phone (remote)', phoneon: 'Phone connected',
      security: 'Security', wallet: 'Wallet', data: 'My data', assistant: 'Assistant', year: 'My year', theme: 'Appearance', day: 'Day', night: 'Night', auto: 'Automatic',
      language: 'Language', admin: 'Admin', feedback: 'Feedback', help: 'Help', out: 'Sign out', profile: 'Personal details', other: 'Other languages',
      lsearch: 'Search language…', nores: 'Not found', close: 'Close', soon: 'This part is being built.', helpsoon: 'The help page is being built. Until then, write to us with Feedback or ask the assistant.',
      fbtitle: 'Feedback', fbbug: 'Mistake', fbidea: 'Idea', fbother: 'Other', fbph: 'What happened, or what would you like to have? (which page, what you were doing)', send: 'Send',
      fbok: 'Thank you! The message arrived.', fbshort: 'Write a few words.', err: 'Failed — try again in a moment.', many: 'Too many tries — try again tomorrow.',
      bar: 'Confirm your e-mail — then password recovery always works:', resend: 'Send the link again', sent: 'A letter was sent — open the link. Check spam too.',
      price: 'Price', pricewhy: 'What the price is made of', total: 'Total', pnone: 'This action has no price.', low: 'Little left on the balance', zero: 'The balance is used up',
      wtopic: 'Wallet', ntopic: 'New message in the thread:' }
  };

  /* ---------- small helpers ---------- */
  const E = (tag, a = {}, ...kids) => { const e = document.createElement(tag); for (const k in a) { const v = a[k]; if (v == null || v === false) continue;
      if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
    for (const c of kids) if (c != null && c !== false) e.append(c); return e; };
  const ls = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  let lang = 'ka', choice = 'auto', suggested = null, me = null, opts = {}, csrf = '', prices = null, curTab = null;
  const t = k => (T[lang] || T.en)[k] ?? T.en[k];
  const tr = o => typeof o === 'string' ? o : (o && (o[lang] || o.en || Object.values(o)[0])) || '';

  async function api(a, body) {
    const r = await fetch(API + '?a=' + a, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF': csrf } : {}) }, body: JSON.stringify(body || {}) });
    let v = {}; try { v = await r.json(); } catch (e) {}
    if (v && v.csrf) csrf = v.csrf;
    if (!r.ok) { const e = new Error(v.error || ''); e.status = r.status; e.body = v; throw e; }
    return v;
  }

  /* money: the server's decimal text, shown in dollars */
  const micro = s => { s = String(s ?? '0'); const neg = s[0] === '-'; if (neg) s = s.slice(1); const [i, f = ''] = s.split('.'); const v = (parseInt(i || '0', 10) * 1e6) + parseInt((f + '000000').slice(0, 6), 10); return neg ? -v : v; };
  function usd(s, sign) {   /* 2 places, more only when the amount is smaller than a cent */
    const v = micro(s), a = Math.abs(v); let txt = (a / 1e6).toFixed(2);
    if (a && a < 10000) txt = (a / 1e6).toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
    return (v < 0 ? '−' : (sign && v > 0 ? '+' : '')) + '$' + txt;
  }

  /* ---------- language ---------- */
  const browserLang = () => { for (const l of (navigator.languages || [navigator.language || 'en'])) { const c = String(l).slice(0, 2).toLowerCase(); if (LANGS[c]) return c; } return 'en'; };
  const detect = () => suggested || browserLang();
  { const v = ls('gg-lang'); if (v === 'auto' || LANGS[v]) choice = v; }
  lang = choice === 'auto' ? detect() : choice;
  async function countryGuess() {   /* GeoJS sees the visitor's network address only; any failure → the browser's language */
    if (choice !== 'auto') return;
    const c = new AbortController(), tm = setTimeout(() => c.abort(), 2500);
    try { const r = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: c.signal, cache: 'no-store' }); const d = await r.json(); const g = COUNTRY[String(d.country_code || '').toUpperCase()]; if (g && LANGS[g]) suggested = g; } catch (e) {}
    finally { clearTimeout(tm); }
    if (choice === 'auto' && detect() !== lang) { lang = detect(); paintAll(); }
  }
  function setLang(v) { choice = v; lang = v === 'auto' ? detect() : v; lsSet('gg-lang', v); paintAll(); }

  /* ---------- day / night / automatic ---------- */
  const themeChoice = () => { const v = ls('gg-theme'); if (v === 'day' || v === 'night' || v === 'auto') return v; return ls('gg-night') === '1' ? 'night' : 'day'; };
  const isNightNow = () => { const h = new Date().getHours(); return h >= 20 || h < 7; };
  function applyTheme() { const c = themeChoice(), n = c === 'auto' ? isNightNow() : c === 'night'; document.body.classList.toggle('night', n); lsSet('gg-night', n ? '1' : '0'); }
  function setTheme(v) { lsSet('gg-theme', v); applyTheme(); paintMenu(); }
  setInterval(() => { if (themeChoice() === 'auto') applyTheme(); }, 300000);

  /* ---------- styles ---------- */
  const CSS = `
:root{--ink:#1d2533;--muted:#5d6675;--blue:#0b63d1;--orange:#d9822b;--panel:#eef1f5;color-scheme:light}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
html,body{margin:0}
body{font:16px/1.5 'Noto Sans Georgian','Segoe UI',Arial,sans-serif;color:var(--ink);background:#e6e9ee;padding:8px;min-height:100vh;overflow-x:clip}
body.wait main{visibility:hidden}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
.gs-top{position:relative;z-index:80;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:8px 18px 8px 24px;background:#fff;box-shadow:0 0 0 1px #8f98a6,0 2px 12px rgba(15,30,60,.07)}
.gs-brand{display:flex;align-items:center;gap:12px;text-decoration:none}
.gs-brand svg{width:46px;height:46px;flex:none}
.gs-brand b{font-size:clamp(26px,2.8vw,40px);font-weight:800;letter-spacing:-.5px;color:#0b4fae;white-space:nowrap;line-height:1}.gs-brand b span{color:#f28c1b}
.gs-slogan{padding-left:16px;border-left:2px solid #e3e8ef;font-size:clamp(15px,1.4vw,21px);font-weight:600;color:#55606e;line-height:1.25}
.gs-badge{margin-left:auto;color:#5b6878;font:600 14px 'Noto Sans Georgian',sans-serif;white-space:nowrap}@media(max-width:1100px){.gs-badge{display:none}}
.gs-right{display:flex;align-items:center;gap:8px;margin-left:auto}.gs-badge+.gs-right{margin-left:0}
.gs-pill{position:relative;display:flex;align-items:center;justify-content:center;gap:7px;height:42px;min-width:42px;padding:0 12px;border:1.5px solid #dbe3ee;border-radius:7px;background:#fff;color:#1565d8;font:600 15px 'Noto Sans Georgian',sans-serif;cursor:pointer;text-decoration:none;white-space:nowrap}
.gs-pill:hover{border-color:#9fbbe6}.gs-pill:focus-visible,.gs-ring:focus-visible{outline:3px solid #f28c1b;outline-offset:2px}
.gs-pill svg{width:21px;height:21px;flex:none}.gs-pill[aria-pressed=true]{background:#1565d8;color:#fff;border-color:#1565d8}
.gs-count{position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#d93025;color:#fff;font:700 12px/20px sans-serif;text-align:center}
.gs-money{font-variant-numeric:tabular-nums;font-weight:700}.gs-money.low{color:#c25e00;border-color:#f0c48f;background:#fff6eb}.gs-money.zero{color:#c5221f;border-color:#f3b1ac;background:#fdeceb}
.gs-money .gs-d{position:absolute;right:0;top:100%;margin-top:4px;padding:2px 8px;border-radius:6px;background:#1d2533;color:#fff;font-size:13px;animation:gsfade 2.6s forwards;pointer-events:none}
.gs-money.flash{animation:gsflash .9s 2}@keyframes gsflash{50%{background:#ffe7a3}}@keyframes gsfade{0%,70%{opacity:1}100%{opacity:0;transform:translateY(6px)}}
.gs-dn{padding:3px}.gs-dn span{width:38px;height:34px;border-radius:6px;display:grid;place-items:center;font-size:19px}.gs-dn .sun{background:#fff3cf;color:#f5a300}.gs-dn .moon{color:#9bb0cc}
body.night .gs-dn .sun{background:none;color:#7d8aa0}body.night .gs-dn .moon{background:#12305a;color:#fff}
.gs-phone.on{background:#e8f6ec;color:#1d7a3a;border-color:#9fd3ae}
.gs-ring{width:44px;height:44px;padding:0;border:0;border-radius:50%;background:none;cursor:pointer;flex:none}
.gs-av{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;overflow:hidden;color:#fff;font:700 19px 'Noto Sans Georgian',sans-serif;box-shadow:0 0 0 2px #fff,0 0 0 3.5px #dbe3ee}
.gs-av img{width:100%;height:100%;object-fit:cover}
.gs-drop{position:absolute;right:12px;top:calc(100% + 6px);z-index:60;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - 110px);overflow:auto;background:#fff;border:1px solid #c4cbd5;border-radius:12px;box-shadow:0 12px 30px rgba(0,0,0,.22);padding:8px 0;font:15px/1.4 'Noto Sans Georgian',sans-serif;color:var(--ink)}
.gs-drop hr{border:0;border-top:1px solid #e3e8ef;margin:6px 0}
.gs-mi{display:flex;align-items:center;gap:14px;width:100%;min-height:42px;padding:6px 18px;border:0;background:none;color:inherit;font:inherit;text-align:start;text-decoration:none;cursor:pointer}
.gs-flag{width:24px;height:18px;flex:none;border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.15);object-fit:cover}.gs-lb{gap:8px}.gs-lr{display:flex;align-items:center;gap:6px}
.gs-mi:hover,.gs-mi:focus-visible{background:#eef3fa;outline:0}.gs-mi svg{width:22px;height:22px;flex:none;color:#4a5563}.gs-mi .r{margin-left:auto;color:var(--muted);font-variant-numeric:tabular-nums}
.gs-head{display:flex;gap:14px;align-items:center;padding:10px 18px 12px}.gs-head .gs-av{width:52px;height:52px;font-size:22px;flex:none}.gs-head b{display:block;font-size:17px}.gs-head small{color:var(--muted);word-break:break-all}.gs-head a{display:block;margin-top:4px;color:#1565d8;font-weight:600;font-size:14px}
.gs-seg{display:flex;gap:6px;padding:4px 18px 8px 54px;flex-wrap:wrap}.gs-seg button{padding:6px 12px;border:1.5px solid #dbe3ee;border-radius:7px;background:#fff;color:#1565d8;font:600 14px 'Noto Sans Georgian',sans-serif;cursor:pointer}.gs-seg button[aria-pressed=true]{background:#1565d8;color:#fff;border-color:#1565d8}
.gs-ll{display:flex;flex-direction:column;padding:0 10px 6px 50px}.gs-ll input{height:36px;margin:4px 0;padding:0 10px;border:1px solid #c4cbd5;border-radius:7px;font:15px 'Noto Sans Georgian',sans-serif}
.gs-ll .list{max-height:300px;overflow:auto;display:flex;flex-direction:column}.gs-ll .list button{display:flex;align-items:center;gap:10px;min-height:34px;padding:0 10px;border:0;background:none;font:600 14px 'Noto Sans Georgian',sans-serif;color:#2a3342;cursor:pointer;text-align:start}
.gs-ll .list button small{margin-left:auto;font-weight:400;color:#8a93a1}.gs-ll .list button:hover{background:#eef3fa}.gs-ll .list button[aria-current=true]{color:#1565d8}
.gs-note{padding:8px 18px;border-bottom:1px solid #eef1f5}.gs-note.new{background:#f3f8ff}.gs-note small{display:block;color:var(--muted);font-size:12px}.gs-empty{padding:14px 18px;color:var(--muted)}
.gs-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 auto 20px;max-width:1240px;border-bottom:2px solid #c9d0da}
.gs-tabs a{display:flex;align-items:center;gap:8px;padding:10px 18px;border:1px solid transparent;border-bottom:0;margin-bottom:-2px;font:700 16px 'Noto Sans Georgian',sans-serif;color:var(--muted);text-decoration:none;border-radius:7px 7px 0 0}
.gs-tabs a[aria-current=true]{background:#fff;border-color:#c9d0da;border-bottom:2px solid #fff;color:#0b4fae}.gs-tabs a:hover{color:#0b4fae}
.page{min-height:calc(100vh - 16px - 62px);padding:24px;background:var(--panel);box-shadow:0 0 0 1px #8f98a6}
.gs-mailbar{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;padding:8px 16px;background:#fff3e6;border:1px solid #f0c48f;color:#7a4510;font-size:15px}
.gs-mailbar button{border:0;background:none;color:var(--blue);font:600 15px 'Noto Sans Georgian',sans-serif;text-decoration:underline;cursor:pointer;padding:0}
.gs-back{position:fixed;inset:0;z-index:100;background:rgba(15,25,40,.45);display:grid;place-items:center;padding:16px}
.gs-dlg{width:min(480px,100%);max-height:calc(100vh - 32px);overflow:auto;background:linear-gradient(#f7f9fb,#e9eef3);border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);padding:20px 22px;display:flex;flex-direction:column;gap:12px;font:16px/1.5 'Noto Sans Georgian','Segoe UI',Arial,sans-serif;color:var(--ink)}
.gs-dlg h3{margin:0;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:21px;font-weight:800;color:#0b4fae}
.gs-x{width:34px;height:34px;flex:none;border:1px solid #c9d0da;border-radius:7px;background:#fff;font-size:17px;cursor:pointer;color:inherit}
.gs-dlg textarea{min-height:130px;padding:10px 12px;border:1px solid #c4cbd5;border-radius:7px;font:16px 'Noto Sans Georgian',sans-serif;resize:vertical;color:inherit;background:#fff}
.gs-go{min-height:46px;border:0;border-radius:7px;color:#fff;font:700 16px 'Noto Sans Georgian',sans-serif;background:linear-gradient(#3a93f5,#0b63d1);cursor:pointer}.gs-go:disabled{opacity:.6}
.gs-m{margin:0;font-size:14px}.gs-m.e{color:#a5281b}.gs-m.g{color:#1d7a3a}.gs-m:empty{display:none}
.gs-ptab{width:100%;border-collapse:collapse}.gs-ptab td{padding:7px 4px;border-bottom:1px solid #d5dbe3}.gs-ptab td:last-child{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.gs-ptab tr.sum td{font-weight:800;border-bottom:0}
.gs-price{display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:10px;background:#eef3fa;color:#0b4fae;font:700 13px 'Noto Sans Georgian',sans-serif;cursor:pointer;border:0;vertical-align:middle}
.gs-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:130;padding:10px 18px;border-radius:8px;background:#1d2533;color:#fff;font-size:15px;box-shadow:0 6px 18px rgba(0,0,0,.3)}
@media(max-width:900px){.gs-slogan{display:none}.gs-top{padding:8px 12px}}
@media(max-width:600px){.gs-brand b{font-size:24px}.gs-brand svg{width:36px;height:36px}.gs-right{gap:5px;flex-wrap:wrap}.gs-pill{height:38px;min-width:38px;padding:0 8px;font-size:14px}}
body.night{background:#0b111c;color:#e6edf8}
body.night .gs-top{background:#101828;box-shadow:0 0 0 1px #233049,0 2px 12px rgba(0,0,0,.35)}body.night .gs-brand b{color:#8fc1ff}body.night .gs-brand b span{color:#f2a24b}
body.night .gs-slogan{color:#9fb0c6;border-color:#2a3a55}body.night .gs-badge{color:#8094ad}
body.night .gs-pill{background:#17233a;border-color:#2e4061;color:#9cc0f5}body.night .gs-pill[aria-pressed=true]{background:#1f5cc0;color:#fff;border-color:#1f5cc0}
body.night .gs-money.low{background:#2a1c0c;color:#f2a24b;border-color:#5a3d1c}body.night .gs-money.zero{background:#2c1212;color:#ff8a80;border-color:#5c2626}
body.night .gs-phone.on{background:#10291a;color:#7fd69a;border-color:#2c6b40}body.night .gs-av{box-shadow:0 0 0 2px #101828,0 0 0 3.5px #2e4061}
body.night .gs-drop{background:#141c2a;border-color:#33445e;color:#e6edf8}body.night .gs-drop hr{border-color:#26344b}body.night .gs-mi:hover{background:#1d2a40}body.night .gs-mi svg{color:#9fb0c6}
body.night .gs-seg button,body.night .gs-ll input{background:#0f1726;border-color:#33445e;color:#9cc0f5}body.night .gs-seg button[aria-pressed=true]{background:#1f5cc0;color:#fff}
body.night .gs-ll .list button{color:#c9d6ea}body.night .gs-ll .list button:hover{background:#1d2a40}body.night .gs-note{border-color:#26344b}body.night .gs-note.new{background:#17233a}
body.night .gs-tabs{border-color:#33445e}body.night .gs-tabs a[aria-current=true]{background:#141c2a;border-color:#33445e;border-bottom-color:#141c2a;color:#8fc1ff}
body.night .page{background:linear-gradient(#1d2738,#141c2a);color:#e6edf8;box-shadow:0 0 0 1px #33445e}
body.night .gs-mailbar{background:#2a2118;border-color:#5a3d1c;color:#f2c48f}
body.night .gs-dlg{background:linear-gradient(#1d2738,#141c2a);color:#e6edf8}body.night .gs-dlg h3{color:#8fc1ff}body.night .gs-x,body.night .gs-dlg textarea{background:#0f1726;border-color:#33445e;color:#e6edf8}
body.night .gs-ptab td{border-color:#33445e}body.night .gs-price{background:#17233a;color:#9cc0f5}`;

  /* ---------- icons ---------- */
  const I = {
    year: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M12 14h2M16 14h0M8 17h2"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 9h13a2 2 0 0 1 2 2v0M16 13.5h5v3h-5a1.5 1.5 0 0 1 0-3z"/><path d="M6 6l9-3 1 3"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10.5 18.5h3" stroke-linecap="round"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4" stroke-linecap="round"/></svg>',
    data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
    lang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
    admin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    fb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5" stroke-linecap="round"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.6M12 17h.01"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/></svg>',
    cube: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 29 10 16 17 3 10z" fill="#ffb347"/><path d="M3 10 16 17V31L3 24z" fill="#1e6fd9"/><path d="M16 17 29 10V24L16 31z" fill="#f28c1b"/></svg>'
  };

  /* ---------- the account ring: Google's picture, or the first letter on a colour of its own ---------- */
  const COLORS = ['#1565d8', '#d9822b', '#1d7a3a', '#8e44ad', '#c0392b', '#00838f', '#5d4037', '#3949ab'];
  function avatar(m) {
    const name = (m && m.profile && m.profile.name) || (m && (m.email || m.google_email)) || (m && m.profile && m.profile.display) || '?';
    const box = E('span', { class: 'gs-av' });
    let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    box.style.background = COLORS[h % COLORS.length];
    if (m && m.avatar) { const img = E('img', { src: m.avatar, alt: '', referrerpolicy: 'no-referrer' }); img.onerror = () => { img.remove(); box.textContent = [...name][0].toUpperCase(); }; box.append(img); }
    else box.textContent = [...name][0].toUpperCase();
    return box;
  }
  const displayName = m => { const p = (m && m.profile) || {}; const full = [p.name, p.surname].filter(Boolean).join(' '); return full || (m && (m.email || m.google_email)) || ''; };

  /* ---------- the top bar ---------- */
  let top, drop = null, dropFor = null;
  function closeDrop() { if (drop) { drop.remove(); drop = null; if (dropFor) dropFor.setAttribute('aria-expanded', 'false'); dropFor = null; } }
  function openDrop(btn, fill) {
    if (dropFor === btn) { closeDrop(); return; }
    closeDrop(); drop = E('div', { class: 'gs-drop', role: 'menu' }); dropFor = btn; btn.setAttribute('aria-expanded', 'true'); fill(drop); top.append(drop);
  }
  document.addEventListener('click', e => { if (!drop) return; const path = e.composedPath(); if (!path.includes(drop) && !path.includes(dropFor)) closeDrop(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeDrop(); closeDlg(); } });

  function paintBar() {
    if (!top) return;
    const right = top.querySelector('.gs-right'); right.textContent = '';
    top.querySelector('.gs-slogan').textContent = (LANGS[lang] || LANGS.en)[3];
    if (me && me.user) {
      const bell = E('button', { type: 'button', class: 'gs-pill', 'aria-label': t('bell'), title: t('bell'), 'aria-haspopup': 'true', html: I.bell, onclick: () => openDrop(bell, fillBell) });
      if (me.unread > 0) bell.append(E('span', { class: 'gs-count', text: me.unread > 99 ? '99+' : String(me.unread) }));
      const v = micro(me.balance), low = micro(me.low_balance || '1');
      const money = E('a', { href: 'account.html#wallet', class: 'gs-pill gs-money' + (v <= 0 ? ' zero' : v <= low ? ' low' : ''), id: 'gsMoney', title: t('money') + (v <= 0 ? ' — ' + t('zero') : v <= low ? ' — ' + t('low') : ''), html: I.wallet },
        E('span', { text: usd(me.balance) }));
      right.append(bell, money, dayNight(), langBtn(), phoneBtn());
      const ring = E('button', { type: 'button', class: 'gs-ring', 'aria-label': displayName(me), title: displayName(me), 'aria-haspopup': 'true', onclick: () => openDrop(ring, fillAccount) }, avatar(me));
      right.append(ring);
    } else {
      const guest = E('a', { class: 'gs-pill', href: 'index.html?next=' + encodeURIComponent(here()), text: t('guest') + ' · ' + t('signin') });
      right.append(langBtn(), dayNight(), guest);
    }
  }
  function langBtn() { const lb = E('button', { type: 'button', class: 'gs-pill gs-lb', 'aria-label': t('language') + ': ' + (LANGS[lang] || LANGS.en)[0], title: t('language'), 'aria-haspopup': 'true',
      onclick: () => openDrop(lb, d => d.append(langList())) }, flag(lang), E('span', { text: code(lang) })); return lb; }
  const here = () => location.pathname.split('/').pop() + location.search + location.hash;
  function dayNight() { return E('button', { type: 'button', class: 'gs-pill gs-dn', 'aria-label': t('day') + ' / ' + t('night'), title: t('theme'),
    onclick: () => setTheme(document.body.classList.contains('night') ? 'day' : 'night') }, E('span', { class: 'sun', text: '☀' }), E('span', { class: 'moon', text: '☾' })); }
  function phoneBtn() {
    const on = !!(window.SnarkRemote && SnarkRemote.state && SnarkRemote.state().joined);
    return E('button', { type: 'button', class: 'gs-pill gs-phone' + (on ? ' on' : ''), id: 'gsPhone', 'aria-label': on ? t('phoneon') : t('phone'), title: on ? t('phoneon') : t('phone'), html: I.phone, onclick: () => tab('remote') });
  }
  async function fillBell(d) {
    d.append(E('div', { class: 'gs-empty', text: '…' }));
    let items = []; try { items = (await api('notifications')).items || []; } catch (e) {}
    d.textContent = '';
    if (!items.length) { d.append(E('div', { class: 'gs-empty', text: t('nonote') })); return; }
    for (const n of items.slice(0, 30)) {
      const text = n.category === 'wallet' ? (n[lang] || n.en || '') : n.category === 'thread' ? t('ntopic') + ' ' + (n.title || '') : (n[lang] || n.en || n.title || n.text || '');
      d.append(E('div', { class: 'gs-note' + (n.read ? '' : ' new') }, E('div', { text }), E('small', { text: String(n.at || '').slice(0, 16) })));
    }
    if (me.unread) { me.unread = 0; api('notifications_read', { ids: 'all' }).catch(() => {}); const c = dropFor && dropFor.querySelector('.gs-count'); if (c) c.remove(); }
  }
  function langList() {
    const q = E('input', { type: 'search', autocomplete: 'off', placeholder: t('lsearch'), 'aria-label': t('lsearch') }), list = E('div', { class: 'list', role: 'listbox' });
    const build = () => { list.textContent = ''; const s = q.value.trim().toLowerCase(); let n = 0;
      for (const c in LANGS) { const [nm, en] = LANGS[c]; if (s && !(nm.toLowerCase().includes(s) || en.toLowerCase().includes(s) || c.startsWith(s))) continue; n++;
        list.append(E('button', { type: 'button', role: 'option', 'aria-current': String(c === lang), onclick: () => { closeDrop(); setLang(c); } }, flag(c), E('span', { text: nm }), E('small', { text: en }))); }
      if (!n) list.append(E('div', { class: 'gs-empty', text: t('nores') })); };
    q.addEventListener('input', build); q.addEventListener('keydown', e => { if (e.key === 'Enter') { const f = list.querySelector('button'); if (f) f.click(); } });
    build(); setTimeout(() => q.focus(), 0);
    return E('div', { class: 'gs-ll', style: 'padding-left:10px' }, list, q);
  }
  function mi(icon, text, href, right) {
    const a = E(href ? 'a' : 'button', href ? { class: 'gs-mi', href, role: 'menuitem' } : { type: 'button', class: 'gs-mi', role: 'menuitem' });
    a.innerHTML = I[icon] || ''; a.append(E('span', { text })); if (right) a.append(E('span', { class: 'r', text: right })); return a;
  }
  function fillAccount(d) {
    const head = E('a', { class: 'gs-head', href: 'account.html#profile', style: 'text-decoration:none;color:inherit' }, avatar(me),
      E('div', {}, E('b', { text: displayName(me) }), E('small', { text: me.email || me.google_email || '' }), E('span', { style: 'display:block;margin-top:4px;color:#1565d8;font-weight:600;font-size:14px', text: t('profile') + ' →' })));
    d.append(head, E('hr'),
      mi('shield', t('security'), 'account.html#security'),
      mi('wallet', t('wallet'), 'account.html#wallet', usd(me.balance)),
      mi('data', t('data'), 'account.html#data'),
      mi('mic', t('assistant'), 'account.html#assistant'),
      mi('year', t('year'), 'account.html#year'), E('hr'));
    const th = themeChoice();
    d.append(mi('moon', t('theme')), E('div', { class: 'gs-seg' }, ...['day', 'night', 'auto'].map(v => E('button', { type: 'button', 'aria-pressed': String(th === v), text: t(v), onclick: () => setTheme(v) }))));
    const lb = mi('lang', t('language')); const r = E('span', { class: 'r gs-lr' }, flag(lang), E('span', { text: code(lang) + ' ▾' })); lb.append(r);
    lb.setAttribute('aria-expanded', 'false');
    let ll = null; lb.addEventListener('click', () => { if (ll) { ll.remove(); ll = null; lb.setAttribute('aria-expanded', 'false'); return; } ll = langList(); ll.style.paddingLeft = '50px'; lb.after(ll); lb.setAttribute('aria-expanded', 'true'); });
    d.append(lb, E('hr'));
    if (me.admin) d.append(mi('admin', t('admin'), 'admin.html'));
    const fb = mi('fb', t('feedback')); fb.addEventListener('click', () => { closeDrop(); feedback(); });
    const hp = mi('help', t('help')); hp.addEventListener('click', () => { closeDrop(); dialog(t('help'), E('p', { style: 'margin:0', text: t('helpsoon') })); });
    const out = mi('out', t('out')); out.addEventListener('click', async () => { try { await api('logout'); } catch (e) {} try { sessionStorage.removeItem('srm-ch'); } catch (e) {} location.href = 'index.html'; });
    d.append(fb, hp, E('hr'), out);
  }
  function paintMenu() { if (drop && dropFor && dropFor.classList.contains('gs-ring')) { drop.textContent = ''; fillAccount(drop); } }

  /* ---------- the top menu ---------- */
  const TABS = ['tools', 'files', 'search', 'gallery', 'remote'];
  let nav = null;
  function paintTabs() {
    if (!nav) return; nav.textContent = '';
    for (const id of TABS) nav.append(E('a', { href: 'workspace.html#' + id, role: 'tab', 'aria-current': String(id === curTab), text: t(id),
      onclick: e => { if (opts.onTab) { e.preventDefault(); tab(id); } } }));
  }
  function tab(id) {   /* the page shows it itself, or the workspace opens on it */
    closeDrop();
    if (opts.onTab && opts.onTab(id) !== false) { curTab = id; paintTabs(); return; }
    location.href = 'workspace.html#' + id;
  }

  /* ---------- the confirm-e-mail bar ---------- */
  function mailBar() {
    document.querySelectorAll('.gs-mailbar').forEach(b => b.remove());
    if (!me || !me.user || me.email_verified !== false) return;
    const msg = E('span');
    const b = E('div', { class: 'gs-mailbar' }, E('span', { text: t('bar') }), E('b', { text: me.email }),
      E('button', { type: 'button', text: t('resend'), onclick: async e => { e.currentTarget.disabled = true; try { await api('verify_resend', { lang }); msg.textContent = t('sent'); } catch (x) { msg.textContent = x.status === 429 ? t('many') : t('err'); } } }), msg);
    top.after(b);
  }

  /* ---------- dialogs and messages ---------- */
  function closeDlg() { document.querySelectorAll('.gs-back').forEach(b => b.remove()); }
  function dialog(title, ...body) {
    closeDlg();
    const box = E('div', { class: 'gs-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      E('h3', {}, E('span', { text: title }), E('button', { type: 'button', class: 'gs-x', 'aria-label': t('close'), text: '✕', onclick: closeDlg })), ...body);
    const back = E('div', { class: 'gs-back', onclick: e => { if (e.target === back) closeDlg(); } }, box);
    document.body.append(back); return box;
  }
  function toast(text) { document.querySelectorAll('.gs-toast').forEach(e => e.remove()); const e = E('div', { class: 'gs-toast', role: 'status', text }); document.body.append(e); setTimeout(() => e.remove(), 4000); }
  function feedback() {
    let kind = 'bug';
    const seg = E('div', { class: 'gs-seg', style: 'padding:0' }, ...['bug', 'idea', 'other'].map(k => E('button', { type: 'button', 'aria-pressed': String(k === kind), 'data-k': k, text: t('fb' + k),
      onclick: e => { kind = k; seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); } })));
    const ta = E('textarea', { placeholder: t('fbph'), maxlength: '4000' }), msg = E('p', { class: 'gs-m' }), go = E('button', { type: 'button', class: 'gs-go', text: t('send') });
    go.addEventListener('click', async () => {
      const text = ta.value.trim(); if (text.length < 3) { msg.className = 'gs-m e'; msg.textContent = t('fbshort'); return; }
      go.disabled = true; try { await api('feedback', { text, kind, page: here() }); closeDlg(); toast(t('fbok')); }
      catch (e) { msg.className = 'gs-m e'; msg.textContent = e.status === 429 ? t('many') : t('err'); go.disabled = false; } });
    dialog(t('fbtitle'), seg, ta, go, msg); ta.focus();
  }

  /* ---------- money: the bar, prices from the server, paying ---------- */
  function setBalance(b) {
    if (!me) return; const old = me.balance; me.balance = b; paintBar();
    const m = document.getElementById('gsMoney'); if (!m || micro(old) === micro(b)) return;
    m.classList.add('flash'); m.append(E('span', { class: 'gs-d', text: usd(String((micro(b) - micro(old)) / 1e6), true) }));
  }
  async function loadPrices() { if (!prices) { try { prices = (await api('prices')).prices || []; } catch (e) { prices = []; } } return prices; }
  async function showPrice(op) {
    const p = (await loadPrices()).find(x => x.id === op);
    if (!p) { dialog(t('pricewhy'), E('p', { style: 'margin:0', text: t('pnone') })); return; }
    const tb = E('table', { class: 'gs-ptab' });
    for (const x of p.parts) tb.append(E('tr', {}, E('td', { text: x[lang] || x.en }), E('td', { text: usd(x.usd) })));
    tb.append(E('tr', { class: 'sum' }, E('td', { text: t('total') }), E('td', { text: usd(p.usd) })));
    dialog(t('pricewhy') + ' — ' + tr(p.name), tb);
  }
  function priceTag(op) {   /* "· $0.05" next to a paid button; a click shows what the price is made of */
    const b = E('button', { type: 'button', class: 'gs-price', title: t('pricewhy'), text: t('price') + ' …', onclick: e => { e.preventDefault(); e.stopPropagation(); showPrice(op); } });
    loadPrices().then(l => { const p = l.find(x => x.id === op); b.textContent = p ? usd(p.usd) + ' ⓘ' : '—'; });
    return b;
  }
  async function pay(op) {   /* call it AFTER the work was done: the money is taken only for a finished action */
    const nonce = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/-/g, '').slice(0, 32);
    try { const r = await api('pay', { op, nonce }); if (r.balance != null) setBalance(r.balance); return r; }
    catch (e) { if (e.body && e.body.balance != null) setBalance(e.body.balance); return Object.assign({ ok: false }, e.body || {}); }
  }

  /* ---------- assistant settings (kept with the account; snark-voice reads them from this browser) ---------- */
  async function syncAssistant() {
    try { const p = (await api('prefs_get')).prefs || {}; const a = p.assistant || {};
      lsSet('gas-voice', a.voice || null); lsSet('gas-typed', a.typed && a.typed !== 'page' ? a.typed : null); GGSite.prefs = p; } catch (e) {}
  }

  /* ---------- paint everything again (language changed) ---------- */
  function paintAll() {
    document.documentElement.lang = lang; document.documentElement.dir = (LANGS[lang] || [])[2] ? 'rtl' : 'ltr';
    paintBar(); paintTabs(); mailBar(); paintMenu();
    if (window.SnarkVoice) SnarkVoice.repaint(); if (window.SnarkRemote) SnarkRemote.repaint && SnarkRemote.repaint();
    if (opts.onLang) opts.onLang(lang);
  }

  /* ---------- start ---------- */
  function build() {
    if (!document.getElementById('gs-css')) document.head.append(E('style', { id: 'gs-css' }, CSS));
    if (!document.querySelector('link[href*="Noto+Sans+Georgian"]')) document.head.append(E('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+Georgian:wght@400;600;700;800&display=swap' }));
    applyTheme();
    top = E('header', { class: 'gs-top' },
      E('a', { class: 'gs-brand', href: 'index.html', html: I.cube + '<b>Goog<span>uly</span> 3D</b>' }), E('span', { class: 'gs-slogan' }),
      E('span', { class: 'gs-badge', text: 'Web CAD Lab 1.0' }), E('div', { class: 'gs-right' }));
    document.body.prepend(top);
    if (opts.tabs) { nav = E('nav', { class: 'gs-tabs', role: 'tablist' }); const main = document.getElementById('content'); if (main) main.prepend(nav); }
    curTab = opts.tab || null;
  }
  async function start(o) {
    opts = o || {};
    if (document.readyState === 'loading') await new Promise(r => addEventListener('DOMContentLoaded', r, { once: true }));
    if (!document.body.classList.contains('wait') && opts.need === 'user') document.body.classList.add('wait');
    build(); paintAll(); countryGuess();
    try { me = await api('me'); } catch (e) { me = null; }
    GGSite.me = me;
    if (opts.need === 'user' && !(me && me.user)) { location.replace('index.html?next=' + encodeURIComponent(here())); return new Promise(() => {}); }
    paintAll();
    document.body.classList.remove('wait');
    if (me && me.user) syncAssistant();
    if (window.SnarkRemote && SnarkRemote.onChange) SnarkRemote.onChange(() => paintBar());
    return me && me.user ? me : null;
  }

  window.GGSite = { start, api, E, toast, dialog, closeDialog: closeDlg, feedback, setBalance, prices: loadPrices, priceTag, showPrice, pay, tab, usd, micro, avatar, displayName,
    lang: () => lang, t: dict => (dict[lang] || dict.en), tr, repaintBar: paintBar, setTheme, themeChoice, me: null, prefs: null,
    refreshMe: async () => { try { me = GGSite.me = await api('me'); paintAll(); } catch (e) {} return me; } };
})();
