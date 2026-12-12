# 3DGabro — Phase 2 / მეორე ეტაპი

**Status:** working constitution and requirements inventory (2026-12-09). **Not** a release, architectural freeze, implemented feature list or promise that the capabilities below already work.

## Why the second phase exists

Phase 1 was deliberately exploratory: build, observe, fail, adjust, keep experiments. Phase 2 does **not** condemn or erase those experiments. It turns discoveries into an inspectable, contradiction-aware system of **requirements, boundaries, evidence and decisions** before any large-scale rewrite. Phase 3 will be a separately authorized, tested implementation and release.

**Core proposition:** The engineer knows the problem better than the application's menu structure. 3DGabro provides engineering instruments, asks only what is needed, finds existing solutions, explains evidence, and preserves the right to decline.

## Start here

1. [Constitution / კონსტიტუცია](CONSTITUTION.md) — enduring purpose, non-coercion, timely suggestions, public knowledge, private alternatives and technical truth.
2. [Requirements and interactions / მოთხოვნების ატლასი](REQUIREMENTS.md) — what we intend; each line explicitly remains a requirement, not functionality.
3. [Current repo audit and migration / აუდიტი და გადასვლის გეგმა](REPOSITORY_AUDIT_AND_MIGRATION.md) — what is real, what is old, what conflicts, what should change and in which order.
4. [Decision and evidence ledger](DECISIONS.md) — unresolved distinctions and tests before locking an architecture.

## Operational rules for collaborators and LLMs

- Do **not** interpret a demo, hypothetical scenario, document, reported result or requirement as verified production capability.
- Read the constitution before adding architecture, commands, products, recommendations or pricing.
- Separate **observed / reported / inferred / hypothesized** and **supported / contradicted / untested**; retain source, scope, assumptions and confidence.
- An LLM reformulates intention; **it does not independently certify engineering safety**. Tools verify dimensions, fit, loads and constraints within stated conditions.
- An item's presence in the public corpus is **not** authorization to recommend it. Recommendation needs request relevance and evidence specific to the intended use.
- Public/free workspace and private/paid deployment are policy goals, **not** descriptions of deployed infrastructure. Do not invent billing, account, cloud, voice or search implementations.
- No forced social engagement, unsolicited unrelated ads, manipulative interruption or pretending acceptance. Silence is a valid assistant action. User's refusal is final for that suggestion.
- Retain old experimental files and reproducible tests. Reorganize links and status before moving or deleting content. Preserve working GitHub Pages entrypoint until a tested replacement exists.
- Keep 3DGabro's product goals distinct from Noepedia hypotheses. 3DGabro is valuable as an engineering environment in its own right.
- Do not make the maintainer personally finance scale by default: browser/local computation first where possible, quota/compute safeguards, measured operational costs.

## Phase gates

| Phase | Objective | Not permitted to claim |
|---|---|---|
| 1 — exploration (historical) | Learn rapidly through sketches, code, experiments, numbered versions | Generality / universal validity |
| **2 — inventory and design (current)** | Collect needs; map responsibilities, contracts, risks, evidence, missing pieces; select experiments | Finished product / frozen format |
| 3 — implementation and release (future) | Execute bounded work packages; test, benchmark, validate, deploy | Safety or manufacturing assurance without scoped evidence |

The **inventory remains open**. Do not use the numbered organ names as final module boundaries.

## Relevant existing evidence

- [Conceptual geometry and questionnaires](../GENERAL_3D_CONCEPTUAL_TEMPLATE.md)
- [Scan architecture audit, including limitations](../experiments/SNARK_RESEARCH_STATE_AND_ARCHITECTURE_AUDIT_2026-12-03.md)
- [Structural index experiment](../indexing/brep_graph_wl/README.md)
- [Existing SNARK draft 0.1](../standards/snark/SNARK.md)
- [Working editor and command log](../Snark-Editor/README.md)
- [Live demo entrypoint](../index.html)

These are evidence and historical context, **not** implementation mandates.

## Complete direction inventory (working)

- [All product/research directions](DIRECTIONS.md) — workspaces, 2D/3D, scanning, simulation, sheet metal, shop, manufacture, commons, site, assistant and Concept Lab.
- [Concept Lab — იდეების ლაბორატორია](CONCEPT_LAB.md) — deliberately small first seed: an editable/copyable conceptual research prompt for the user's own AI; optional return of results. No native reasoning engine or Noepedia dependency is claimed.

**Current baseline reminder (2026-12-12):** `main` has advanced to `Snark_editor_86.html`; the existing historical audit below is dated 2026-12-09 and references v81. Refresh its full implementation/test inventory before treating it as current.
