# 3DGabro — Repository audit and Phase-2 migration plan
**Inspected:** `main`, 2026-12-09, using GitHub repository listing and selected source/documents. **This is an architectural and documentation audit, not a full runtime or security audit.** The tree contained 251 entries at the time of inspection; no existing production backend/account/billing service was identified from this inspection.

## What already exists — preserve it

| Repository location | Existing role | Phase-2 treatment |
|---|---|---|
| `index.html`, `Snark-Editor/Snark_editor_81.html` | ~1.90 MB integrated browser demo, current root entrypoint | **Keep functional and unchanged** until replacement has tests and deployment plan |
| `Snark-Editor/Snark_editor_00..81.html`, `Snark_*.html` | Many first-phase snapshots and experiments | Historical material; keep accessible; only reorganize after inventory and checksum |
| `Snark-Editor/src/build81.py`, `src/snark_core.js`, `src/demo_block.js`, `src/part_block.js`, `src/test_*.cjs/mjs` | Existing build substitutions, geometry/actions, demos and tests | Baseline for extraction and repeatable regression tests; avoid feature rewrites in Phase-2 docs PR |
| `Snark-Editor/COMMANDS.md` | Detailed command contracts, still labeled around editor v36 | Reconcile documentation with latest code through an explicit executable command inventory |
| `Snark-Editor/README.md` | Chronological version table reaching v81, but introductory text still says 64 and describes standalone scanner 09 | Retain version history, make current/historical boundaries explicit |
| `GENERAL_3D_CONCEPTUAL_TEMPLATE.md` | 3 levels: universal conceptual template, part template, construction recipe; questionnaires, evidence and measurement | Primary research basis for object and requirement templates; retain qualified claim language |
| `experiments/SNARK_RESEARCH_STATE_AND_ARCHITECTURE_AUDIT_2026-12-03.md` | Candid report on 07 synthetic vs 01 real scan limits; local code not all in repo | Preserve as evidence and an example of reporting limitations |
| `indexing/brep_graph_wl/` | Early B-Rep structural key, candidate finding, exact match; narrow tested cases | Prototype for geometric candidate retrieval; NOT function/fitness inference |
| `standards/snark/SNARK.md` | `.snark` draft 0.1 is OBJ-compatible text with exact cards/recipe; partial implementation | **Do not silently replace** with proposed ZIP/package. Evaluate backward compatibility, version and extension separately |
| `MANIFESTO.md` | Sovereign individual, free tools, relationship-driven geometry and search-before-redraw | Preserve as **historical vision**; replace root navigation with working commons/non-coercion constitution |
| `README.md` | Large history/vision from CAD operator through Noepedia research; section 'Current Prototype' describes a much earlier simple plate | Put an explicit Phase-2 status banner at top; do not silently rewrite reported history |
| `standards/fasteners/fasteners_std_v2.json` | Demo fastener parameters include unverified values | Never display as certified ISO dimensions without provenance and verification |
| `PhoneMouse/`, `3DGabro-Editor/`, `experiment_00/`, `experiments/`, `Snark-Editor/step/` | Adjacent prototypes and evidence | Assign research owners and scope; do not absorb into one monolith |

## Concrete mismatches with the Phase-2 constitution

1. **Narrative before requirements:** root docs present large conceptual vision and version history but no single authoritative map separating need / implemented behavior / qualified experiment / undecided.
2. **Engineering search under-specified:** prior work emphasizes geometry/B-Rep, but today's system goal is task-first search: engineer needs an *attachment function*, then finds forum examples, analogous assemblies and CAD candidates.
3. **Listing vs recommendation blurred:** indexing alone does not qualify a model as safe or useful for a specific task.
4. **Assistant intervention rules missing:** what counts as a relevant suggestion, when not to interrupt, and how a user declines or mutes have not been elevated to governing requirements.
5. **Community/business model missing:** open commons and paid isolated deployment, creator attribution and use analytics, licensing boundaries and sustainable operating costs are not integrated into architecture.
6. **Identity & file format tension:** current `.snark` is text/OBJ-compatible whereas possible packaged manifests, preview thumbnails and Windows Explorer metadata imply a new design decision; do not relabel current implementations as packages.
7. **Historical claims are easy to misread:** old README text understates the latest editor, but isolated experiment reports could overstate generality without their caveats. Present each with status and source.
8. **Build/test cohesion is unfinished:** later editor built by literal string replacements against v64; numbered HTMLs are huge, and documentation/test baselines need alignment before extraction.
9. **External product/privacy boundary:** existing MIT software license does not by itself create a valid commons contributor license for CAD designs; authentication, payments, private servers and recommendation analytics require separate threat/legal/operations design.

