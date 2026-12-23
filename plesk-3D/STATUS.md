# Sign-in and workspace — status (one list, kept current)

## ⏳ Waiting to be uploaded (collected; one zip when Gakely says)
Last upload: phone-remote.zip (2026-12-23). Changed since then:
- `snark-voice.js` — the phone remote now lives inside it (every page with the assistant gets 📱); the link survives a page change (same tab: the next page takes the phone over).
- `snark-remote.js` — now an empty stub (kept so Snark_relis_78 keeps loading).
- `remote.html` — loads only snark-voice.js; shows "the computer is opening another page…".
- `workspace.html` — no separate remote script.
- `personal-cabinet/api/api.php` — a new offer from the computer clears the old answer.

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
