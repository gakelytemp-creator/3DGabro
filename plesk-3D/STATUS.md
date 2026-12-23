# Sign-in and workspace — status (one list, kept current)

## Live since 2026-12-23: googuly.online/3D/ (sign-in confirmed there)

## Done and tested on the hosting (googuly.online/3D/cabinet-test/, then live)
- Register with name, sign in, sign out, wrong password message.
- Remember me (30 days).
- Forgot password: the letter arrives (Inbox), the link sets a new password, then the workspace opens.
- Workspace: cards, skins with default radio, menu (Tools · My files · 3D search · Gallery).

## Done, tested locally, waiting for a check on the hosting
- E-mail confirmation letter after registration; the reminder bar; resend.
- Account window (click your name): change password (other devices signed out, notice by e-mail), change e-mail (link to the new address, old address told).
- My files: open a drawing in its editor; delete.
- Voice assistant in the workspace (Gemini; key only in the browser); speaker buttons.

## In progress
- Google sign-in: code done and tested locally (Google mocked); a Google address that Google confirmed opens the e-mail account with the same address. Needs: a Client ID from Google Cloud → `google_client_id` in both config.php files.

## Next, in this order
1. Google sign-in on the live site (Client ID).
2. Check the "tested locally" items on the live address.
3. Cron for personal-cabinet/api/cleanup.php (once a day).

## Later (not part of sign-in)
- 3D search and Gallery content; card pictures; admin catalog (gg_tools, GPT).
