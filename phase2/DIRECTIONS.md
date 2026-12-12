# Googuly / 3DGabro — open direction inventory

**Status:** Phase-2 working map, 2026-12-12. Not a frozen product menu, implementation inventory, feature count or promise that separate modules will be built. **A direction can be a room, tool, service, interaction, policy or data type.** The first commercial brand proposal is `Googuly`; the current research repository is `3DGabro`.

## I. Access, workspace and dialogue
- Account, Google sign-in, guest tour, language/theme and personalized workspace.
- Projects, engineering **tasks**, objects, revisions, continuity across rooms.
- Cross-workspace voice assistant, chat, keyboard/terminal, mouse/gesture and interactions with **other AI agents** using documented actions.
- Access rights, collaboration, private/public boundaries and controlled exports.
- Explorer/search/navigation, index of projects, materials, statuses and known names.
- **Concept Lab / იდეების ლაბორატორია** — prompt handoff to user's chosen AI and optional return of findings; later conceptual maps/evidence links. [Concept Lab](CONCEPT_LAB.md).

## II. Design and representation
- SNARK identity, geometric and functional meta-descriptions, evidence, questionnaires, conceptual templates and file/package compatibility.
- 3D editor, assembly, features, history, parametric relationships, constraints.
- 2D geometry/sketch editor, dimensions and engineering drawings.
- Interchange and renderer engines; NURBS/freeform, scanned meshes, representations and conversion losses.
- Sheet-metal unfolding, bend allowances, bend planning, flat pattern ↔ folded 3D model.
- Mechanisms, motion, kinematics and animated assemblies.
- Electrical circuits / PCB / embedded control as **possible directions**, not assumed inside current CAD scope.

## III. Observation, concept, knowledge and verification
- 3D scanning, measurement, reconstruction and uncertainty.
- Concept Lab methods as *optional thinking aids*: TRIZ, functional analysis, morphological alternatives, C–K, systems models; do not impose a required methodology.
- Function-first searching for analogous solutions in models, public discussions and prior designs.
- Geometrical, dimensional, functional and context-dependent engineering validation with source evidence.
- Simulation room: physics, boundaries, assumptions, repeatable results and failure exploration.
- Experiments, explanation, reproducibility, provenance, contradictory results and reports.
- Education, guided demos and controlled takeover.

## IV. Manufacture, sourcing and commerce
- Standard parts and trusted dimensions; fasteners, materials, stock, fitting.
- Engineering shop: real supplier catalogs, location-relevant availability, prices and procurement.
- CNC/machining, laser cutting, sheet bending, fabrication, welding, additive manufacturing, robotics.
- Tooling, technology plans, machine-specific postprocessors and drawing packages for manual or automated workshops.
- Manufacturing service quotes, orders, verified fabrication/feedback and component reuse.

## V. Commons, private services and operation
- Shared/free engineering commons with explicit up-front participation terms.
- Distinguish indexed work from task-qualified recommendation; adoption statistics ≠ validation.
- Creator provenance, derivations, counted views/uses, shared improvement lineage.
- Paid isolated private/company environment, possibly client-hosted.
- Modular architecture, hosting/deployment, testing, data security, backup, privacy and sustainability.
- Public landing page, changeable hero image/kinetic overlays, admin-managed content and coherent brand architecture.

## Cross-direction integration — the key invariant

A **task** (e.g. mount a capacitor to a generator cover) can produce conceptual explorations, geometry, drawings, scans, simulations, procurement and manufacturing evidence. These are linked interpretations/results, **not a mandatory linear pipeline**.

**Concept Lab** can be opened before drawing, from the editor during design, or after a failed simulation. In v1 it just hands the user a copyable prompt for their own AI. It must not pretend to directly perform Noepedia research or engineering certification. If the user imports findings, store them as statements/hypotheses with sources rather than verified facts.

## Prioritization principle

First classify: **user need → present evidence → missing capability → feasible small experiment → decision**. Do not create a new module simply because a direction has a name. Maintain the existing editor and working site until replacements are tested.
