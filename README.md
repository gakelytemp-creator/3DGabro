# 3DGabro

**3DGabro** is an open-source experimental platform for conversational 3D design, engineering metadata, and manufacturing-aware CAD workflows.

The main idea is simple:

**A person may not know CAD, but they know what they want.**

3DGabro is designed to act like a CAD operator: the user describes a part in natural language, points to geometry on the screen, asks questions, requests changes, and receives a structured 3D model, drawing, or manufacturing-ready file.

This project explores how natural language, mouse interaction, assistant guidance, parametric CAD, 3D model libraries, engineering metadata, and local manufacturing services can work together in one system.

**Central research objective — conceptual geometry before exact dimensions:** recover a reusable, part-specific *conceptual/topological template* from observations, infer plausible construction primitives and Boolean operations, then fit dimensions and orientations. A correct structure is more valuable than prematurely precise but disconnected surfaces. A known template also guides **what, when, and how to measure**—from symmetry and cross-section consensus to model editing and reuse. See [General 3D Conceptual Geometry Template](GENERAL_3D_CONCEPTUAL_TEMPLATE.md) (architecture concept; not yet a universal implementation).

---

## Googuly platform concept — read before changing the site or admin

**Governance under independent review:** [GOOGULY_GOVERNANCE_CHARTER_DRAFT.md](GOOGULY_GOVERNANCE_CHARTER_DRAFT.md) — draft charter for transparent finance, mandates, voting, disputes, and Git-like non-destructive change history. [GOOGULY_GOVERNANCE_LLM_REVIEW.md](GOOGULY_GOVERNANCE_LLM_REVIEW.md) — adversarial review assignment for external LLMs, including current best-practice research. Neither document is an enacted policy.

**[GOOGULY_PLATFORM_CONCEPT.md](GOOGULY_PLATFORM_CONCEPT.md)** defines the intended user-centric Googuly architecture, the difference between projects, tools, interface styles and releases, and the distinction between agreed principles and unresolved choices. **Read it before changing Googuly's workspace, catalog, database, or admin panel.** Existing Plesk admin-v2 and workspace mockups are prototypes, not the platform's final product model.

---

## Hosted Googuly 3D demonstration (December 2026)

The Googuly 3D web demonstration has been deployed to a separate Plesk-hosted site:

- **Landing page:** https://googuly.online/3D/
- **SNARK interactive demo:** https://googuly.online/3D/demo/demo.html
- **Development repository:** https://github.com/gakelytemp-creator/3DGabro

The hosted demonstration includes a browser-based SNARK editing workspace and a voice assistant for Georgian interaction. To speak to the assistant, enable the microphone and grant browser permission, **hold Space while speaking**, and release Space when finished. The assistant can understand spoken requests, execute supported editor actions, and respond by synthesized speech when the voice service is available.

**Deployment distinction:** the Plesk site and GitHub repository are separate deployment targets and may not contain the same version at any moment. The root `index.html` in this repository currently represents the research editor, not the Plesk landing page. GitHub Pages, if enabled for this repository, can serve static HTML/JS/CSS but cannot run the PHP-based Gemini API proxy (`/3D/api/gem.php`) used by the hosted voice demo. No Gemini API keys or server-side credentials should be committed to GitHub.

A small optional link to the GitHub-hosted testing version is planned for the landing page, **without replacing** the existing Quick Start link to the hosted demo. Its target should be verified after confirming the GitHub Pages publishing configuration.

---

## Snark-2D: exact 2D editor (December 2026)

[`Snark-2D/`](Snark-2D/README.md) is an exact flat editor for laser, EDM and drawings, parallel to the 3D Snark format. Commands are the core, the LightWave look is only a skin, and the Georgian voice assistant uses the same commands. `Snark-2D/Snark2D.html` is always the current version. The README is in Georgian; the rules in force are in `Snark-2D/DECISIONS.md`, the plan in `Snark-2D/ROADMAP.md`.

## SNARK Release 00: a new isolated direction (December 2026)

