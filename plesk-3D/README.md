# googuly.online/3D/ — the landing page (copy of the live Plesk file)

`index.html` is the page at https://googuly.online/3D/. Its sign-in panel is the ONE sign-in panel of the site:

- on the landing page it signs in for real (e-mail + password; Google still says "next stage"), through `personal-cabinet/api/api.php` next to it;
- with `?embed=login` the page shows only that panel and loads no 3D model; the editors' cabinet (`cabinet.js`) opens it in a window when a guest presses ☁ save, and closes it when the panel reports success (`postMessage`, same site);
- "Remember me" keeps the user signed in for 30 days (token cookie, only its hash in the database).

The gallery is read from `/3D/gallery/`, so the same file also works from a test folder (e.g. `/3D/cabinet-test/index.html`).
