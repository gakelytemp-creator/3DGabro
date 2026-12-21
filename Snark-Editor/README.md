# Snark Editor

**მოკლედ.** Snark-ის სხეულების გამოსაცდელი რედაქტორი ერთ HTML ფაილში (რედაქტორის ბოლო ინტეგრირებული ვერსია Snark_editor_86; **ცალკე სკანერის ბოლო ვერსია SnarkScan_09** — ქვემოთ). სხეულები: კუბი, ცილინდრი და სფერო; წიბოები სპლაინით, რკალით ან ფასკით; ფიჩერები — გუმბათი, ორმო, ბოსი, კრატერი — ზედაპირებზე, მომრგვალებულ წიბოებზე და სფეროზე, გამეორებით (ბადე, ფიჭა, წრე) და შერწყმის წესებით. ანიმაციაში წიბოები ბოლომდე რბილდება, ფიჩერები ზომას ინარჩუნებს და ზედაპირზე ქაოტურად დახეტიალობენ; ჭრილში სხეულებს სიბრტყე კვეთს და ნაჭრილი დაშტრიხულად ჩანს. იმპორტი: STEP (Rhino-ს ჩათვლით), LightWave `.lwo`, STL, OBJ; ექსპორტი: STEP ზუსტი ზედაპირებით, OBJ, STL. მანიპულატორი, როგორც Rhino-ს gumball: გადაადგილება, ზომა, მობრუნება. ობიექტები ერთმანეთში არ შედიან; ინსტრუმენტად ქცეული სხეული შედის და მისით სრულდება ბულის სამი ოპერაცია (ამოჭრა, გაერთიანება, საერთო ნაწილი). ოპერაციის შედეგის მეში მხოლოდ სურათია: ორი მონაწილე თავისი ზომებით და ადგილით შედეგთან ერთად ინახება, და სლაისერი კონტურს სწორედ მათგან ითვლის, ჩარხის ბიჯებით X-ზე და Y-ზე ცალ-ცალკე. Snark_31-ს მეორე ოთახიც აქვს, Scan: ნამდვილი დეტალის ხმაურიან სკანს საკუთარ ღერძებზე აყენებს, ჭრის, პოულობს მის წახნაგებს, წიბოებსა და ცილინდრებს და დეტალს თავიდან აგებს — ჯერჯერობით პროფილად, რომელიც ერთი ღერძის გასწვრივაა გაწეული.

Test bench for Snark bodies and the first reference reader and writer of the [Snark standard](../standards/snark/SNARK.md) (draft 0.1). One HTML file: open it in a browser with an internet connection (three.js loads from a CDN; the Boolean engine is inside the file).

## SNARK Editor — ტერმინალი და ბრძანებები

**ბირთვის ბრძანებების სია [COMMANDS.md](COMMANDS.md)-შია.** იქ ყველა ბრძანება ჯგუფებადაა დალაგებული: სცენა, ინტერფეისი, ისტორია, ფაილები, ტერმინალი, ინფორმაცია და ცხელი კლავიშები. თითოეულს ახლავს მისი კონტრაქტი. ყოველი ახალი ბრძანება ამ ფაილს ემატება.

The list of the editor's core commands is in [COMMANDS.md](COMMANDS.md), grouped and with each command's contract.

ჩაწერის ფორმა (16-დან) C++-ის მსგავსია: `INTERFACE.COLOR.CUBE(16, 32, 48);`, `CLEAR.SCENE;`. `Enter` = ახალი სტრიქონი, `Numpad Enter` / `Ctrl+Enter` / `➜` = შესრულება, `→` წინა ბრძანებას აბრუნებს, `↑` `↓` ჟურნალში დადის. Command form since 16: dotted names, parameters in parentheses, `;` at the end.

- სამუშაო ხაზი: `Snark_editor_00.html` … `Snark_editor_86.html`; ყოველ ვერსიას ცალკე ფაილი აქვს.
- მუდმივი მისამართი: https://gakelytemp-creator.github.io/3DGabro/Snark-Editor/latest/ ([latest/](latest/README.md)).

## Current standalone scanner — SnarkScan_09 (latest)

- **Latest scanner:** [SnarkScan_09.html](SnarkScan_09.html) — standalone scan-only application, uploaded 2026-11-25. This is separate from the integrated Snark_31 editor; historical versions remain untouched.
- **Original source archive:** [snarkscan_09_src.zip](src/snarkscan_09_src.zip) — the supplied source, build recipe, tests and reported results, preserved byte-for-byte.
- **Build provenance:** source README says `SnarkScan_09.html` = `SnarkScan_08.html` + `correct09.js` + 31 replacements from `build09.py`. The build needs the earlier `SnarkScan_08.html` as input; this upload contains the self-contained 09 HTML and its source archive, not a new copy of 08.
- **Reported verification:** source archive documents 61/61 checks and legacy 4/4 parity (22 Nov 2026); the uploaded HTML module also passed `node --check` here. Full UI/Playwright tests were not rerun during this upload.

## Parallel experiment — SnarkAuto (different approach)

- **[SnarkAuto/](SnarkAuto/README.md)** — fully automatic scan → engineering drawing by 2.5D layering (straighten, Z levels, section, contour → lines/arcs, holes/PCD, DXF; silhouette prisms → exact STEP for castings). Built by Gakely with his work Claude; latest `SnarkAuto_06.html` (2026-12-21). A separate line of work beside SnarkScan, not a replacement. Description and test notes in Georgian in its README. Both approaches were run on the same real scan (Adapter1 casting, 280 MB, not stored here); the side-by-side result is at the end of [SnarkAuto/README.md](SnarkAuto/README.md).

## Versions