## Ordered Phase-2 work — plan, not implementation

### Pass A — establish readable truth (this PR)
- Create `phase2/` with constitution, requirement atlas, audit and open decision ledger.
- Add top-of-root-README navigation to the working phase and correct misleading current-prototype framing **by a clearly marked banner**.
- Leave binaries, demos, version history, old spec and GitHub Pages entrypoint untouched.

### Pass B — evidence inventory and reproducibility
- Generate machine-readable manifest of code, snapshots, provenance and tests; label each artifact `active prototype / experiment / historical / specification / proposed`.
- Build exact current commands index from source and `COMMANDS.md` and document divergences.
- Re-run baseline unit and browser checks with repeatable commands; distinguish connector reading from actual execution.
- Mark missing local experiment sources as `external to repository`, not secretly implemented.

### Pass C — requirements elicitation before choosing backend
- Map user journeys: conversational bracket selection; three candidate colors; “no thanks”; project search; public contribution; private company deployment; local stock; learn from demo.
- For each journey list needed evidence, unknowns, external systems, costs, legal rights, failure modes, measurable acceptance tests.
- Create an **intent/task object** and **engineering artifact object** concept contract, not a premature database schema.
- Contrast compatibility of `.snark` OBJ text draft and potential packaged `.snark`/new extension; decide by interoperable migration tests.

### Pass D — minimal testable slices, independently gated
- Read-only search through known annotated demo objects, with provenance and explicit 'candidate / unvalidated'.
- Assistant reformulation → structured request → tool query → non-intrusive alternatives → decline; no hidden auto-action.
- Scoped qualification tests from meta-template, including required dimensions and unknowns.
- Browser-local storage and optional backend prototype with measured resource budget, **not** a promised free hosted service.
- Community license/consent policy and private deployment boundary before enabling public upload.

### Pass E — architecture decisions and Phase 3 gate
- Freeze only contracts supported by working vertical slices and user review.
- Specify module boundaries, APIs, data migrations, test suites, operational cost and threat model.
- Promote validated pieces to Phase 3. Keep the rest as open requirements.

## Guardrails against destructive 'cleanup'

- No mass deletion/renaming; avoid breaking relative URLs and GitHub Pages.
- No retroactive mutation of old experimental results to make history look coherent.
- No false claims that experiments prove universal recognition or industrial safety.
- No AI-driven publishing, advertising or selling without explicit policy and permissions.
- No hidden supplier rankings or pay-for-placement disguised as verified engineering choice.
- No forced migration from a user's files; support export.
- No assumption that a contributor's software MIT license covers engineering submissions.

## Why this structure

The first phase answers **“What did we try and what happened?”** The second answers **“What system do people actually need, which rules must it obey, and what would constitute evidence that it works?”** The third will answer **“Which tested implementation delivers it?”**

## 2026-12-12 addendum — Concept Lab and updated baseline

This is **a dated supplement, not a replacement** for the 2026-12-09 audit. Subsequent GitHub review showed `main` contains `Snark_editor_86.html`, `src/build86.py` and newer tests. Re-audit latest code and run tests before structural changes. The Phase-2 branch is intentionally documentation-only and does not change the live GitHub Pages editor.

A newly identified product direction is **Concept Lab**. The current repository's conceptual-geometry and questionnaire research does **not** imply an implemented general conceptual assistant. First meaningful vertical slice: visible Concept Lab entry → locally editable starter prompt → copy to any external AI by user choice → optional import of a conceptual result with uncertain/provenance status. No hosted LLM, public upload, Noepedia integration, major database design or UI rewrite is required for this seed.

**Pass C addition:** evaluate a user journey in which an experienced engineer rejects basic advice; check whether conceptual assistance finds overlooked functional goals, contradictions, alternative solution principles or useful experiments. Link this journey to 2D, 3D, simulation and manufacturing without prescribing a forced pipeline.

**Pass D addition:** a low-cost prompt-handoff prototype may be tested independently in a staging workspace. Keep all imported reasoning unverified, with explicit external-provider handoff and user-controlled retention.

See [Concept Lab](CONCEPT_LAB.md) and [direction inventory](DIRECTIONS.md).
