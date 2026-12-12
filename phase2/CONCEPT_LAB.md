# Googuly Concept Lab — იდეების ლაბორატორია

**Status:** Phase-2 direction / first-seed proposal, 2026-12-12. **Not** an implemented AI product or a claim that Noepedia is ready. Names: customer-facing **Googuly / Googuly 3D** (proposed brand), current repository/project **3DGabro**, engineering representation **SNARK**. Branding migration remains an open decision.

## Why this direction exists

An experienced engineer often needs more than basic advice. A generic assistant that immediately explains elementary steps, asks ritual questionnaires or produces the first apparent answer may not improve conceptual reasoning. The intended Concept Lab should help the engineer explore **what the problem actually is, what is assumed, what is known, what contradicts what, and which different solution principles are possible**, without imposing a methodology or pretending to be a mature cognitive engine.

The direction should be born as a **seed**, learn from real use and develop only if valuable. Noepedia might assist eventually, but **Noepedia is not presently a dependency**. Do not implement a fake Noepedia layer.

## First release — small, real, optional

Present a visible **Concept Lab / იდეების ლაბორატორია** entry in the workspace/directions list. In this initial release, it is a lightweight **prompt handoff**:

1. Explain succinctly that the user can explore an idea with **their own AI assistant** (ChatGPT, Claude, Gemini, local model, other tool). Avoid promising a native reasoning system.
2. Supply a well-crafted, **editable and copyable** starter prompt, locally translatable to site language.
3. Let the user add their own **problem statement**, optionally project context, explicit facts/assumptions and constraints. Do not force fields or questionnaires.
4. One button copies a combined prompt including the user's text, without requiring an account or recording the idea on a server.
5. Offer optional links to external AI services, clearly indicating that another provider's privacy and terms apply. Do **not** transmit the user's idea to an external AI without their deliberate action.
6. The user can optionally **paste or import the resulting discussion/summary back** into their own project as a conceptual note, retaining source/model/date if provided and marking claims as unverified until checked.
7. The entire tool can operate client-side for the first version: no API key, hosted LLM, inference bills or Noepedia backend required.

**Avoid:** mandatory registration, coerced sharing, marketing, automated external posting, hallucinated research citations, a universal format prematurely prescribed.

## Starter prompt (Georgian default)

> შენ ხარ ჩემი კონცეპტუალური საინჟინრო კვლევის თანამოსაუბრე. მე წარმოგიდგენ ამოცანას ან იდეას. ნუ დაიწყებ ტრივიალური რჩევებით, კოდის წერით ან დაუყოვნებლივ პირველი გადაწყვეტის შეთავაზებით. ჯერ მოკლედ გადააფორმულირე ჩემი რეალური განზრახვა; განასხვავე ფაქტები, ვარაუდები, უცნობები და მოთხოვნები. გამიჯნე ფუნქცია ჩემი თავდაპირველი კონსტრუქციული წარმოდგენისგან. მოძებნე მნიშვნელოვანი წინააღმდეგობები, ფარული დაშვებები და ისეთი ალტერნატიული პრინციპები, რომელთაც შეუძლიათ თვით პრობლემის გამარტივება ან გაუქმება. საჭიროებისამებრ გამოიყენე TRIZ, ფუნქციური ანალიზი, მორფოლოგიური ანალიზი, C–K ან სისტემური მოდელირება, მაგრამ არ მაიძულო ფორმების შევსება. ნუ აცხადებ ჰიპოთეზას დადასტურებულად; მოითხოვე მტკიცებულება იქ, სადაც ამას რეალურად აქვს აზრი. დამისვი მხოლოდ მნიშვნელოვანი კითხვა. შემომთავაზე არატრივიალური კონცეფციები, შესამოწმებელი ვარაუდები და შესაძლო ექსპერიმენტები. ჩემი უარი მიიღე; შემიძლია საუბარი გავაჩერო ან სხვა გზით წავიდე. ბოლოს, სურვილის შემთხვევაში, მომეცი მოკლე შედეგი: ამოცანა, ალტერნატივები, წინააღმდეგობები, უცნობები, შემდეგი მნიშვნელოვანი შემოწმება.
>
> ჩემი ამოცანაა: [აქ ჩაწერე]

This is a **conversation initializer**, not a reasoning algorithm or formal verification system. Translate/adapt without changing the underlying non-coercive principles.

## A possible later research path — NOT a v1 commitment

- Optional task cards: problem / function / constraints / candidate concepts / evidence / unknowns / contradicting observations.
- Manual or model-assisted relationship maps; comparisons without false numerical scores.
- Return links from concept cards to 2D/3D, scan, simulation, standards catalog, procurement and manufacturing; results return to the originating concept.
- Evaluate which prompt styles or conceptual methods produce **new testable insight** rather than longer explanations.
- Potential integration with Noepedia **only after** its interfaces, capability and trustworthiness have been demonstrated independently.

## First use case: build the Googuly website without a local server

**Stated problem:** “I want to host the new website on my existing Plesk hosting, dislike configuring a local server, and fear slow and fragile on-host changes.”

**Conceptual reframing:** reduce the **time and risk of the idea → code → visible verification → publication cycle**, rather than presuppose local/server technologies.

**Candidate routes:** local server; edit directly on shared hosting; Git-assisted deployment; isolated test area at the same host; visual review with an agent. A practical concept might combine version control + automatic staging deployment + explicit live promotion. This is an **unverified option** until host access, supported protocols, backups and rollback are examined.

**What this example teaches about the Lab:** merely listing obvious hosting options may be too elementary for an experienced engineer. The valuable output might instead be identifying a hidden problem (human-agent visual correction loop), an overlooked limitation, a contradiction in the initial task, or an experiment that resolves major uncertainty. The assistant should be comfortable saying when no useful new insight was produced.

## Evaluation questions

1. Do users find nontrivial insights rather than basic restatements?
2. Can users change/decline methods without friction?
3. Can results be saved *voluntarily* with source and uncertainty?
4. Is the tool usable without an internal AI key and without sending data invisibly?
5. Does it feed coherent requirements back to project work instead of generating bureaucratic text?

## Related work and boundaries

- [Requirements](REQUIREMENTS.md): conceptual-intent requirements, external-AI handoff and user return.
- [Constitution](CONSTITUTION.md): evidence, topical help, silence and refusal.
- [Directions map](DIRECTIONS.md): Concept Lab is a **conceptual direction**, not automatically a separate backend or obligatory phase before CAD.
- [Conceptual geometry templates](../GENERAL_3D_CONCEPTUAL_TEMPLATE.md): part-specific construction/evidence research, distinct from generic conceptual reasoning.
- [Repository audit](REPOSITORY_AUDIT_AND_MIGRATION.md): implementation stages and evidence checks.
