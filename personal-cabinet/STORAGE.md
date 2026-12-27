# ფაილების შენახვა — შეთანხმება (2026-12-26)

## სად
- **შიგთავსი — Cloudflare R2**, ბაკეტი `cad-desks` (S3-თან თავსებადი; უფასოდ 10 GB/თვე, 1M ჩაწერა, 10M წაკითხვა; გასვლის ტრაფიკი უფასოა; ზემოთ — $0.015/GB-თვე). ობიექტის სახელი: `u/<ანგარიშის ჰეში 16>/<შემთხვევითი 40>.snark`.
- **ბაზა (ჰოსტინგზე)** — მხოლოდ აღწერა: ვისია, სახელი, ზომა, ფორმატი, მეტა (`account_drawings`, `storage_kind='r2'`). სია ბაზიდან მოდის — R2-ს სიას არასდროს ვეკითხებით.
- გასაღებები (`r2_account`, `r2_bucket`, `r2_key`, `r2_secret`) — **მხოლოდ `config.php`-ში**. R2 API token: Object Read & Write, მხოლოდ `cad-desks`. სანამ ოთხივე არ წერია, ნახაზები ძველებურად `drawing_dir`-ში ინახება.
- კოდი: `api/r2.php` (AWS Signature V4, curl, SDK-ის გარეშე; ხელმოწერა AWS-ის ოფიციალურ მაგალითს ემთხვევა), `drawing_save/get/delete` R2-ზე, `r2_check` (ადმინი: ჩაწერა → წაკითხვა → წაშლა; admin.html → Settings → „R2 — შემოწმება“), `api/r2_migrate.php` (ძველი ფაილების გადატანა: `php r2_migrate.php` — ჩვენება, `php r2_migrate.php go` — გადატანა).

## შემდეგი ნაბიჯები (რიგით)
1. **R2 მიერთება — გაკეთდა (2026-12-27).** googuly.online-ზე `config.php`-ში R2 გასაღებები ჩაწერილია; ადმინის შემოწმება ✓; პირველი ნახაზი R2-შია (`u/<ჰეში>/…snark`). ძველი ფაილები არ გადაგვიტანია — წაიშალა (ახალი შეიქმნება); `snark-private-drawings` ცარიელია და სათადარიგოდ რჩება. შენიშვნა: Secret Access Key Cloudflare-ში ორ ხაზად ჩანს — ორივე ხაზი ერთად უნდა დაკოპირდეს.
2. **Snark კონტეინერი** — `.snark` = ZIP: `manifest.json` (პასპორტი: რა დევს — 2D/3D/CNC/შაბლონი, ერთზე მეტიც; გაბარიტი მმ; ობიექტები/ლაერები; მასალა/სისქე; ვინ/როდის/რომელი ვერსიით; ნაწილების სია), `2d/…`, `3d/…`, `cam/…`, `thumb.png`. ბრაუზერში fflate; ძველი JSON ფაილები იხსნება (პირველი ბაიტები: `PK` / `{`). პასპორტის ასლი — ბაზაში (სერვერი ZIP-იდან იღებს, `ZipArchive`).
3. **მინიატურა** — ფაილის შიგნით + ასლი R2-ში ცალკე პატარა ობიექტად (სიისთვის); არ აქვს — სტანდარტული სურათი ტიპის მიხედვით.
4. **ფაილების ფანჯარა — SVAR File Manager** (MIT; Svelte → ერთი `files.js`): ერთი ფანჯარა — მარცხნივ ხე, მარჯვნივ ფაილები; Copy/Paste/Move/Delete, გადათრევა, მარჯვენა ღილაკი, კლავიშები; სვეტები: სახელი · შიგთავსი · ზომა მმ · მასალა · თარიღი; ფილებში მინიატურა. **`.snark` იშლება ფოლდერივით** (ნაწილები პასპორტიდან) — ნაწილზე დაწკაპუნება ხსნის მას თავის რედაქტორში; მერე — ნაწილის ამოღება. ხატულა — საქაღალდეს; ფაილს — მინიატურა და წარწერა. ერთი ფანჯარა: სამუშაო ოთახი, 2D, 3D. სტილი მოერგება (LightWave მხოლოდ ერთი კანია; Rhino, FreeCAD, Illustrator, Corel — მერე).
5. **ფოლდერები** — მხოლოდ ბაზაში (გადატანა/სახელი მყისიერია, R2-ს არ ეხება); ცარიელი ფოლდერების სია — ანგარიშის ერთ ჩანაწერში.
6. **ნაგავი — 3 დღე** — წაშლა = წაშლის თარიღი; `cleanup.php` (საათობრივი cron) 3 დღეზე ძველს შლის R2-იდანაც (DeleteObject უფასოა) და ბაზიდანაც. Restore / Delete forever.
7. **ლიმიტი ანგარიშზე** (რომ ერთმა მთელი 10 GB არ დაიკავოს); Save — იმავე ფაილზე, Save As — ახალი.

## The file window (SVAR File Manager) — first version, test page

- `plesk-3D/files-test.html` — the window on its own page; `plesk-3D/files/files.js` + `files.css` are built from `plesk-3D/files/src` (Svelte 5, `npm i @svar-ui/svelte-filemanager svelte vite @sveltejs/vite-plugin-svelte`, then `npx vite build`).
- Folders live only in the database (record owner `fs:<uid>`, kind `folders`, `data.list` of paths); a drawing's folder is `meta.folder` (none = the root). Nothing in R2 moves when a folder is renamed or a file is moved.
- API: `fs_list`, `fs_mkdir`, `fs_rename_file`, `fs_move`, `fs_copy` (a copy is a new drawing), `fs_folder_move` (rename / move with everything inside), `fs_delete` (files and folders with everything inside). `drawing_save` takes an optional `folder`.
- No SVAR CDN: our own file signs (2D / 3D) and folder picture, the small signs as plain characters (`icons.css`), Georgian words (`ka.js`).
- The window is now the workspace's "My files" panel (workspace.html loads files/files.js the first time the panel opens).
- `files-test.html` was removed from the repo (delete `httpdocs/3D/files-test.html` on the server too).
- Inside the editors (Snark2D_85, Snark_relis_82): `SnarkFiles.dialog({mode:'open'|'save'})` over the editor; Save writes over the open cloud drawing (`drawing_update`: new object first, old one removed after), Save As / first save through the window. Files an editor cannot open are grey.
- **Trash (3 days):** delete = meta `deleted` (time); the record and content stay. In the workspace window the trash is a folder ("ნაგავი" + a no-break space, which folder names may not contain): Restore (back into its folder, made again if gone), Delete forever, Empty the trash. Not shown in the editors' Open/Save, not in `drawing_list`, `drawing_get` refuses. `cleanup.php` (hourly cron) removes trash older than 3 days for good (R2 too). API: `fs_restore`, `fs_purge {ids|all}`.
- **Snark container (ZIP):** `drawing_save` / `drawing_update` take `content_b64` (base64 of the ZIP); the site checks it is a ZIP, takes `thumb.webp` (≤96 KB, RIFF/WEBP) out to `<key>.webp` beside the file (R2 or the private folder) and the passport summary into meta (`zip`, `sum`, `thumb`). `drawing_get` gives `content_b64` back for a container, `content` for old text files. `GET api.php?a=thumb&id=` serves the picture (own drawings only, no CSRF: read only). Needs PHP's ZipArchive for the picture and summary; without it the file is still kept.
- Not yet: new file / upload (a drawing is made in an editor), copying a whole folder, the thumbnails.
