# Phase 2 — Requirement atlas / მოთხოვნების ატლასი

**Status:** elicited goals, not frozen software specifications. IDs are tracking aids; no module boundaries or implementation sequence is committed.

Legend: **E** experimental evidence in repository · **R** requirement/discussion only · **O** open technical/legal/product decision. Statements of capability without an E reference are not claims of existing code.

## A. Human task, dialogue and intervention

| ID | Desired behavior | State |
|---|---|---|
| H01 | Understand and reformulate a user's task from voice/text and visible scene; distinguish stated facts from inferred intent | R |
| H02 | Recognize *function* (e.g. attach capacitor to generator cover), not just current geometry (bracket) | R |
| H03 | Search related discussion and existing CAD solutions across external sources and the commons, cite origins and limitations | R |
| H04 | Offer only when task-relevant; allow silence, mute, dismissal and refusal without renewed pressure | R |
| H05 | Compare alternatives with grounds, requirements, unknowns and price/availability where verified | R |
| H06 | Adapt a selected candidate to the actual assembly with explicit verification, not assumption of interchangeability | R |
| H07 | Differentiate ambiguous candidates in list and 3D view using temporary color/marker/number; accept “the green one” verbally | R |
| H08 | All input surfaces share an inspectable command/action model; dynamic executable demos allow handover | E: terminal/demos exist; generalized voice/LLM integration R |
| H09 | Dialogue memory retains task constraints with user control; do not require indiscriminate voice archival | R |

## B. Common engineering knowledge and search

| ID | Desired behavior | State |
|---|---|---|
| K01 | Index eligible public models automatically according to pre-agreed workspace terms, no manual publishing ritual | R/O: licensing |
| K02 | Maintain project, part, function, role, synonym, relation, creator, revision and requirement identities independent of filenames | R |
| K03 | Search by natural request, material, time, engineering topology, function, interfaces and constraints | E: limited B-Rep/WL structural index; rest R |
| K04 | Distinguish created / last edited / physically manufactured timestamps, with provenance | R |
| K05 | Retain incomplete and competing models; classify completeness against the *specific* conceptual/meta-template | E: template/questionnaire research; general classifier R |
| K06 | Eligibility for recommending a part is separate from being listed; require scoped technical evidence and missing-data disclosure | R |
| K07 | Record view, distinct insert/use, retained use, adaptation and tested result separately with opt-in/controlled analytics | R |
| K08 | Use history to help ranking but counter exposure bias; no popular-is-safe inference | R |
| K09 | Link public forum/blog discussion to actual models and tested variants without claiming unverified external sources as fact | R |
| K10 | Show creator credits and provenance chain across reuse and derivation | R |

## C. SNARK object language, provenance and files

| ID | Desired behavior | State |
|---|---|---|
| F01 | Keep objects and their relationships addressable; templates, questionnaires and evidence lead measurement and construction | E: conceptual work / scoped experiments |
| F02 | Preserve observation vs hypothesis vs verification; a result's scope, counter-evidence and unknowns are first-class | E: research design/scoped exercises |
| F03 | Support stable object IDs and more than one representation (mesh, exact shapes, construction recipe, functional roles) | E: draft format partially implemented; generality R |
| F04 | Explore self-describing portable **package** containing manifest, optional geometry/material/technology/evidence/preview/history | O: may conflict with current text OBJ-compatible .snark draft 0.1 |
| F05 | Human-readable filename tags may be hints, but indexed metadata is authoritative | R |
| F06 | Offer file-manager thumbnails, properties, preview and context actions, with realistic OS-specific limits | R |
| F07 | Convert to/from other CAD formats while declaring loss of history/semantics; no fabricated reconstruction | E: some import/export; broad adapters R |

## D. Environment, scenes, instruments and output

| ID | Desired behavior | State |
|---|---|---|
| W01 | Cloud account/cabinet (possible Google sign-in), projects and integrated tools | R |
| W02 | Multiple complementary scenes: 3D, 2D, voxel, particle, objects, measured/simulated fields | R |
| W03 | Separate geometry semantics/commands from pluggable renderer backends and input UIs | R |
| W04 | Standard components, ISO fasteners, project fittings, real shop catalogs and local purchasing information | E: demonstration fasteners; provenance of dimensions not fully verified; integrations R |
| W05 | Simulations with explicit physics model, boundary conditions and reproducible verification | R |
| W06 | Manufacturing/CAM postprocessors with machine profiles, operator checks and safety validation | R |
| W07 | Drawings, reports, images, PDF, simulation video, derived proofs and file interchange | Partial E; general output R |
| W08 | LLM consumes structured tool APIs, not imagined visual observations; human may use same actions via GUI/terminal/voice | E: terminal and demo; LLM access R |

