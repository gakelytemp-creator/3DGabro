# googuly.online/3D/ — the landing page (copy of the live Plesk file)

`index.html` is the page at https://googuly.online/3D/. Its sign-in panel is the ONE sign-in panel of the site:

- on the landing page it signs in for real (e-mail + password; Google still says "next stage"), through `personal-cabinet/api/api.php` next to it;
- with `?embed=login` the page shows only that panel and loads no 3D model; the editors' cabinet (`cabinet.js`) opens it in a window when a guest presses ☁ save, and closes it when the panel reports success (`postMessage`, same site);
- "Remember me" keeps the user signed in for 30 days (token cookie, only its hash in the database).

The gallery is read from `/3D/gallery/`, so the same file also works from a test folder (e.g. `/3D/cabinet-test/index.html`).

## `template.html` — the empty page of this system

Start every new page of the site from a copy of `template.html`, so nothing is built from zero and every page looks the same:

- the same header as the landing page (logo, slogan, languages, day/night), same colours and font;
- one empty area, `<main id="content">` — the page itself goes there;
- sign-in is not on the page: a guest is sent to the one sign-in panel (`index.html?next=<this page>`) and comes back after signing in; a signed-in user goes straight to the page and sees only his name and "Sign out" in the header.

The landing page honours `?next=` only for a page file in the same folder (`name.html`), never another site.

## `workspace.html` + `tools.json` — the workspace (agreed with GPT and Gakely)

- Built from `template.html`. After sign-in the landing goes here.
- One card per **editor** (3D, 2D). "Open →" opens the editor's default **skin**; "⚙ Skins" lists its skins with a radio button for the default and "new window ↗" to try any skin. Future skins are shown greyed ("soon").
- The default skin is stored per user in `records` (`kind='preferences'`, actions `prefs_get` / `prefs_save`).
- The catalog is `tools.json` for now. Stage 2: the same JSON shape comes from the `gg_tools` table managed in Admin v2; only the `CATALOG` address in `workspace.html` changes. Stage 3: "Tell me" (speechSynthesis in the site language).
- Safety: a skin's `entry` must be an `.html` file inside this folder (no other site, no `..`); images only `name.webp|png|jpg` from `/3D/gallery/tools/`; catalog text is inserted as text, never as HTML.

## Account security (e-mail accounts)

- Registration sends a confirmation link (2 days). Until it is confirmed, a thin bar under the header reminds and can resend it.
- Forgot password: e-mail → one-hour, one-use link → new password in the same sign-in panel; the same answer for unknown e-mails; 3 letters an hour per e-mail. Opening the link also confirms the e-mail.
- Signed in, click your name (`account.js`, shared by every page made from `template.html`): change password (needs the current one), change e-mail (link to the new address; the old address is told, and told again when it changes).
- A password change signs out every other device (sessions carry a password version; remember-me tokens are deleted) and a notice is mailed.
- Links in letters use only the hosts in `site_hosts` (config), never the request's Host header. All tokens are stored only as sha256.

## `snark-voice.js` — ONE voice assistant for every page and editor

Recording (hold the microphone or Space), Gemini (through the site: key only in config.php; or the person's own key), the spoken answer, the conversation, the BASE prompt and the bar (day/night, as wide as the page content) are written once here. A page or editor gives only its own part: `prompt()` (what it is, its commands, its extra JSON fields), `context()` (the screen now) and `act(answer)` (does what its fields say). Pages with their own bar (the 3D editor's terminal) skip `where` and call `SnarkVoice.ask(text)`, `hold()` / `release()`. Now used by the workspace; next: Snark_relis_77, then the 2D editor.
