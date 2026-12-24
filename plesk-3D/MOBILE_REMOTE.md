# The phone as the remote of the SNARK editors — concept (agreed with Gakely, 2026-12-23)

Not code yet. The mobile side will be refined step by step; first comes the link between the phone and the system.

## Who uses it, and the scene
- A workshop person (CNC / laser operator, engineer, student, maker). Cares about: correct dimensions, little time, no hard CAD to learn, files that open on his machine, low cost, his drawings stay his.
- Scene: a computer with a projector; the person sits in the middle of the room with only the phone; drawing is driven by **voice + pointing + a few buttons**.

## The link
- The computer shows a **QR code** (a short-lived, one-use token) → the phone opens our page and joins the same account and the same open editor.
- **Phase 1 — browser on the phone, nothing to install.** Commands and voice go through our server (½ s is fine). Pointing needs ~30 messages per second → the phone and the computer talk **directly (WebRTC)**; our server only introduces them. On the same Wi-Fi the data then goes through the router only (local network, milliseconds). Fully without internet only with a small program on the computer (later).
- **Phase 2 — APK.** Adds what a browser cannot: the volume keys as mouse buttons, and optionally **Bluetooth mouse mode** (the phone presents itself to the computer as a Bluetooth mouse/keyboard — Android 9+ HID device; most phones, not all; not iPhone). Bluetooth mode works with any program and without server or internet; voice and editor commands still use the link above.
- While the phone is connected, the computer **hides the assistant bar**: the microphone and the speaker move to the phone; the same `snark-voice.js` runs, its commands are executed in the editor on the computer. The screen belongs to the drawing (projector mode).

## Pointing — the phone as a laser pointer
- **Calibration on the screen:** a target lights up in the middle → point the phone, tap; then in two corners → the system knows how many degrees equal the screen from where the person sits.
- The cursor follows the phone's rotation (gyroscope; up-down corrected by gravity). Left-right drifts slowly (≈1° in minutes) → **double tap = re-centre** on one target.
- **Quantization:** rotation of objects/views in fixed steps (1° / 15° / 45° / 90°).
- Accelerometer: not for position (double integration drifts); used for **gestures** — a sharp push = one grid step; a tilt held = steps while held.
- The empty part of the screen is a **touch pad** (pan, two-finger zoom).

## Buttons
- **Browser phase:** big on-screen buttons where the thumb is (in place of the volume keys): top = left click, bottom = right click, hold top = drag (rotate the phone, the object follows); big microphone button below (hold and speak); a short **vibration** on every press.
- **APK phase:** the volume keys become the mouse buttons while the remote app is in front (the volume does not change; outside the app the keys work as usual).
- **Hardware (later, our workshop):** a transparent plastic overlay with real keys (click/travel) and **conductive rubber** under each key; the key cap must be conductive (metal top, conductive plastic or thread) so the finger is coupled — otherwise the screen feels nothing. A **handwheel like a CNC MPG**: a rotating disc with one conductive foot near its rim, mechanical detents; one click = one step (0.1 / 1 / 10 mm or 1° / 15°), step chosen by a key or by voice. The app draws its touch areas to fit the overlay; one calibration by pressing two corner keys.

## The assistant
- One assistant everywhere (workspace, every editor) — `snark-voice.js`; each place describes itself.
- Answers may **show** a picture or a short video in a window on the screen/projector while explaining — only from **our library** (lessons, schemes, tool pictures), filled from the admin like the tool catalog; never random web media.

## The phone as a scanner (later)
- A cheap line-laser module on the phone (a small holder) → laser triangulation; a printed calibration sheet under the part.
- Expected accuracy ~ a millimetre at 20–30 cm (to be measured) — enough to **recognise the template** (planes, holes, cylinders), not for tolerances. That is our rule: ~95 % of scanning is the right abstract template; exact sizes come from the person.
- Flow: scan from several angles → SnarkScan/SnarkAuto finds the template → the assistant asks for the sizes ("this hole came out 12 — measure it, is it right?") → the person measures with a caliper and says the number → drawing → DXF/STEP → manufacturing.

