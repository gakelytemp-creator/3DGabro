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
