---
name: elakar-plan
description: Plan a substantial Elakar Technician feature or update its implementation plan using the existing project and product decisions. Use for feature planning and scope clarification; routine small edits do not need this workflow.
---

# Plan an Elakar Technician feature

Produce a practical plan grounded in the repository and the user's chosen outcome. Planning alone edits documentation, not application code. If the user also requests implementation, complete the useful planning work and continue within that authorization; this skill adds no approval gate.

## Gather relevant context

Locate the project root containing AGENTS.md, package.json, and docs. Resolve the paths below from that root, regardless of the working directory.

- Read AGENTS.md and docs/current-plan.md.
- Read relevant parts of docs/product.md and docs/architecture.md.
- Inspect affected routes, shared UI, state, translations, data, and package scripts before describing existing behavior.

Mechanic listings, sign-in, badges, and payments currently include prototype behavior. Verify what the feature needs to replace. Preserve established Bengali/English patterns and follow the required versioned Expo documentation before code work.

## Resolve decisions

Distinguish observed implementation, explicit user decisions, recommendations, and unanswered questions. Background documents and earlier examples do not select product scope. The user's current instruction takes precedence over an earlier recommendation.

Ask concise questions when the answer changes behavior, architecture, cost, or delivery scope. Use small batches for broad planning discussions and progress on independent documentation. Record user answers in the product brief's decision queue; leave unanswered choices open.

## Write the plan

Update docs/current-plan.md for the requested feature. Preserve unrelated active work; retain a concise completion record or archive a completed plan before replacing it.

Include the details this feature needs:

- User outcome and the smallest complete flow that achieves it.
- Scope, meaningful exclusions, and remaining decisions.
- Affected files/modules and changes to data, APIs, permissions, or UI states where applicable.
- Observable acceptance criteria and appropriate verification commands or device checks.
- A short implementation checklist and relevant rollout or recovery considerations.

Reuse existing patterns. Tie any proposed dependency, service, or architectural layer to a concrete requirement. Do not turn a proposal into accepted architecture.

## Finish and maintain

Check plan links and consistency with the product brief and architecture note. List checks actually performed; do not mark planned tests as passed. State remaining questions and the next concrete action. Update affected documents when a decision is confirmed or implementation changes the recorded behavior.
