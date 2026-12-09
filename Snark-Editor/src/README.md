# Snark-Editor/src — sources, builds and tests

## How a version is made (from 65 on)

A numbered editor file is built by a script from an earlier file and code blocks kept here. Each script makes exact
string replacements; every replacement must match exactly once, or the script stops and says which one failed.

| script | reads | writes | adds |
|---|---|---|---|
| `build65.py` | `../Snark_editor_64.html` + `snark_fasteners.js`, `part_block.js`, `../../standards/fasteners/fasteners_std_v2.json` | `../Snark_editor_65.html` | `PART.*` |
| `build66.py` | the same + `demo_block.js` | `../Snark_editor_66.html` | `DEMO.*` |
| `build73.py` | the same | `../Snark_editor_73.html` | … |
| `build81.py` | the same | `../Snark_editor_81.html` | … up to 81 (see COMMANDS.md, rows 68–81) |
| `build82.py` | `../Snark_editor_81.html` + `idle_block.js` | `../Snark_editor_82.html` | quiet loupe, knock, Shift multi-select |
| `build83.py` | `../Snark_editor_82.html` | `../Snark_editor_83.html` | Shift takes stored bodies too |
| `build84.py` | `../Snark_editor_83.html` + `part_snark.js`, `part_fly.js` | `../Snark_editor_84.html` | the fastener generator makes Snark |
| `build85.py` | `../Snark_editor_84.html` | `../Snark_editor_85.html` | the loupe on demand (double press pins); a move carries joined objects and own tools |
| `build86.py` | `../Snark_editor_85.html` | `../Snark_editor_86.html` | the loupe, calm: one level a press, frozen screen, fade, opaque pictures |

Run a script from this folder: `python3 build82.py`.

**Only the newest scripts give their file back byte for byte** (checked on 2026-12-09: `build81.py` → `Snark_editor_81.html`
`build82.py` → `Snark_editor_82.html` and `build83.py` → `Snark_editor_83.html` and `build84.py` → `Snark_editor_84.html`, `build85.py` → `Snark_editor_85.html`, `build86.py` → `Snark_editor_86.html` are identical to the files in the repository). `build65/66/73.py` read the
blocks as they are *now* (`part_block.js`, `demo_block.js` kept changing), so they no longer make their own old files:
the numbered HTML files are the record of those versions, not the scripts.

The next version: copy the newest script to `buildNN.py`, read the newest numbered file, keep new code in its own
block file here, and give the new file its version in the title, the brand and the terminal's `STATUS`.

Older sources: `build.py`, `template.html`, `snark_core.js` (Snark_00 and the core), [`v18/`](v18/README.md),
[`v31/`](v31/README.md) (the Scan room), `snarkscan_09_src.zip` (the standalone scanner).

## Tests

Browser tests use Playwright with Chrome and a software GPU (SwiftShader). Each takes the file to test as its argument
(the default is the version it was written for):

```
NODE_PATH=<node_modules with playwright> CHROME=/usr/bin/google-chrome \
SNARK_NODE_MODULES=<node_modules with three> \
node Snark-Editor/src/test_idle.cjs Snark_editor_82.html
```

`SNARK_NODE_MODULES` serves three.js locally instead of the CDN (optional, for machines without internet).
`SHOTS=/some/folder` makes `test_idle.cjs` save its screenshots there.

| test | what it checks |
|---|---|
| `test_core.mjs` | the Snark core: read, write, recognise, evaluate, export (`node test_core.mjs`) |
| `test_page.cjs` | the first editor page: every control, write ⇄ read, examples, exports |
| `test_fasteners.cjs` | the fastener generator without a browser: closed meshes, volumes, sizes |
| `test_part.cjs` | `PART.*` commands in the old `MESH` form |
| `test_loupe.cjs` | v86: one level a press; the screen keeps its picture while the loupe works (looked at again and again); the bar only grows |
| `test_carry.cjs` | v85: the loupe button (one press, double press pins / unpins), a move carries what belongs to the object |
| `test_snarkparts.cjs` | v84: every part as Snark objects, speed, names, save/load, REPLACE, FIT, a bolt through a hole but not through a plate |
| `test_demo.cjs` · `test_demo4.cjs` · `test_fly.cjs` | `DEMO.RUN(bolt)`, `DEMO.RUN(bolt4)`, the flying parts |
| `test_enter.cjs` | Enter runs a line ending with `;` |
| `test_polygon.cjs` · `test_persist.cjs` | N-gon prisms; N kept in the file |
| `test_chamfer2.cjs` | a chamfer with two setbacks on a cylinder |
| `test_common.cjs` | `OBJECT.COMMON` (live intersection) |
| `test_snarkpart.cjs` · `test_xthread.cjs` | bolts and nuts made of Snark objects; external threads |
| `test_idle.cjs` | v82: the quiet loupe, the knock, Shift multi-select, a drag that cannot jump over a body |
| `test_select.cjs` | v83: Shift takes stored parts and objects together, the handle moves them all, Delete takes them all |

On 2026-12-09 every test above from `test_part.cjs` down passed on `Snark_editor_82.html`; on `Snark_editor_83.html` `test_idle`, `test_select`, `test_part`, `test_demo`, `test_fly`, `test_snarkpart`, `test_persist` and `test_common` passed.

On `Snark_editor_84.html` (2026-12-09): `test_snarkparts`, `test_part`, `test_demo`, `test_demo4`, `test_fly`, `test_snarkpart`, `test_xthread`, `test_select`, `test_idle`, `test_persist`, `test_common`, `test_chamfer2`, `test_polygon`, `test_enter` and `test_fasteners` passed. `test_snarkpart` and `test_xthread` were changed for 84: ISO4762 and washers are now made in Snark (they were refused in 81).

On `Snark_editor_85.html` (2026-12-09): `test_carry`, `test_idle`, `test_select`, `test_snarkparts`, `test_demo`, `test_demo4`, `test_fly`, `test_common` and `test_part` passed.

On `Snark_editor_86.html` (2026-12-09): `test_loupe`, `test_idle`, `test_carry`, `test_select`, `test_snarkparts`, `test_demo` and `test_fly` passed (`test_idle`: its WAIT check now presses a key first, it depended on timing).