| file | date | what is new |
|---|---|---|
| [`Snark_00.html`](Snark_00.html) | 2026-11-18 | first version: cube, cylinder, sphere; edge rules; write ⇄ read; memory view; display options |
| [`Snark_01.html`](Snark_01.html) | 2026-11-18 | animation for showing: the bodies turn slowly and the edge setback grows from 1 to 20 mm and back |
| [`Snark_02.html`](Snark_02.html) | 2026-11-18 | point features (L2): dome, dimple, boss, pocket, crater or any profile on box faces and cylinder caps; repeats (grid, honeycomb, circle); the blend rules of §8 where they overlap; in the animation they breathe from boss to dimple |
| [`Snark_03.html`](Snark_03.html) | 2026-11-18 | features keep their place and size however much the edges soften: they go over the rounding (§7.5), and sit on spheres too; in the animation every body softens to the end (the cube into a ball) under its features; the demo puts the cylinder's boss on the cube and the sphere, with smaller and bigger features of other kinds |
| [`Snark_04.html`](Snark_04.html) | 2026-11-18 | chaos in the animation: the features wander over their bodies along smooth random paths, cross each other (their blend rules decide what the crossing looks like) and go over edges and onto other faces; the *chaos* switch sends them back to their places |
| [`Snark_05.html`](Snark_05.html) | 2026-11-18 | section: ✂ next to ▶ cuts the bodies with a plane across X, Y or Z, anywhere along it, either half kept; the cut faces are hatched as on a drawing; the cut stays during the animation |
| [`Snark_06.html`](Snark_06.html) | 2026-11-19 | STEP export with exact surfaces (writer 0.2): every face gets its surface from the Snark description, not from the triangles. Made by Gakely with another Claude session, like 07, 08 and 18 ([step/](step/README.md)) |
| [`Snark_07.html`](Snark_07.html) | 2026-11-19 | STEP export 0.3 (features over edges as fitted B-spline nets) and STEP import: Open… also reads `.step` / `.stp`, faces becoming patches with exact cards |
| [`Snark_08.html`](Snark_08.html) | 2026-11-19 | File menu: New, Open and Save (`.snark`); Import STEP, OBJ or STL, added to the scene; Export STEP, OBJ, STL. View: bodies coloured by how they are built (Snark box, cylinder, sphere; CAD surfaces; plain mesh), with a palette. The Demo item is gone; the page still starts with the demo scene |
| [`Snark_18.html`](Snark_18.html) | 2026-11-20 | the steps 09–18 below: STEP files from Rhino, LightWave import, the interface in English by default, the manipulator, objects and tools, Boolean operations with their history in the file, the slicer ([src/v18/](src/v18/README.md)) |
| [`Snark_31.html`](Snark_31.html) | 2026-11-21 | everything below under *The Scan room: from Snark_19 to Snark_31*: a second room for scans of real parts — orientation, sections, planes, edges, cylinders, symmetries tried side by side, and a body rebuilt as a profile pushed along an axis; sources in [`src/v31`](src/v31/README.md) |

### The Snark_editor line: 00 … 86 (the integrated editor, one file per version)

`Snark_editor_00` is a copy of Snark_31; from 01 on every version adds the terminal, voice, commands and drawing features below. Versions 67–72 and 74–80 were working steps whose files were not kept; their changes are in the next kept file, and COMMANDS.md lists them one by one. From 65 on a version is built by a script in [`src/`](src/README.md) (`src/buildNN.py`) from an earlier file and the code blocks in `src/`. Commands are in [COMMANDS.md](COMMANDS.md). `latest/` always points at the newest file.