## Order
1. ✅ (2026-12-23, tested locally) Phone page by QR: microphone, touch pad, on-screen buttons (vibration) — `remote.html`, `snark-remote.js`, API `remote_*`. WebRTC direct link with server relay fallback (both tested); in the workspace and Snark_relis_78.
2. Pointing by gyroscope with on-screen calibration + quantized rotation; direct link (WebRTC).
3. Projector mode (assistant on the phone, screen = drawing).
4. Assistant answers with pictures/videos from our library.
5. APK: volume keys, Bluetooth mouse mode.
6. Hardware overlay and handwheel.
7. Line-laser scanning — a research prototype, accuracy measured on one known part.


## 2026-12-24 — ტელეფონი მაუსივით
- ზემოთ Click | ბორბალი | Right (ბორბალი — სქროლი თითით), ქვემოთ ტაჩპადი, ძირში ✋ თითი / 🎯 ჰაერი / ✛; მიკროფონი — პატარა, ზედა ზოლში.
- 🎯 ჰაერის მაუსი: ჟიროსკოპი (`devicemotion.rotationRate`), კურსორი მოძრაობს მხოლოდ სანამ თითი ტაჩპადზე დევს.
- ✛ კურსორის ფორმა კომპიუტერზე (`{t:'cur', shape:'cross'|'big'|'arrow'}`): თხელი ჯვარი, მთელი ეკრანის ჯვარი, ისარი.

## 2026-12-24 (2) — გაკელის შენიშვნების შემდეგ
- განლაგება: ზემოთ Click | ბორბალი | Right; მის ქვემოთ **ერთი ღილაკი** რეჟიმისთვის (✋ თითი ⇄ 🎯 ჰაერი) და ✛ (კურსორის ფორმა); მის ქვემოთ **სიჩქარის სლაიდერი** (×0.2–×3) — თითისთვის და ჰაერისთვის ცალ-ცალკე, ტელეფონში ინახება; მერე ტაჩპადი; ძირში დიდი მიკროფონი (როგორც ადრე).
- ჰაერის ღერძები: ცხვირის ზემოთ-ქვემოთ დახრა → კურსორი ზემოთ-ქვემოთ; მარცხნივ-მარჯვნივ მოტრიალება → გვერდზე; მაჯის ტრიალი (ეკრანისკენ მიმართული ღერძის გარშემო) — არაფერი. (ტელეფონი `rotationRate.alpha`-ში აგზავნის დახრას — გაკელის ტელეფონზე ასე გამოჩნდა.)
- ცანცარის ფილტრი: სიჩქარე რბილდება (≈0.1 წმ), პატარა ბრუნვა (<2.5°/წმ) იგნორდება, მცირე მოძრაობა ნელია, დიდი — სრული; მიწოდებისას პიქსელის ნაწილი აღარ იკარგება.

## 2026-12-24 (3)
- შეტყობინებები ტელეფონზე ზედა ზოლის თავზე ცურავს 4.5 წამით — ღილაკები ადგილს აღარ იცვლის.
- 🎯 ჰაერი: კურსორი **ყოველთვის** მიჰყვება ტელეფონს; თითი ტაჩპადზე — ჩერდება (ხელის დასაბრუნებლად). დასაკლიკად მხოლოდ ღილაკია საჭირო.
- ფილტრი მხოლოდ ნელ მოძრაობასა და დგომაზე მოქმედებს; სწრაფი მობრუნება პირდაპირ გადის (აღარ აგვიანებს). მოძრაობა წამში 60-ჯერ იგზავნება.
- კავშირი: ზედა ზოლში „პირდაპირ“ — ერთ Wi-Fi-ზე ტელეფონი და კომპიუტერი პირდაპირ ლაპარაკობს (როუტერით, სერვერის გარეშე); „სერვერით“ — ნელია (ყოველი მოძრაობა სერვერზე გადის).

## 2026-12-24 (4)
- ნებისმიერი შესული ანგარიში უერთდება QR-ით; კომპიუტერი აჩვენებს ვინ (`remote_get` → `phone`); შეცდომები: used / expired / bad.

## 2026-12-24 (5)
- ღილაკები ტაჩპადის ქვემოთ (ლეპტოპივით). ჟესტები: შეხება — კლიკი, ორჯერ — ორმაგი, ორი თითით შეხება — მარჯვენა, შეხება+დაჭერა — გათრევა, ორი თითის გაშლა — მასშტაბი, სამი თითი — შუაში.