[`Snark-Relis/`](Snark-Relis/README.md) is a new line of work, separate from the SNARK Editor and the hosted demo. The whole screen is one 3D scene and the terminal is the only HTML interface. The starting point, `Snark_relis_00.html`, holds the empty scene, the terminal with its ESP32-like control board, free conversation with Gemini (a line without `;`), and push-to-talk voice. The hosted demo stays as it is, for people to explore.

---

## Vision

Today, many people have practical engineering ideas but cannot express them as CAD drawings.

In real workshops, a non-CAD user often stands behind a CAD operator and says things like:

* “Make this hole larger.”
* “Show me the top view.”
* “Move this part a little to the left.”
* “I need a bracket like this, but longer.”
* “Can this be laser cut and bent instead of machined?”
* “Show me which one you mean.”
* “No, not that hole — the lower left one.”

3DGabro tries to automate this human CAD operator workflow.

The goal is not only to draw geometry, but to help the user think, compare, modify, validate, and prepare a part for real manufacturing.

---

## Core Concept

**Architectural map — how seeing becomes knowing:** [GENERAL_3D_CONCEPTUAL_TEMPLATE.md](GENERAL_3D_CONCEPTUAL_TEMPLATE.md) is the central statement of the project's conceptual geometry. Incoming coordinates are not yet a part description: observation first builds addressable objects and qualitative relations (the *table*), questionnaires reconcile what is still missing, and a sufficiently connected structure becomes a reusable part template. That template then directs **which dimensions need measuring, which observations share a parameter, which discrepancies matter**, and how construction primitives and Boolean operations should be recovered. **Recognition is not measurement followed by meaning; conceptual structure also directs measurement and subsequent views.** See the source map in §8A of that document for the earlier roots of this idea across the repository.

3DGabro is based on several connected ideas:

### 1. Conversational CAD Operator

The system should not merely map natural-language phrases directly into CAD actions.

A spoken instruction is often only the semantic surface of a larger engineering intention. The system should reconstruct the working scene: selected geometry, neighboring parts, constraints, function, manufacturing method, coordinate frame, user goal, and expected result — and only then convert the request into formal CAD actions.

The user should be able to say:

> “Make this bracket 20% longer.”

or:

> “Increase this hole to 10 mm.”

The assistant should reconstruct the intent in the current engineering scene, ask clarification if needed, show what construction it is using, and then apply the change.

This makes 3DGabro a natural Noepedia testbed for **semiotic reconstruction by construction**: the same sentence can require different actions in different assemblies because the surrounding relational scene is different.

---

### 2. Shared Action Model

Humans and the assistant must use the same internal action language.

A button click, a mouse action, a mobile voice command, and an assistant command should all become the same kind of structured action.

Example:

```json
{
  "actor": "assistant",
  "action": "set_parameter",
  "target": "Hole_03",
  "parameter": "diameter",
  "value": 10,
  "unit": "mm"
}
```

This makes the system easier to extend, debug, replay, log, undo, and automate.

---

### 3. Two-Pointer Collaboration

The user has a mouse pointer.

The assistant should also have a virtual pointer.

This allows natural coordination:

* “Show me which hole you mean.”
* “This one?”
* “No, the lower left one.”
* “Apply the same change to all similar holes.”

The assistant should not only speak. It should be able to point, highlight, preview, and explain.

---

### 4. Desktop for Drawing, Mobile for Conversation

A useful workflow may use two screens:

* the desktop screen shows a clean WebGL/CAD workspace;
* the mobile phone handles voice, chat, confirmation, and assistant replies.

The large screen stays focused on the model.

The phone becomes a voice control and dialogue terminal.

---

### 5. Engineering Feature Graph

A 3D model should not be only a mesh.

It should contain structured engineering meaning:

* planes;
* holes;
* slots;
* bosses;
* ribs;
* fillets;
* chamfers;
* mounting faces;
* connection points;
* patterns;
* symmetry;
* functional roles;
* manufacturing constraints.

This metadata allows the assistant to understand, search, modify, validate, and explain the model.