| file | date | what is new |
|---|---|---|
| [`Snark_editor_32.html`](Snark_editor_32.html) | 2026-12-04 | OBJECT.DELETE / PLACE / BESIDE / COLOR; better voice |
| [`Snark_editor_33.html`](Snark_editor_33.html) | 2026-12-04 | Georgian words typed in the terminal go to Gemini as text |
| [`Snark_editor_34.html`](Snark_editor_34.html) | 2026-12-04 | the scene sent to Gemini carries each object's colour |
| [`Snark_editor_35.html`](Snark_editor_35.html) | 2026-12-04 | changes made by commands are animated; the camera does not jump |
| [`Snark_editor_36.html`](Snark_editor_36.html) | 2026-12-04 | history depth 10, UNDO(n) / REDO(n), HISTORY; shared big bodies; memory watch |
| [`Snark_editor_37.html`](Snark_editor_37.html) | 2026-12-04 | voice directions follow the screen view (right/left/towards me/away), VIEW; command |
| [`Snark_editor_38.html`](Snark_editor_38.html) | 2026-12-04 | OBJECT.EDGE — ask and change the softening of the edges; typing during an animation is kept |
| [`Snark_editor_39.html`](Snark_editor_39.html) | 2026-12-05 | voice follow-ups — recent commands and conversation go to Gemini |
| [`Snark_editor_40.html`](Snark_editor_40.html) | 2026-12-05 | OBJECT.JOIN and seams — the contour where two joined objects meet, with a transition (SPLINE/ROUND/CHAMFER/SHARP/LIKE) |
| [`Snark_editor_41.html`](Snark_editor_41.html) | 2026-12-05 | board join of primitives = live join; stored bodies visible (BODY.LIST/APART); seams with flush faces (open contours), tangent touch, tapering at corners and own rounded edges |
| [`Snark_editor_42.html`](Snark_editor_42.html) | 2026-12-05 | seams on the real surfaces (objects' own rounded edges included) — smooth contour over a rounded edge, full transition along it |
| [`Snark_editor_43.html`](Snark_editor_43.html) | 2026-12-05 | live cut (OBJECT.CUT/UNCUT, board Cut on primitives) — the tool stays, hidden; the rim of the hole is a seam; seam contours one by one (SEAM_1_1 …) |
| [`Snark_editor_44.html`](Snark_editor_44.html) | 2026-12-05 | copies — OBJECT.COPY/ARRAY/GRID/RING; a hole multiplied by its tool or seam, an object copied with its holes |
| [`Snark_editor_45.html`](Snark_editor_45.html) | 2026-12-05 | HOLE.SIZE/DEPTH/THREAD — ISO metric threads kept as intent (tap drill, entrance chamfer, cosmetic helix) |
| [`Snark_editor_46.html`](Snark_editor_46.html) | 2026-12-05 | threads with level of detail — orange helix far away, the real ISO profile cut close up |
| [`Snark_editor_47.html`](Snark_editor_47.html) | 2026-12-06 | pictograms — microphone in the left bar (mic/earth/speaker), the assistant's face, three minds (VOICE.MODE/TIER), longer history with undone readings, the working-time watch (BREAK) with alarm and coffee |
| [`Snark_editor_48.html`](Snark_editor_48.html) | 2026-12-06 | bigger pictograms in the style of the tool buttons; the face at the bottom of the tool column, the microphone big at the terminal |
| [`Snark_editor_49.html`](Snark_editor_49.html) | 2026-12-06 | the tool column runs down to the bottom; the microphone is its last button, like the others; the terminal starts after it |
| [`Snark_editor_50.html`](Snark_editor_50.html) | 2026-12-06 | the edges mode — sharp view, edges and corners taken by the mouse; edge → spline (pinned to a face or free 3D), corners moved, linked edges with one shape; faces as Coons patches; #@morph in the file |
| [`Snark_editor_51.html`](Snark_editor_51.html) | 2026-12-06 | wide edge lines in the edges mode, stray punctuation forgiven in EDGE commands, the voice knows the edges mode |
| [`Snark_editor_52.html`](Snark_editor_52.html) | 2026-12-06 | Shift takes several edges (no link by itself), the bar links them; the voice sees which edges are taken and linked |
| [`Snark_editor_53.html`](Snark_editor_53.html) | 2026-12-06 | the log is the history — mouse steps said as commands, ● to go back or forward to any line, 🔊 how to say it; history depth 50 |
| [`Snark_editor_54.html`](Snark_editor_54.html) | 2026-12-06 | faces said as seen on the screen, NOTE.DEV for the programmer, Georgian error speech, lessons to the medium mind, honest EDGES(OFF) |
| [`Snark_editor_55.html`](Snark_editor_55.html) | 2026-12-06 | a reshaped cube keeps its roundings — carried by the volume Coons map of its edges; 'join these two edges' is EDGE.LINK |
| [`Snark_editor_56.html`](Snark_editor_56.html) | 2026-12-06 | a copy with no place goes beside the object; a copy's linked edges are its own |
| [`Snark_editor_57.html`](Snark_editor_57.html) | 2026-12-06 | the stage (room grid, millimetre paper, floor with shadow) and the material (diffuse, specular), kept in the browser |
| [`Snark_editor_58.html`](Snark_editor_58.html) | 2026-12-06 | part materials (plastic, matt, rubber, ceramic, aluminium, steel, brass, copper, glass) kept in the file with the colour; MENU like a waiter; GLOSS |
| [`Snark_editor_59.html`](Snark_editor_59.html) | 2026-12-06 | the loupe — the view drawn finer, one level per press (0-10), soft shadows, PNG; adaptive live sharpness |
| [`Snark_editor_60.html`](Snark_editor_60.html) | 2026-12-06 | the loupe makes the mesh finer too (1.5x-4x, triangles x d^2), the usual mesh back on touch |
| [`Snark_editor_61.html`](Snark_editor_61.html) | 2026-12-07 | the section — only bodies in the stencil (the shadow floor no longer cut), the contour drawn, SECTION commands incl. VIEW |
| [`Snark_editor_62.html`](Snark_editor_62.html) | 2026-12-07 | the section contour as thin as a line can be |
| [`Snark_editor_63.html`](Snark_editor_63.html) | 2026-12-07 | features on curved hosts raised along their own axis, not fanned out along the host's normals |
| [`Snark_editor_64.html`](Snark_editor_64.html) | 2026-12-07 | polar patches — each standalone feature gets its own ring mesh |
| [`Snark_editor_65.html`](Snark_editor_65.html) | 2026-12-08 | first `PART.*`: standard fasteners from the standards table [`standards/fasteners/fasteners_std_v2.json`](../standards/fasteners/fasteners_std_v2.json), generator `src/snark_fasteners.js`, commands `src/part_block.js` (built by `src/build65.py`) |
| [`Snark_editor_66.html`](Snark_editor_66.html) | 2026-12-08 | first `DEMO.*`: a self-playing how-to of a bolted joint, `src/demo_block.js` (built by `src/build66.py`) |
| [`Snark_editor_73.html`](Snark_editor_73.html) | 2026-12-08 | `PART.*` standard fasteners from a standards table (metadata `#@fastener`, `PART.REPLACE`, `PART.FIT`) + `DEMO.*` self-playing how-to (`DEMO.RUN(bolt)`, `DEMO.RUN(bolt4)`: bolt falls in, washers and nut rise and spin tight, then the next bolt; narration during the work; Enter runs a line ending with `;`, pause / next / play) |
| `Snark_editor_74` (file not kept: its changes are in 81) | 2026-12-08 | `OBJECT.ADD.CYLINDER(⌀, H, N)`: the cylinder gets a 3rd number N — 0 = cylinder, N ≥ 3 = regular N-gon prism (⌀ = corner circle, corner on +X; patches `top`, `bottom`, `side1…sideN`; sharp edges; works as a cut tool; saved as a mesh body). Test `src/test_polygon.cjs`. |
| `Snark_editor_75` (file not kept: its changes are in 81) | 2026-12-08 | Fasteners: hex head and nut share the orientation of the hexagon primitive (corner on +X); the bolt head gets a 2 mm 45° top chamfer (it bites into the flats like a real head), the nut one on both faces. |
| `Snark_editor_76` (file not kept: its changes are in 81) | 2026-12-08 | Chamfer with two setbacks on a cylinder: `OBJECT.EDGE.<c>(CHAMFER, t, t2)` or `(CHAMFER, t, ANGLE, deg)` (the file form `chamfer:a,b` already existed; the cylinder now draws it). Test `src/test_chamfer2.cjs`. |
| `Snark_editor_77` (file not kept: its changes are in 81) | 2026-12-08 | `PART.BOLT(ISO4017, M8, 40, SNARK)` and `PART.NUT(M8, SNARK)`: fasteners made of Snark objects (bolt = hex prism ∪ cylinder joined; nut = hex prism − drill with the editor's real helical `HOLE.THREAD`). Test `src/test_snarkpart.cjs`. |
| `Snark_editor_78` (file not kept: its changes are in 81) | 2026-12-08 | **ექვსკუთხა პრიზმის N ინახება ფაილში** (`#@recipe … n=6 top= bottom= side=`): save→load-ის შემდეგ ისევ ობიექტია, გაერთიანება/ამოჭრა/რეზბა რჩება. **`OBJECT.COMMON.<TOOL>(<OBJECT>)`** (+ `OBJECT.UNCOMMON`) — ცოცხალი გადაკვეთა (`kind=common`). `PART.BOLT/NUT … SNARK`: თავი და ქანჩი = ექვსკუთხედი ∩ ფაზკიანი ცილინდრი (30° კონუსი, ბოლტზე ზემოდან, ქანჩზე ორივე მხრიდან). ტესტები `test_persist.cjs`, `test_common.cjs`. |
| `Snark_editor_79` (file not kept: its changes are in 81) | 2026-12-08 | ბოლტისა და ქანჩის ფაზკა უფრო დიდია: კონუსი იწყება სიბრტყეებს შორის მანძილის 95%-ზე (30°), ამიტომ წახნაგებშიც ჭრის. |
| `Snark_editor_80` (file not kept: its changes are in 81) | 2026-12-08 | `OBJECT.COMMON`-ის ნაკერის კონტურები აღარ იხატება (ჭრელი ხაზები ფაზკაზე). |
| [`Snark_editor_81.html`](Snark_editor_81.html) | 2026-12-08 | **`OBJECT.THREAD.<ცილინდრი>(M8 [სიგრძე] [TOP\|BOTTOM])`** — გარე რეზბა (ISO პროფილი, მარჯვენა; ცოცხლად იჭრება, ფაილში `#@xthread`); `…(NONE)` ხსნის. **`PART.BOLT(ISO4017, M8, 40)` და `PART.NUT(M8)` ახლა ნაგულისხმევად სნარკია**: ბოლტი = ფაზკიანი თავი + ღერო გარე რეზბით, ქანჩი = ფაზკა ორივე მხრიდან + ხრახნი, ხვრელის ფაზკა (შიგნით) ორივე მხრიდან; ძველი მეში: `…, MESH` (და `FLY` ყოველთვის მეშია). ფაზკის რიცხვები (`angle_deg`, `dw_factor`, `hole_countersink_factor`) `fasteners_std_v2.json`-ში, `verified:false`. ტესტი `test_xthread.cjs`. |
| [`Snark_editor_82.html`](Snark_editor_82.html) | 2026-12-09 | the quiet loupe `RENDER.IDLE` (after 1 s of stillness the view refines itself, the old picture stays, a finished level fades in, the bar is cut into the levels; any press: the live view at once); the knock `SOUND` (bodies that meet: small high, big low, pentatonic notes); Shift takes several bodies, the handle moves them together; a quick drag no longer jumps over a body. Built by `src/build82.py` from 81 + `src/idle_block.js`; test `src/test_idle.cjs` |
| [`Snark_editor_83.html`](Snark_editor_83.html) | 2026-12-09 | Shift takes stored bodies too — the demo's bolts, nuts and washers (meshes), Boolean results — together with Snark objects; the handle moves them together, Delete takes them all. Built by `src/build83.py` from 82; test `src/test_select.cjs` |
| [`Snark_editor_84.html`](Snark_editor_84.html) | 2026-12-09 | the fastener generator makes Snark: every `PART.*` is written straight as Snark objects and joins (one rebuild, one history step); `FLY`, the demos, `PART.LIST/REPLACE/FIT` work on Snark parts; inside-a-body tests respect live cuts (a bolt goes through a hole). `MESH` keeps the old stored mesh. Built by `src/build84.py` from 83 + `src/part_snark.js`, `src/part_fly.js`; test `src/test_snarkparts.cjs` |
| [`Snark_editor_85.html`](Snark_editor_85.html) | 2026-12-09 | the quiet loupe is off unless pinned: one press of the loupe = this view finer, a double press pins it (red) or unpins it; what is moved carries what belongs to it (joined objects, tools that cut only it) — a bolt moved by its head keeps shank, chamfer and thread, a nut its tap drill. Built by `src/build85.py` from 84; test `src/test_carry.cjs` |
| [`Snark_editor_86.html`](Snark_editor_86.html) | 2026-12-09 | the loupe, calm: one level a press from 1; the screen is frozen while it works (no half-done pictures), the result fades in; the smooth bar on the loupe button too; the loupe's pictures are opaque on the view's background, so a fade no longer darkens and then brightens the half-transparent floor and lines (the quiet loupe too). Built by `src/build86.py` from 85; test `src/test_loupe.cjs` |

### From Snark_06 to Snark_18

Thirteen working steps on 19–20 November 2026, made by Gakely with another Claude session (on a friend's account). `Snark_06.html`, `Snark_07.html` and `Snark_08.html` are kept as files (above); of the later steps only Snark_18 is. Each line says what its step added.

| step | what it added |
|---|---|
| 06 | **STEP export**: the scene as exact surfaces (planes, cylinders, spheres; rounded edges and features as surfaces of revolution and B-splines) |
| 07 | **STEP import**: every face of the file becomes a patch with its card; the mesh is made in the page |
| 08 | File menu with one Open, and Import / Export for other formats; STL import; bodies coloured by how they are built (Snark primitives violet, blue, pink; CAD surfaces yellow; plain mesh green), with a palette in View. Smooth shading of stored meshes came into this step's script later: `Snark_08.html` does not have it, Snark_18 does |
| 09 | STEP files written by Rhino: units, closed and pole surfaces, shells turned inside out, automatic chord |
| 10 | **LightWave** `.lwo` import (the unit is asked once); a patch name that covers several bodies is split |
| 11 | the interface in English by default |
| 12 | **the manipulator** of EDITOR_36: arrows move, squares change the size, arcs turn; the ball switches Object ↔ Tool. Objects do not enter each other; a tool does, and the crossing is drawn red. Stored bodies can be selected, moved and deleted |
| 13 | **Boolean operations**: two clicks on the ball open the board with Cut, Join and Common; the result keeps its patches and their cards; crossed objects turn see-through |
| 14 | the Boolean library inside the file; a running line at the top while a file is opened or an operation runs |
| 15 | **Manifold** instead of three-bvh-csg, which left open edges on dense bodies; crossings found through a grid of cells, with no limit on the number of triangles |
| 16 | unchanged bodies are not worked out again after a move; a text over 2 MB is shown only in part |
| 17 | **the history of a Boolean result** (an idea of Gakely): the mesh is only a picture, the two operands are kept with the result and written as `#@bool` / `#@part` ([SNARK.md §12.1](../standards/snark/SNARK.md)); they move with it; *Take apart* gives them back; the role of a tool is written in the recipe |
| 18 | **the slicer**: the outline in a plane Z = const from the history, with separate steps for X and Y; DXF and SVG; comments and this description |

## The Scan room: from Snark_19 to Snark_31

A second room of the editor (the **Bench | Scan** switch in the header) for noisy files: scans of real parts, millions of points. The aim is not a filtered scan but a reconstruction — the part built anew from planes, cylinders and profiles, with the way it was made written down. Everything runs in the browser, in JavaScript. Source: [`src/v31/scan.js`](src/v31/scan.js); principles: [SCAN_PRINCIPLES.md](../SCAN_PRINCIPLES.md).

**Principles.** Symmetry is the working tool: a right symmetry gathers many points onto one number and averages the noise away (a wall of an extruded part is measured by every point along its whole length). Every number carries how many points took part and how far they scatter. Several hypotheses about how the designer thought are tested side by side, and the simplest body that explains the scan wins. What is assumed and not measured is always marked (orange).

**Tools:** 1 Open scan (OBJ) · 2 Orient · 3 Signature · 4 Sections · 5 Recognise · 6 Groups and 7 To bench are not built yet.

| step | what it added |
|---|---|
| 19 | the room itself; a scan read from its bytes; **Orient**: the part's own frame; **Signature**: points per level along each axis |
| 20 | orientation on cells of the scan instead of all points — a second on 4.8 million points; a second axis from a flat direction, the axis of a round surface, or the long side |
| 21 | planes on cells, a retreat from the borders, edges as intersections |
| 22 | **Sections**: three cutting planes with a switch and a slider each; the outline recognised by an algorithm into lines, arcs and circles; DXF |
| 23 | **Recognise** from the row of sections: lines inherited from section to section into planes; edges = plane ∩ plane, checked against the corners of the sections |
| 24–25 | the reconstruction drawn beside the scan, always moved along one axis; stray lines adopted by the plane they lie in; outlines of the sections as layers |
| 26 | **cylinders**: a circle counts only if it is inherited through three or more sections; then every point round the axis is measured together; equal diameters form a class |
| 27 | **the edge scanner**: every edge walked along its own line, a band on either face counted and the noisy strip at the edge left out; pieces grow into one edge; the rounding measured in one common cross profile |
| 28 | twin edges folded into one; **faces closed** by their edges and checked on the scan (the face thickened, real points wanted in every small square) |
| 29 | **the hypothesis of an extrusion**: sign, profile, check of every point against the body "profile × length", ends found or closed by assumption |
| 30 | **layers** instead of mixed ticks; **one face from its pieces** (planes that meet corner to corner within 4°); **symmetries tried side by side** (extrusion and mirror along X, Y, Z) |
| 31 | the profile with **the fewest elements** that explain the walls (Occam); layers in three headed groups: the original scan, the reconstruction, what was measured on the way |

**Measured, 21 November 2026.** Three scans, none kept in the repository.

| scan | what was measured |
|---|---|
| 07, a milled bar, 1.75 million points | recognised in 22 s; 39 planes joined into 22; pushed along Y: 99.9 % of the points on planes agree; profile of 27 elements (the middle section gave 44; 7 short links by guess); 95.0 % of all points lie on the body; walls off the profile: half within 0.017 mm, 95 % within 0.084 mm; one end found (scatter 0.035 mm), the other closed by assumption — the part lay on it |
| 01, a cast housing, decimated to 0.5 million points | no extrusion (the best direction explains 78 %; 90 % is wanted) — the rule does not fire where it does not belong; cylinders Ø 19.05 ×1, Ø 11.04 ×2, Ø 8.50 ×6 with 777 single circles left out; rounding R4 on four edges 3.89–3.94 mm from about a thousand points each; edges 2 361 → 4 566 mm after walking |
| 02, a half of a bottle mould, 4.8 million points | read in 6 s, oriented in 0.8 s; not run through the later steps |

**Known limits.** One symmetry (extrusion) drives the reconstruction; the mirror is only tested and reported; a body of revolution and repeated elements are not tried yet. Cylinders are found only with the axis along X, Y or Z. Faces bounded by a rounding do not close. On scan 07 one false cylinder of Ø 0.45 passes the test. The first two scans were run in full only without drawing (no graphics card on the test machine); the pictures were made on decimated copies and on scan 07. Only OBJ is read. The sign of the axes is arbitrary. The computation is on the page's own thread — the running line at the top shows it is busy.

## What it does

- **Scene:** colours, light and room of EDITOR_35, with Z up as in Cripp: the walls are the coordinate planes, nothing is drawn below zero unless a body goes there, and the room only grows. Labels are off by default.
- **Bodies:** box, cylinder, sphere, with centre, size and rotation in the bottom bar. Selected body yellow.
- **Edge rules:** sharp, round R, chamfer or spline. *Setback* (დახევა) is how far from the edge the rounding starts; *fullness* k shapes the spline: 0 is straight, 0.55 almost a circle, 1 almost sharp. Edge sets: all, vertical, top, bottom, top + vertical for a box; both, top or bottom rim for a cylinder.
- **One pipeline on every change:** objects → SnarkDoc → text → SnarkDoc → recognised bodies → exact surfaces → screen. The status bar says whether writing and reading back gives exactly the same text and objects.
- **Text panel:** the file exactly as it will be written. It can be edited and applied; reading it reports every remark and Boojum (§13 of the standard).
- **Memory panel:** the SnarkDoc as it is held in memory, the recognised bodies, what was drawn and the checks.
- **Display:** precision (chord) 0.5 … 0.001 mm; *Snark reader* or *plain OBJ program (L0)* — what a program that knows only OBJ (Rhino, for example) shows from the same file; patch colours; triangles; edge lines (sharp edges, and faint seams where a rounding starts).
- **Features** (from Snark_02; over edges and on spheres from Snark_03): the second row of the bottom bar. ＋, then a click on a flat face of the selected body or on a sphere, puts a dome there; a click on a feature in the scene selects it. On a sphere the position is longitude λ and latitude φ in degrees, in the sphere's own frame, and the repeat is a circle around a point. Shape: dome (a dimple when h < 0), boss (a pocket when h < 0) or crater, with radius R, height h and fullness (rounding for a boss, rim for a crater); a profile from a file is kept and can be scaled. The small drawing next to the fields is the profile itself. *Repeat*: grid, honeycomb or circle, with pitch, or count and radius; the copies whose collision square fits on the face are made (§9). *Blend* (§8): sum, mix, mix with a crease, union (max:0.5), union of pits (min:0.5), or the rule of the file. The file gets `#@profile`, `#@feature` and `#@pattern` lines, so any Snark reader draws the same shape.
- **Over edges and on spheres** (from Snark_03): a feature near an edge goes over its rounding, like a sticker; a sphere carries features anywhere. Features that stay on flat parts are drawn exactly, as rings that follow the profile. A body with a feature elsewhere is drawn as one grid laid over its whole surface (its "skin"): six charts for a box or a sphere, the side and the two caps for a cylinder; every grid point lies on the exact surface and is moved along the normal by the features' height. r is measured through space (SNARK.md §7.5). Points near a steep wall are moved onto the wall's two sides, so a boss gets a clean wall instead of teeth. The notes say how fine the grid is.
- **Animation** (from Snark_01): the ▶ button in the header. The bodies turn slowly (one turn in 20 s), and every edge setback grows from 1 to 20 mm and back (10 s); a body stops at half its smallest size, so the 40 mm cube becomes a ball. From Snark_03 the features keep their place and their size while the edges soften under them (in Snark_02 they breathed and the edges stopped before them); a body with features is drawn by a coarser skin that moves every 80 ms. The first frame builds the skins; the clock starts after it. From Snark_04 the features also wander (the *chaos* switch in the animation box, on at the start): each copy walks over its body at 3–9 mm/s, smaller ones faster, and its heading turns at a rate made of two sines of unrelated frequencies, so the paths look chaotic, cross each other and go over edges and onto other faces. Where copies overlap, their blend rules combine them (mix:1 when the file says nothing). Switched off, every copy goes back to its place. Only the picture changes: the objects, the file and the history stay as they are. ⛶ full screen; ■ or Esc stops.
- **Section** (from Snark_05): ✂ next to ▶ in the header. A plane across X, Y or Z cuts the bodies; the slider moves it, ⇄ keeps the other half, × closes. It starts across Y through the middle of the bodies (in the demo through the three centres), keeping the half farther from the camera, so the cut faces look at you. The cut faces are hatched, one line every 1.6 mm at 45°, as a section on a drawing. They are found by the stencil buffer: along each pixel the kept part's back faces count up and its front faces down, and where the count stays above zero the plane passes inside a body. So only the picture is cut: the file, the objects and the meshes stay whole, and the cut works during the animation too. A click on a cut face selects its body; the cut-away half cannot be clicked.
- **Files:** up to Snark_05, *Open* reads `.snark` and `.obj`, *Save* writes `.snark` (base mesh with rules), and the exports are `.obj` for other programs (final mesh with cards) and STL; Snark_06 adds STEP export, Snark_07 STEP import. From Snark_08: *Open* takes a `.snark` file and replaces the scene. *Import* adds bodies to the scene from STEP (`.step`, `.stp`), STL or OBJ, and from Snark_10 LightWave (`.lwo`); a part is often brought in to be fitted against one already there. *Save* writes `.snark`. *Export* writes STEP (exact surfaces), OBJ (final mesh with cards) or STL. From Snark_14 a running line at the top of the window shows that the page is working.
- **How a body is built, by colour** (from Snark_08): Snark primitives are violet (box), blue (cylinder) and pink (sphere); bodies whose patches carry cards — from STEP, or left by a Boolean operation — are yellow; a plain mesh is green. *View → Colour by how it is built* switches this on and opens the palette.
- **STEP import** (from Snark_07, Rhino files from Snark_09): planes, cylinders, cones, spheres and tori come in with their cards; NURBS and surfaces of revolution come in as `free` patches with a mesh made at a chord chosen from the size of the part. Shells that are turned inside out are turned back; units are read from the file.
- **The manipulator** (from Snark_12): one handle on the selected body. Arrows move it along X, Y or Z; the squares on dashed stems change its size along one axis (a primitive gets new dimensions; a stored body is scaled evenly, so that its cards stay true); the arcs turn it (Shift: steps of 15°). While the body is dragged only its picture moves; its numbers change once, when the button is let go, so one drag is one step of Undo.
- **Objects and tools** (from Snark_12): a body is an object or a tool. One click on the ball in the middle of the handle, or on the small square in the list, switches the role. An object does not enter another object: the drag stops at the last free place. A tool is orange and see-through, enters objects, and where it crosses one the crossing is drawn red and the object turns a little see-through.
- **Boolean operations** (from Snark_13, Manifold from Snark_15): two clicks on the ball make the body a tool and open the board: *Cut* (take the tool away from every object it crosses), *Join*, *Common*. After Cut and Common the tool stays on the bench for the next use. The result is a stored body whose patches keep their cards: a plane stays a plane, and the wall left by a cylinder carries a `cyl` card turned inside out.
- **History of a result** (from Snark_17): the mesh of a result is only a picture, made at a coarser chord. The two bodies it was made from are kept with it as they were — size, place, edges, features — and written into the file as `#@bool` and `#@part` lines; a part that is itself a result keeps its own history, so it is a tree. Moving or turning the result moves its parts. On a result the board also has *Take apart*: the result leaves and its two parts come back, to be changed and used again. In the list a result has a small −, + or ∩.
- **The slicer** (from Snark_18): *≡ Slice* in the header. For a plane Z = const and the steps of the machine along X and Y (they may differ) it gives the outline of every object as closed loops: points on the grid of the steps, with points that fall together or in line dropped. A Boolean result is not sliced through its mesh: each of its parts is made anew with a chord of half the smaller step, sliced, and the flat outlines are combined by the same operation — section(a − b) = section(a) − section(b). The outline is drawn in the scene and in the panel, and saved as DXF (closed LWPOLYLINEs, holes on their own layer) or SVG. From code: `snarkSlice({ z, stepX, stepY })`. Tools are left out.

## Source

| file | what it is |
|---|---|
| `src/snark_core.js` | the Snark core: reader, writer, in-memory SnarkDoc, recognition with the Boojum checks, evaluation of edge rules, final export, STL. An ES module without dependencies, usable from Node. |
| `src/template.html` | the editor page (three.js 0.180.0); Snark_05 is built from it, and the later pages are built from Snark_05: 07 and 08 by `step/`, 18 by `src/v18/` |
| `src/build.py` | puts the core into the page: `python3 src/build.py Snark_05` makes `Snark_05.html` (without a name: `Snark_00.html`) |
| `src/test_core.mjs`, `src/test_page.cjs` | tests, below |
| `step/` | Snark ↔ STEP: the two converters, the scripts that built Snark_07 and Snark_08 from `Snark_05.html`, OpenCascade checks and sample STEP files ([step/README.md](step/README.md)); newer copies of the converters are in `src/v18/` |
| [`src/v18/`](src/v18/README.md) | what Snark_18 adds to Snark_05: the STEP converters, the LightWave reader, the manipulator with the Boolean operations, the slicer, the build chain and its tests |
| [`src/v31/`](src/v31/README.md) | what Snark_31 adds: the Scan room (`scan.js`, `embed14.py`), with a copy of the files of `src/v18` so that the folder builds on its own; the tests, among them `test_scan.cjs` for a scan of one's own |

## How it was checked

- **`node src/test_core.mjs`** — 85 checks, Node only: rotations round-trip; both example files of the standard are read and written back unchanged on the second pass; objects → file → objects gives the same objects and the same text; every evaluated surface is closed at three precisions, and its volume lies within one chord of the exact formula (Steiner's formula for rounded boxes, Pappus for rounded cylinders); normals do not break at seams; round corners lie on their sphere and chamfer corners are flat; the exported final mesh is closed, has the same volume, and every vertex lies on its card; disagreements follow the trust order of §13. Features (26 of the checks): each shape on a box face is closed, comes back the same from its file, and its volume agrees with the exact 2π∫r·h dr; six features with spline edges; patterns (7 × 7 = 49 copies, honeycomb, circle); two overlapping domes under every rule (with `sum` the volumes add); `max:k` has no step where two borders cross (below); 500 random flat parts with up to 12 holes are triangulated exactly, and the flat part around blended features has no needle triangles; caps of cylinders; a feature that does not fit; `min` on raised features is reported; heights turned over (the animation); example 1 with its boss and 12 dimples; the final export with features. Skins (11 of the checks, from Snark_03): the bare grid of a box lies on the same surface as the exact drawing (the same volume, within 0.05 %, for spline, round and chamfer edges, a mixed set of edges, and setback 20); a dome over the rounding; a feature on the flat part is still drawn exactly; a sphere with a boss at the pole and a ring of domes, also turned, comes back the same from its file; domes over a cylinder's rim; the animation's grid stays closed and faces out at setbacks 1, 6, 12 and 20 mm. Wandering (3 of the checks, from Snark_04): on a box, a cylinder and a turned sphere, a copy's anchor goes to a direction and back exactly; 30 s of wandering at 6–7 mm/s on average, over several faces, with many pairs crossing; the skin stays closed while the edges soften, with fewer than 1 in 10 000 triangles turned against their points' normals (on walls next to chart borders); the same seed gives the same walk, reset puts every copy back, and the body's own copies never move.
- **`node src/test_page.cjs`** — 82 checks in headless Chromium (Playwright), and no page errors: every control, picking in the scene, undo/redo, text editing with a Boojum, both examples, precision 0.001 mm, the L0 view, Save / Export / STL read back, the animation (the setback runs 1 → 20 mm, the cube at 20 mm is a ball within 0.1 mm, Esc leaves everything as it was), features (placing with a click, every shape, the three repeats, the five rules, picking, undo, a copy of a body, every animation frame closed, example 1), skins (the demo closed and written back the same, a feature placed on the sphere by a click and repeated on a circle, picking on the sphere, the cube's boss 4 mm high at setback 1 and at 20), chaos (on at the start; after 10 s the features have wandered and cross, every skin closed, the file unchanged; switched off, every feature is back in its place; Esc), section (the button next to ▶; the plane through the three centres shows a cut face at each of them, read from the drawn pixels; a click on the cube's cut face selects the cube; the slider moves the plane past them; ⇄ keeps the other half; Z gives a slicer's layer; the cut stays during the animation; switched off the bodies are whole and the file never changed), memory view, language and theme. The animation's clock is checked on the light scene of Snark_01: under the software renderer one frame of the Snark_03 demo takes about 0.7 s. `node src/test_page.cjs Snark_04.html` runs the 74 checks that apply to Snark_04, `Snark_03.html` 70, `Snark_02.html` 65, `Snark_01.html` 40, `Snark_00.html` 36.
- **Snark_06, 07 and 08**, made elsewhere and added on 2026-11-19, pass all 82 page checks above. The test now goes back to the demo without the Demo item, which Snark_08 no longer has. Their STEP converters were checked separately, with OpenCascade: see [step/README.md](step/README.md).
- All passed on 2026-11-18 in a cloud container (two processor cores) with a software renderer. There the demo (about 850 000 triangles) took 0.8–1.3 s to evaluate; in the animation, building the three skins took about 1.5 s, and moving one skin took 25–35 ms in Snark_04 (30–120 ms in Snark_03, before the walls were searched faster and the bare surface was kept between moves). A frame of the animation moves one skin. The software renderer there needed about 0.7 s to draw a frame, so how smoothly the animation runs on a real graphics card is not known yet. Gakely tried Snark_00, and Snark_05 with its section, on his own computer the same day.

### Snark_18, 20 November 2026

Measured where it was made, in headless Chromium with a software renderer, by the scripts in `src/v18/tests`; no page errors in any of them.

| what | expected | measured |
|---|---|---|
| box 40×30×20 − box, volume | 23 000 | 23 000, no open edges |
| box + box | 31 000 | 31 000, no open edges |
| common part of the two boxes | 1 000 | 1 000, recognised again as a Snark box |
| box with a ⌀10 hole, picture mesh | 22 429.2 | 22 500 (the picture is coarse on purpose: chord 0.2 mm) |
| demo cylinder − demo sphere, both with features | Cut + Common = the cylinder | 27 288.62 + 13 160.79 = 40 449.41, no open edges |
| slice of the box with the ⌀10 hole at Z = 10, steps 0.01 | 1 121.460 mm² | 1 121.561 (115 points on the hole) |
| the same, steps 0.001 | 1 121.460 | 1 121.502 (184 points) |
| the same, step X 0.5 and step Y 0.1 | every point on the grid | 40 points on the hole, none off the grid |
| slice above the body | nothing | nothing |
| history after Save and Open | the same two parts | the same sizes, places and feature counts |
| the result moved by 12.58 mm along X | both parts moved by 12.58 | both moved by 12.58 |

STEP: 45 files (the editor's own, OpenCascade's, and two from Rhino) came in as closed bodies; the two Rhino parts differ from OpenCascade's volume by −0.02 % and +0.1 %. On the heavy demo (about 700 000 triangles after a cut) a Boolean operation took about 7 s there, the first slice 3.4 s and the next height 0.4 s.

**Checked here when it was added** (20 November, in the cloud container described above):

- **The page matches its sources.** `sh build.sh`, run on the repository's `Snark_05.html` with Manifold 3.5.5 installed from npm, gives `Snark_18.html` byte for byte as it came. So the page holds what these sources and that release of Manifold hold, and nothing else. It reaches the network only for three.js, as before; the `fetch` and `XMLHttpRequest` in it belong to Manifold's loader and are not used, since the WebAssembly is inside the file.
- **Its three scripts** gave the numbers of the table again, with no page errors: 23 000, 31 000 and 1 000 mm³ with no open edges, 22 500 for the coarse hole; the slices 1 121.561 mm² with 115 points on the hole, 1 121.502 with 184, 40 points on the grid of 0.5 × 0.1, nothing above the body; the history back after Save and Open, moved with the result by 12.58 mm and given back by *Take apart*. The cut on the demo took 10.6 s here, the first slice 3.9 s and the next height 0.9 s.
- **Cut + Common on the demo.** A Boolean operation makes its operands at a chord of 0.2 mm (four times the view's, at least 0.2), and there the two results add up to the cylinder exactly: 27 288.53 + 13 158.15 = 40 446.68 mm³, against 40 446.67 for the cylinder made at 0.2 mm. The table's 27 288.62 + 13 160.79 = 40 449.41 adds up to the cylinder at the view's chord, 0.05 mm, so it was probably measured before step 17 made the result's mesh coarser.
- **A slice at the height of an operand's face** (SNARK.md §12.1): a pocket 10 × 10 mm cut into the box 40 × 30 × 20 by a box tool whose bottom is at z = 10. At z = 9.999 the slicer gives the whole face, 1 200 mm²; at z = 10 and 10.001 the face with the square hole, 1 100. Exactly at the floor it answers as a plane a hair above, which is how Manifold slices.
- **`node src/test_page.cjs Snark_18.html`:** 81 of the 82 checks pass, with no page errors; the chaos of the animation gives the same numbers as in Snark_04 (the features wander up to 60, 44 and 40 mm, with 17, 1 and 28 pairs crossing). The check that fails found a bug: after a change, the bodies that the change did not touch lose the copies of their features (see the limitations below). The cause is the store of step 16: a body taken from it gets its pieces back, but not the copies (`hosts[…].frozen`) that the evaluation used to leave on the recognised body. A fix would keep the copies in the store with the pieces and put them back. For Snark_18 the test was changed in three places, and Snark_08 still passes all 82 checks with the changes: it switches the page to Georgian first (Snark_18 starts in English, and the checks read Georgian texts); before clicking a feature it brings the view closer (from the test's view the manipulator's X arrow lies over that feature and takes the click); and its check of the demo now also compares the copies each body knows with the copies drawn.
- **Both STEP converters run in place** from `src/v18/`: `node snark_step.mjs` turns `plate_hole.snark` into a STEP file that OpenCascade reads as one valid solid, 8 faces, 22 869.03 mm³, as on 19 November. The newer importer is compared with the older one in [step/README.md](step/README.md).

### Snark_31, 21 November 2026

**Checked here when it was added:**

- **The page matches its sources.** `sh build.sh` in `src/v31`, on the repository's `Snark_05.html` with Manifold 3.5.5 from npm, gives `Snark_31.html` byte for byte as it came. The page still reaches the network only for three.js, and `scan.js` reaches nothing.
- **The Bench is as it was:** the three Bench scripts of `src/v31/tests` give the numbers of Snark_18 again (23 000, 31 000 and 1 000 mm³; 22 500; the slices 1 121.561 and 1 121.502 mm², 40 points on the grid, nothing above; the history back after Save and Open).
- **Scan 07** (`node tests/test_scan.cjs 07.obj`, without drawing): recognised in 25.6 s; 27 planes after 17 joins of pieces; 97.5 % of the line length in planes, 81.4 % of the points on planes; 27 edges, the section corners within 0.035 mm of them for half and 0.141 mm for 95 %; pushed along Y holds for 99.9 %; the profile has 27 elements (the section gave 43; 7 links by guess); 95.6 % of the points lie on the body; the walls are off the profile by 0.017 mm for half of the points and 0.082 mm for 95 %; one end found, the other assumed. These differ a little from the table above (39 planes joined into 22, 44, 95.0 %, 0.084), which was probably measured with an earlier build.
- **The rebuilt body against the scan, measured apart from the editor.** Scan 07 is open on one side: one hole, whose rim of 385.9 mm spans 2 683.7 mm² — the end that was not scanned, which the editor also reports as not in the scan. With that hole closed by a fan over its rim, the scan holds 60 594.6 mm³. The body of the editor, profile × length, holds 2 688.3 mm² × 22.66 mm = 60 918.8 mm³: 0.54 % more. The gap is 0.12 mm of the length, and the length is the one number that has no points of its own at one end: that end is assumed where the walls stop.
- **`node src/test_page.cjs Snark_31.html`:** 81 of the 82 checks pass, with no page errors, as on Snark_18. The one that fails is the same bug of the store of evaluated bodies (the copies of features, see the limitations), which Snark_31 still has. The features wander up to 59, 43 and 40 mm, with 18, 0 and 27 pairs crossing; that check starts from the animation as it ran for 1.5 s in real time, so its numbers differ a little from run to run.

## Explicit limitations

**New in Snark_18:**

- The slicer cuts only planes Z = const and gives polylines, not lines and arcs. Its chord does not go below 0.002 mm, so with steps under 0.004 mm the outline is coarser than the steps.
- Features on curved places are drawn on a grid of 0.2–0.3 mm that does not follow the chord (see *skins* below); there the slice is only as fine as that grid.
- An imported body (STEP, mesh) has no history: it is sliced through its mesh. Imported NURBS are `free` patches; there is no card that keeps them exactly yet.
- STEP export of a stored body, a Boolean result included, is faceted, although its patches have cards. Only the slicer uses the history so far.
- Changing the size of a Boolean result does not change its parts (moving and turning do). Do not scale a result.
- A Boolean operation needs closed bodies. With several objects crossed, Join chains them two at a time.
- After a cut of dense bodies, a few short red lines can stay where the tool touches the new wall.
- *Take apart* gives the tool back too, so a tool that stayed on the bench after the cut is then there twice (in one place, unless the result was moved in between).
- Bodies that a change did not touch lose the copies of their features (found on 20 November, still so in Snark_31; see *How it was checked*): the memory view then shows 0 copies for them, and the first frame of the animation works them out again the slow way. The drawing itself is right.
- The manipulator lies over the selected body, and a click on a part of a feature that one of its handles covers goes to the handle. Bringing the view closer, or turning it, frees the feature.
- The file of a heavy scene is still large: the picture mesh of a result is written, and features keep it dense (5.9 MB for the demo after one cut).
- Every change still writes the whole scene to text and reads it back; on heavy scenes that is about a second after each move.
- LWO2 files were written from the specification and not tried on a real file; LWOB was tried on one.
- The direct drag with the mouse, the wall projections and the drop by gravity of EDITOR_36 are not ported.

**From Snark_05 and before:**

- One edge rule per body; a profile must be symmetric, with the same setback on both faces.
- Corners follow the product rule of SNARK.md §7.4. Three chamfers meet in a small flat triangle; most CAD programs let the three planes meet at a point instead. Which one Snark wants is open.
- Recognised are only whole boxes (6 plane cards), cylinders (2 planes and a `cyl` card) and spheres. Any other body is shown and kept as its stored mesh; its cards are not used to re-tessellate it.
- Features are point features on box faces, cylinder caps and spheres. Not yet on the side of a cylinder.
- On flat parts a single feature is exact: its rings follow the profile, walls included; where features overlap there, the blended heights are evaluated on a polar grid (at the default precision its spacing is 1/16 of the smallest radius).
- While the features wander (Snark_04), walls that cross a chart border can turn a few triangles against their neighbours (fewer than 1 in 10 000 in the tests): small dark specks on a boss's wall. The animation's grid is coarser, 0.3–0.4 mm.
- On a skin (a feature over a rounding, or on a sphere) the shape is as fine as the grid: about 0.2–0.3 mm for the demo's bodies, at most 120 000 points per body (0.4 mm in the animation). So the precision setting does not reach there, steep walls are drawn as bands between two circles of points, and a few points next to chart borders stay where they are (small teeth may show there). r is measured through space, not along the surface (§7.5, open question 1).
- A sphere's features are written in the frame of its card (`a=`, `u=`, a draft of §5.2); `polar` is the only pattern on a sphere.
- The demo is heavy: about 850 000 triangles, and its final `.obj` export 30 MB, while the `.snark` file that says the same is 12 KB.
- `max:k` and `min:k` (§8.2) as written leave a step of k/4 at the two points where the borders of two features cross. Snark_02 multiplies k′ by s/(s + k/4), s = |h₁| + |h₂|: no step, and almost the same rounding where the features are taller than k. This is a proposal (SNARK.md §18), not yet the standard.
- The section (✂) is the picture of the meshes at the chosen precision; for a contour use the slicer (≡ Slice). The cut faces need closed bodies, which every body the editor draws is.
- Curve features (the groove of example 1, pockets of any outline), `fade=`, `grow=`, `region=curve`, curves, creases, levels and seams are kept in the file as written, but not drawn. Recipe `cut` and `int` steps are kept but not evaluated; the Boolean operations of the bench write `#@bool` / `#@part` instead (SNARK.md §12.1).
- A recipe step that turns a body differently from its cards cannot be followed yet: the cards are followed and a Boojum is reported.

## Next small steps

1. Decide the chamfer corner (triangle, or the three planes meeting at a point), the rounding of `max` / `min` where borders cross, and how r is measured over an edge (SNARK.md §18).
2. Curve features on planes: the groove of example 1, and pockets and bosses of any outline (§7.3).
3. Exact rings for features on skins too (a patch of rings stitched into the grid), and features on the side of a cylinder.
4. Different rules on the edges of one body; profiles that are not symmetric.
5. Re-tessellate stored patches from their cards, for example the ⌀12 hole of example 2.
6. The slicer: lines and arcs instead of polylines (a hole as one circle), planes other than Z = const, and exact outlines of plain primitives without a mesh.
7. Exact export (STEP) from the history of a Boolean result; a `nurbs` card for imported surfaces.
8. Fold `step/` and `src/v18/` into the template and the core, so that one `build.py` makes the latest page again, and bring the two test suites up to Snark_18.
9. Check the round trip only on Save, or keep results out of the text as recipes alone, so that a move on a heavy scene is instant.
