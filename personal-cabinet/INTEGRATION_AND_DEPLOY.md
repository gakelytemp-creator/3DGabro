# SNARK personal cabinet — first integrated build

**Branch:** `cabinet-full-v1`; request Claude review **before deploying**.

## What is integrated

- `index.html` and `workspace.html`: top-right cabinet entry; no login required to open either editor.
- `Snark_relis_75.html`, `Snark-2D/Snark2D_38.html`: same drop-in cabinet, top-right. A separate **☁ შენახვა** button saves **the actual current scene** after login. The editor's existing local Save / Save As remains unchanged and works for guests.
- `personal-cabinet/cabinet.js`: one standalone, framework-free JavaScript module, using Shadow DOM so the panel's styles do not disturb the 2D/3D scene.
- Profile (all fields optional), individual contact visibility and sharing, professional spaces, threads, replies, notifications, drawings listing / opening / deleting. No social credentials/ratings requirements.
- Password registration/sign-in added to PHP. Google sign-in code from API v1 remains. Passwords stored ONLY through `password_hash()`; never raw plaintext.
- `drawing_save` / `drawing_list` / `drawing_get` / `drawing_delete` PHP actions. CAD scene is written to a PRIVATE filesystem directory; the database stores only metadata and a random opaque key. Files can only be downloaded by their authenticated owner.
- Existing JSON-first `records`, `account_drawings`, and `account_balances` tables unchanged. One extra `login_accounts` table holds email/password hashes. This is **not** a billing/history table.

## One-line block attachment to any editor

```html
<div id="cabinet-slot"></div>
<script src="./personal-cabinet/cabinet.js"></script>
<script>SNARKCabinet.mount('#cabinet-slot');</script>
```

For editors, register two functions to produce/restore the native scene:

```js
SNARKCabinet.registerEditor({
  format: 'my-editor-format',
  serialize: () => JSON.stringify(myEditor.exportState()),
  deserialize: text => myEditor.importState(JSON.parse(text))
});
```

Local Save is NOT hijacked. Cloud Save is separately requested by the user; guests can keep working until they choose cloud storage.

## Install on the hosting

1. Serve the landing page, editors, `cabinet.js` and `personal-cabinet/api/*.php` under **one HTTPS origin**. GitHub Pages is static and cannot execute PHP; hosting the backend at another site will need coordinated cross-origin cookies/CORS and is **not** configured in this pilot. **Do not treat the GitHub Pages preview as a working login**.
2. Check `SELECT VERSION()` on the hosting: MariaDB ≥10.2 / MySQL ≥8.0.16 is required for the CHECK constraints as documented.
3. On a fresh **test** database, apply `schema_pilot.sql`, then `schema_login.sql`. Never run destructive SQL against existing production databases.
4. On the PHP server copy `api/config.example.php` to **`api/config.php`**, fill database credentials, `google_client_id` if using Google, and `drawing_dir`. This must be an **absolute writable directory outside the web-accessible root**, created with restrictive permissions. `config.php` is ignored by Git.
5. Keep `secure_cookie=true`, PHP sessions enabled, `dev_login=false` on live hosting; HTTPS mandatory. Ensure PHP modules include PDO MySQL, cURL, mbstring.
6. To activate Google sign-in, include Google's official GIS client script in the host page and set `data-google-client-id` on `cabinet.js`; the Google OAuth web origin must be registered. Without it, email/password remains the login route. This flow has **not been tested against Google's servers**.
7. Configure cron for `php /ABSOLUTE/PATH/personal-cabinet/api/cleanup.php` approximately hourly.
8. Run `tests/test_api.py` and `tests/test_cabinet_full.py` with **test DB, test PHP config and disposable drawing directory**. They can create, alter and delete records.
9. Verify manually: guest 2D/3D → cloud save → register → save → cabinet → drawing open → same scene; repeat on 3D. Check Google and PHP sessions on the *actual host*.

## Current pilot limitations / not yet live

- Email ownership verification, password reset, and secure linking of password and Google identities are NOT implemented. Different login methods currently create different account IDs. Do not advertise one unified account across them until explicit linking is implemented. Limit initial deployment to a controlled pilot.
- Session login-attempt rate limiting currently uses a PHP session; distributed IP/account rate limiting is not yet implemented. Treat public deployment as requiring additional hardening and review.
- Private drawing storage has an initial `max_drawing_bytes` size of 2 MiB; larger 3D scans require an external-storage adapter. A mere URL field is **not yet a completed third-party storage integration**.
- This is internal USD-denominated credit accounting; no real payments or payment gateway. Existing per-op price action has no attached cabinet checkout UI yet.
- Frontend and new endpoints require Claude end-to-end testing; **only syntax of `cabinet.js` has been checked by GPT so far**.
- No hosting credentials/API deployment connector were provided, so nothing has been uploaded to a live PHP server.

## Current backend actions

Existing API v1 actions + `register`, `login_password`, `drawing_list`, `drawing_save`, `drawing_get`, `drawing_delete`. All operations that change private records use an authenticated PHP session and X-CSRF after login.

See [api/README.md](api/README.md), [schema_pilot.sql](schema_pilot.sql), [schema_login.sql](schema_login.sql).
