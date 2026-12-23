# Sign-in and workspace — status (one list, kept current)

## ⏳ Waiting to be uploaded (collected; one zip when Gakely says)
Last upload: fix-speaker-picture.zip (2026-12-23: picture opens the editor; only the last speaker speaks). Changed since then:
- Flags (`flags/*.svg`, flag-icons MIT): the language button shows the flag and a short mark (GE, EN, UA…); the list shows flag + name. `site.js`, `index.html`.
- Russian added (last in the list); slogans of all languages now say "Engineer in the cloud". Site texts are still only ka/en — the dictionaries come next.

Earlier (now uploaded with frame-3D.zip):
- `snark-voice.js` — the phone remote now lives inside it (every page with the assistant gets 📱); the link survives a page change (same tab: the next page takes the phone over).
- `snark-remote.js` — now an empty stub (kept so Snark_relis_78 keeps loading).
- `remote.html` — loads only snark-voice.js; shows "the computer is opening another page…".
- `workspace.html` — no separate remote script.
- `personal-cabinet/api/api.php` — a new offer from the computer clears the old answer.
- **The site frame (FRAME.md), 2026-12-23:** `site.js` (new: top bar, top menu with Remote, account menu, money in the bar, feedback, price breakdown),
  `account.html` (new: profile · security · wallet · my data · assistant), `admin.html` (new), `template.html`, `workspace.html`, `privacy.html` (on the frame; privacy text updated),
  `snark-voice.js` (remote panel inside the page, assistant voice/typed settings), `account.js` removed (moved into site.js/account.html),
  `gallery/tools/*.png` + `tools.json` (skin pictures and names), `personal-cabinet/api/api.php` + `cleanup.php` + `config.example.php`,
  **`personal-cabinet/schema_frame.sql` — run once in phpMyAdmin BEFORE the files** (money history, activity, daily counters). Live `config.php` gets one line: `'admins' => ['…']`.
  Tested locally: guest/user bars, menus, day/night/auto, languages, wallet history and price breakdown, payment flash, 60 parallel payments (balance = sum of the history),
  feedback → admin, admin stats/users/adjust/settings, my-data download, account delete, Google link by account number (survives an e-mail change), phone joins from the Remote panel and stays linked on the account page.

## Live since 2026-12-23: googuly.online/3D/ (sign-in confirmed there)

## Done and tested on the hosting (googuly.online/3D/cabinet-test/, then live)
- Register with name, sign in, sign out, wrong password message.
- Remember me (30 days).
- Forgot password: the letter arrives (Inbox), the link sets a new password, then the workspace opens.
- Workspace: cards, skins with default radio, menu (Tools · My files · 3D search · Gallery).

## Checked on the live site 2026-12-23: account window, cloud save from the 2D editor, assistant through the site key (3D editor runs commands)

## Done, tested locally, waiting for a check on the hosting
- E-mail confirmation letter after registration; the reminder bar; resend.
- Account window (click your name): change password (other devices signed out, notice by e-mail), change e-mail (link to the new address, old address told).
- My files: open a drawing in its editor; delete.
- Voice assistant in the workspace (Gemini; key only in the browser); speaker buttons.

## Google sign-in — live for everyone (2026-12-23)
- Google Cloud project "Googuly 3D", Web client; published (In production); privacy page googuly.online/3D/privacy.html.
- Tested on the live site with two different Google accounts.

## Assistant for everyone (2026-12-23, waiting for the site key)
- Without an own key, the workspace assistant and the 3D editor (Snark_relis_76) ask Gemini through the site: api.php `ai`, key `gemini_key` only in config.php on the server, signed-in users only, `ai_daily_limit` requests per person per day (default 300), only the configured models, only the Google-search tool. An own key (🔑 / KEY …;) still works and goes direct.

## Next, in this order
1. Cron for personal-cabinet/api/cleanup.php (once a day).

## Later (not part of sign-in)
- My files: a viewer / pictures of the drawings.
- 3D search and Gallery content; card pictures; admin catalog (gg_tools, GPT).
