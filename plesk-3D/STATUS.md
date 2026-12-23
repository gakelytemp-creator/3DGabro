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
- Google sign-in: works on the live site for the test user (Google Cloud project "Googuly 3D", Web client). To open it to everyone: privacy page (plesk-3D/privacy.html) → Branding (home page, privacy link, authorised domain) → Audience → Publish app. Then delete the unused client secret.

## Next, in this order
1. Publish the Google sign-in for everyone.
2. Check the "tested locally" items on the live address.
3. Cron for personal-cabinet/api/cleanup.php (once a day).

## Later (not part of sign-in)
- 3D search and Gallery content; card pictures; admin catalog (gg_tools, GPT).