## E. Commons, privacy and business sustainability

| ID | Desired behavior | State |
|---|---|---|
| P01 | Public/free workspace with explicit up-front commons licensing and automatic indexing of eligible work | R/O |
| P02 | Paid private/commercial workspace, potentially deployed on customer's server | R |
| P03 | Private work and third-party rights cannot silently leak to public search, recommendation or LLM training | R |
| P04 | Charge for measured service/storage/compute instead of coercive attention advertising; no personal subsidy assumed | R |
| P05 | Public and private environments use interoperable engineering language and clear migration/export path | R |
| P06 | Define ownership, redistribution, derivative licenses and deletion/withdrawal behavior **before** upload workflows | O |
| P07 | Creators see meaningful, clearly labeled use analytics; no exposure of private project identities | R |
| P08 | Keep operating costs bounded; locally execute feasible work, guard GPU/AI/compute spend and prevent abuse | R |

## F. Eligibility example (not a validator implementation)

**Request:** “I need a capacitor holding bracket on this generator cover.”

A library match may be displayed as a **candidate** because another Honda, Toyota or Daihatsu assembly addresses similar attachment function. It is **not** automatically compatible with the present cover. To recommend as suitable, we need at minimum the relevant dimensions, interfaces, loads/vibration, environmental conditions and manufacturing assumptions, with missing checks prominently declared. If suitable candidates are not supported, offer examples **for study only** or propose a new design with verification tasks.

**User chooses:** “the green one” → resolve temporary visual reference to stable candidate ID in current dialog. The temporary green outline is not part color.

## G. Validation levels (working distinction, not yet a standard)

- **Discovered**: indexed or found; may be invalid or unfinished.
- **Structurally consistent**: file and geometric relations pass named checks.
- **Complete for stated template**: all mandatory questionnaire slots filled; not a safety statement.
- **Conditionally qualified**: requirements and bounded verification evidence exist for a particular application.
- **Manufacturing/field verified**: actual fabrication/testing evidence, conditions and revision available.

Promotion between levels requires evidence, never merely a view count or LLM confidence.

## H. Open inventory

Hardware, standards licensing, collaboration/versioning, access control, cloud security, payments, supplier accuracy, community governance, legal jurisdiction, auditability, moderation for hazardous designs, abuse resistance, storage economics, user deletion, backup and disaster recovery still require explicit discovery and staged decisions. Do not treat this list as complete.

## I. Concept Lab — optional conceptual reasoning seed

**Reference:** [CONCEPT_LAB.md](CONCEPT_LAB.md); [DIRECTIONS.md](DIRECTIONS.md). These requirements are proposed, **not** working product features.

| ID | Desired behavior | State |
|---|---|---|
| C01 | Concept Lab is available as an optional workspace direction, never a compulsory pre-CAD step | R |
| C02 | Offer an editable, copyable, translated engineering-concept exploration prompt, usable with *any* user-selected AI | R |
| C03 | User can add a problem statement and optional project context; handoff needs no hosted AI, forced account or server-side storage | R |
| C04 | External-AI opening or data transfer happens only by explicit user action; distinguish third-party privacy and policy | R |
| C05 | Optional paste/import of results into a personal project as a conceptual note with known provenance and unverified status | R |
| C06 | Prompt encourages function-first reframing, unknowns, contradictions, non-obvious alternatives and testable discriminating experiments, not beginner-level filler | R |
| C07 | Use TRIZ, functional analysis, morphological analysis, C–K or systems modelling only if useful; no compulsory questionnaire | R |
| C08 | Results can later link to geometry, scan, 2D, simulation, shop and manufacturing evidence without claiming conceptual guesses are verified | R |
| C09 | Potential Noepedia integration remains independent future research, never a v1 dependency or claim of existing intelligence | O |

**Acceptance thought experiment:** The user wants to iterate a website directly on hosting without setting up a local server. A useful Concept Lab does more than list local/remote deployment: it identifies the real design problem (fast, safe idea-to-visible-result cycle), a hidden risk (visual correction and rollback), actionable competing hypotheses, and uncertainty to test. It also admits when it produced no new insight.