More importantly, these relations can be re-staged in different mega-graphs. A hierarchy relation may become a positional constraint; functional relations may dominate geometry during redesign; object identity may be weakened during analogy search; manufacturing predicates may become hard constraints in a compilation-oriented scene.

Successful working forms should themselves be reusable and revisable rather than remaining hidden inside one assistant session.

---

### 6. Manufacturing-Aware Design

3DGabro should not only draw what the user asks.

It should also suggest better ways to manufacture the part.

For example, if a user asks for a machined bracket, the assistant may suggest:

* laser cut + bending;
* CNC machining;
* 3D printing;
* welded fabrication;
* sheet metal design.

The system should compare alternatives and explain why one process may be cheaper, stronger, faster, or easier.

---

### 7. Metadata-Based 3D Library

3DGabro should support a searchable library of reusable 3D models.

The user may say:

> “I need a bracket.”

The system should show existing brackets from the library.

Then the user may say:

> “This one, but a little longer.”

The system should modify the parametric model, update drawings, and preserve engineering constraints.

Search should work by:

* functional name;
* geometry;
* parameters;
* manufacturing method;
* material;
* connection points;
* use case;
* metadata.

---

### 8. Validation and Warnings

The assistant should not blindly accept unsafe or weak designs.

If the user creates a risky part, the system should warn them and show better examples.

For example:

* hole too close to edge;
* wall too thin for 3D printing;
* plastic part used for high load;
* unsupported overhang;
* unclear material;
* missing mounting clearance.

Warnings should be stored inside the model metadata.

Example:

```json
{
  "severity": "warning",
  "category": "structural_risk",
  "feature": "Hook_01",
  "message": "Thin plastic hook specified for high load. Strength not verified."
}
```

The user may still experiment, but the model should clearly show that a risk was identified.

---

### 9. Standard Component Generators and Valid Engineering Packages

Many engineering parts should not be redrawn from zero.

A useful 3DGabro ecosystem should support families of validated or source-bound generators for standard components such as gears, bearings, shafts, springs, bolts and nuts, keyways, flanges, fittings, and common mounting hardware.

A component generator is not merely a shape factory. It should bind geometry to the rule system that produced it:

```text
standard / source
+ parameters
+ geometry
+ interfaces
+ material / load conditions where known
+ validation status
+ provenance
→ engineering package
```

The long-term goal is that a product should be more than a PDF and a photograph. It should be able to arrive as a **machine-readable engineering object** containing identity, geometry, mating interfaces, critical dimensions, tolerances where available, material, functional limits, source, revision, validation state, and known unknowns.

---

### 10. Relational Design: Surfaces Belong to Relationships

A part is not designed in isolation.

Many of its surfaces exist because another part demands them. A bearing seat exists because a bearing must fit. A housing bore exists because the bearing's outer ring requires it. Gear teeth are constrained by the mating relation with another gear. A bolt hole belongs to a fastening relation.

This changes the design question from:

> "What surfaces should this part have?"

to:

> "What relationships must this assembly satisfy, and what geometry follows from those relationships?"

3DGabro should therefore represent not only components but the **requirements that neighboring components impose on one another**.

```text
function
→ relation
→ interface requirement
→ geometric constraint
→ generated / modified feature
```

A design change should propagate through these relations instead of forcing the engineer to repair every dependent surface manually.

---

### 11. 3D and Functional Search

Engineering search should not depend only on names or catalog numbers.

3DGabro should eventually search by geometry, dimensions, mating interfaces, function, material, load and operating conditions, standards, known equivalents, source, availability, and donor origin.

The system must preserve different claim strengths:

```text
GEOMETRICALLY_SIMILAR
FITS_DIMENSIONALLY
FUNCTIONALLY_PLAUSIBLE
MANUFACTURER_CONFIRMED_EQUIVALENT
ENGINEERING_REPLACEMENT_VALIDATED
```

These are not synonyms.

The same architecture can support circular engineering: a rare part may be found not only in a supplier catalog but as a donor component inside another machine, vehicle, appliance, or retired assembly.

---

### 12. Product Selection Inside the Project

3DGabro should not treat commerce as something that happens only after design.

A product can enter the project as a validated engineering object before purchase.

The system can check fit, mounting, utility connections, service clearances, and effects on neighboring systems, then generate downstream requirements for installers or other project participants.

This reverses the usual sequence:

```text
buy
→ try to fit
```

into:

```text
project need
→ candidate selection
→ fit and consequence check
→ approval
→ purchase
→ execution
```

A store therefore becomes not only a catalog of things for sale, but a space of **project-compatible possibilities**.

---

### 13. 3DGabro as a Noepedia Engineering Testbed

3DGabro is one of the practical proving grounds for [Noepedia](https://github.com/gakelytemp-creator/Noepedia).

Noepedia provides the broader persistent semiotic field.

3DGabro supplies a demanding engineering environment in which that architecture must prove that it can reconstruct scenes, preserve evidence, compare relation networks, propagate interface requirements, reuse successful mega-graph garments, and gradually compile stabilized reasoning into cheaper procedures.

A CAD session should therefore be able to produce more than geometry:

```text
design scene
→ relation discovered
→ constraint tested
→ result validated
→ reusable predicate / rule / garment
→ return to Noepedia
```

Likewise, 3DGabro should be able to receive a task-relevant Noepedia cut rather than forcing one large generative model to rediscover settled engineering knowledge from scratch.


## 3DGabro CORE: Voxel-Based Reconstruction Research

3DGabro also includes a research direction called **3DGabro CORE**.

This module explores how raw meshes and point clouds can be converted into structured engineering metadata.

The goal is to move from raw geometric data toward understandable engineering features.

Possible pipeline:

```text
point cloud / mesh
↓
normalization
↓
voxel or octree partitioning
↓
primitive detection
↓
feature recognition
↓
engineering metadata
↓
CAD reconstruction
```

The earlier research direction included:

* spatial normalization of OBJ inputs;
* reversible transformation matrices;
* recursive voxel partitioning;
* density-based feature detection;
* semantic highlighting;
* future neural or algorithmic primitive recognition.

This remains part of the long-term scan-to-CAD vision of the project.

---

## Current Prototype

The first prototype is a simple WebGL interface.

It currently demonstrates:

* a clean isometric 3D viewport;
* a simple plate with holes;
* mouse-based hole selection;
* basic measurement display;
* simple command input;
* parameter editing, such as changing hole diameter.

This prototype is not a full CAD kernel.

Its purpose is to test the interaction model:

```text
user points
↓
user speaks or types
↓
assistant/action system interprets
↓
model updates
```

---

## Planned Architecture

```text
Human input
  - text
  - voice
  - mouse
  - mobile controls

Assistant layer
  - clarification
  - pointing
  - suggestions
  - warnings
  - CAD action generation

Shared Action Bus
  - all changes pass through one action model

Model State
  - parametric geometry
  - features
  - metadata
  - warnings
  - history

Renderer
  - WebGL / Three.js viewport

CAD / Geometry Backend
  - parametric generation
  - boolean operations
  - DXF / STEP / STL export

Engineering Library
  - reusable models
  - templates
  - metadata
  - manufacturing rules
```

---

## Possible Outputs

3DGabro aims to support:

* WebGL preview;
* STL for 3D printing;
* DXF for laser cutting;
* STEP for CAD/CAM workflows;
* PDF technical drawings;
* flat patterns for sheet metal;
* manufacturing notes;
* warning reports;
* metadata files;
* reusable parametric templates.

---

## Long-Term Goal

The long-term goal is to make engineering design more accessible.

Just as video publishing became accessible to everyone through online platforms, practical 3D design and small-scale manufacturing should become accessible to people who do not know traditional CAD.

A user should be able to:

1. describe what they need;
2. select or modify an existing model;
3. receive suggestions and warnings;
4. generate a valid drawing or 3D file;
5. send it to a local 3D printing, laser cutting, CNC, or sheet metal workshop.

3DGabro is an attempt to build the interface, metadata, relational design model, searchable engineering-object ecosystem, and workflow for that future.

The long-term target is not merely conversational CAD. It is an engineering environment in which reusable component knowledge, validated product models, neighboring-part requirements, search, fitting, procurement, manufacturing, and project execution become different views of the same structured system.

---

## Project Philosophy

Traditional CAD asks:

> “Which tool do you want to use?”

3DGabro asks:

> “What are you trying to make?”

The system should help translate human intent into geometry, engineering metadata, manufacturing decisions, and useful technical files.

---

## Status

**Experimental / early prototype**

The project is currently in the conceptual and early prototyping phase.

Current focus:

* WebGL interaction prototype;
* shared action model;
* conversational CAD workflow;
* engineering metadata structure;
* assistant pointer concept;
* metadata-based 3D library design;
* scan-to-CAD research through 3DGabro CORE.

---

## License

This project is intended as an open-source research and prototyping effort.

License details will be defined as the repository structure becomes stable.

---

## 3DGabro

**Conversational CAD Operator.
Relational Engineering Graph.
Validated Component and Product Ecosystem.
Manufacturing-Aware 3D Design Testbed for Noepedia.**

---

## Scan to Engineering Drawing

> **Primary objective:** reconstruct the part's conceptual structure and possible construction recipe **before treating precise dimensions as the goal**. When a template is known it can guide measurements, pool evidence over repeated sections, reveal missing geometry, and parameterize a different-sized realization. See [GENERAL_3D_CONCEPTUAL_TEMPLATE.md](GENERAL_3D_CONCEPTUAL_TEMPLATE.md). This is an architectural goal, not a claim that universal recognition is already implemented.

Concept for turning a 3D scan into an editable CSG model and engineering drawing (voxel hierarchy, neural labelling, exact fitting, standards, questions where uncertain): [SCAN_TO_DRAWING.md](SCAN_TO_DRAWING.md). Concept only.

Working principles of the scan → drawing work — symmetry (what is equal is measured together), participation (how many points took part in each number), and the split between the algorithm, which computes and checks, and the LLM, which chooses the hypothesis — with first results on a scanned cast housing: [SCAN_PRINCIPLES.md](SCAN_PRINCIPLES.md). Draft 0.1, 20 November 2026.

The first working tools are the Scan room of the Snark editor (from Snark_31, [Snark-Editor/](Snark-Editor/README.md)): a scan is put on its own axes, cut into rows of sections and recognised into planes, edges and cylinders, and where an extrusion holds, the part is rebuilt as a profile pushed along an axis.

---

## Internal Standards

File formats and conventions shared by 3DGabro, the Cripp editor, the scan tools and the Gabro-CNC-Controller live in [standards/](standards/README.md).

First standard: **Snark** (`.snark`) — *mesh with meaning*. A Snark file is a plain OBJ mesh that also carries exact surfaces (plane, cylinder ⌀12…), section profiles, local features, edge rounding, patterns and the construction recipe. Any program opens it as a mesh; a Snark reader rebuilds the exact shape at whatever resolution it needs — coarse for the screen, fine for the machine. [standards/snark/SNARK.md](standards/snark/SNARK.md). Draft 0.1, partly implemented.

**Snark editor** — [Snark-Editor/](Snark-Editor/README.md): the first editor that writes and reads Snark. The working line is `Snark_editor_00 … 86` (one file per version, the newest `Snark_editor_86.html`); open it in the browser at https://gakelytemp-creator.github.io/3DGabro/Snark-Editor/latest/ (the site root shows the same file). From `Snark_editor_01` on it has a terminal of commands and a voice; from 65 on, standard fasteners (`PART.*`) and self-playing how-tos (`DEMO.*`). Its first version, `Snark_31.html`, is described below. A cube, a cylinder and a sphere whose edges are rounded by a spline, an arc or a chamfer; features on their faces and on the sphere (dome, dimple, boss, pocket, crater), repeated in a grid, a honeycomb or a circle, blended where they overlap, and going over the rounded edges; the file as text, the file in memory, the shape at any precision from 0.5 to 0.001 mm, an animation for showing, in which the features wander and cross each other, and a section view. The later versions also write STEP with exact surfaces and read STEP, OBJ, STL and LightWave files; Snark_18 adds a manipulator, objects and tools, Boolean operations whose two operands stay in the file with the result, and a slicer that works from those operands; Snark_31 adds a Scan room, which rebuilds a part from a noisy scan of it. One HTML file per version, with its source and tests.

---

## Manufacturing Path: 3DGabro → Gabro-CNC-Controller

3DGabro designs; the Gabro-CNC-Controller (a separate, proprietary project) executes.

~~~text
3DGabro model / engineering drawing
        ↓
plan / intent file (geometry, tolerances, tools, event rules)
        ↓
CNC compiler  ←  AISocket machine passport (kinematics, limits, tool magazine, parameter tables)
        ↓
precomputed stream for one specific machine
        ↓
real-time executor → machine
~~~

- The plan describes **intent** (geometry, tolerance, tool, event rules), not machine commands. It is machine-independent, like source code; the compiled stream is machine-specific, like a binary.
- G-code remains an accepted **input**, but it is not the execution format.
- A planned **engineering-drawing editor** in 3DGabro is a natural source of such plans.
- Manufacturing rules in 3DGabro and the machine passport's limits should eventually check against each other before a part is sent to a machine.

Status: design stage.

---

## Ecosystem Boundary: 3DGabro vs Noepedia

3DGabro owns the **engineering-design domain**: geometry, CAD operations, assemblies, mating constraints, manufacturing rules, constructive tests, search, fitting, drawings, and production-oriented artifacts.

Noepedia owns the **persistent epistemic machinery** that can preserve reusable engineering relations across projects: provenance, OPEN structures, relation networks, meta-objects, revision history, and task-relevant retrieval.

3DGabro should therefore expose engineering facts, constraints, test results, and unresolved requirements rather than recreating Noepedia's internal reasoning architecture.

~~~text
engineering scene / geometry / constraint
        ↓
3DGabro domain operations
        ↓
Noepedia transaction boundary
        ↓
reusable relational knowledge
        ↓
task-relevant engineering cut
        ↓
3DGabro
~~~

Noepedia's internal Daimonion multiplicity and parallel scheduling remain an implementation detail unless 3DGabro explicitly requests an audit trace.

> **3DGabro owns construction. Noepedia owns what becomes reusable knowledge from construction.**

### Scientific context for shared Noepedia mechanisms

Where this project touches Noepedia mechanisms such as reconstruction, prediction mismatch, active learning, meta-layers, decoupling, or model-based regulation, earlier scientific precedents and the differences from Noepedia are tracked centrally in [Noepedia — Scientific Context and References](https://github.com/gakelytemp-creator/Noepedia/blob/main/SCIENTIFIC_CONTEXT_AND_REFERENCES.md). This link is for historical and methodological context; it does not imply that those earlier works validate this domain project or Noepedia as a whole.

---

## Stable 3D Online Editor URL (Googuly product catalog)

The stable, version-independent launch URL is:

**https://gakelytemp-creator.github.io/3DGabro/3d_online_editor.html**

This lightweight HTML redirect currently forwards to **`Snark_relis_75.html`** (release 0.75). The Googuly Admin product **"3D Online Editor"** should store the stable URL above, **not** a versioned release filename. The editor's actual version can be displayed inside the editor itself.

**Publishing a new version:**
1. Keep the existing numbered release HTML file for rollback/history.
2. Upload the new release HTML file alongside it (for example, `Snark_relis_76.html`).
3. In `3d_online_editor.html`, update **all three** references to the release filename: the `TARGET` constant used for JavaScript redirect, the meta-refresh fallback, and the visible manual-open link. Do not change the stable file name or the Googuly catalog URL.
4. Test the stable URL in a private browser tab and confirm the expected release opens. GitHub Pages publishing may take a short time.

The previous `3d-editor.html` and `3d-online-editor.html` URLs are retained only as compatibility redirects to `3d_online_editor.html`. A future desktop editor will have its own separate distribution and identity.

The URL is the product's **launch alias**; it is not a version selector or an update system. Separate release files remain accessible directly.
