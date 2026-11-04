---
name: career-os
description: Orchestrate a user's complete recruiting lifecycle across career strategy, role-level opportunity discovery and prioritization, resume version selection, safe applications, interviews, offers, dashboards, and weekly reviews. Use when the user asks what to pursue next, wants a cross-stage recruiting review, needs several Career OS modules coordinated, or wants to initialize or validate a persistent local Career OS workspace.
---

# Career OS

Coordinate specialized Career OS skills around one user-designated local runtime. Optimize decisions before automation and keep every recommendation explainable.

## Core rules

- Treat the user-designated Career OS runtime as the source of truth. Initialize it with `../../scripts/career_os.py init RUNTIME_DIR` when absent.
- Read [references/data-contract.md](references/data-contract.md) before changing runtime data.
- Read [references/privacy-and-evidence.md](references/privacy-and-evidence.md) before persisting candidate, interview, or offer data.
- Route focused tasks to the narrowest skill: `$career-strategy`, `$career-learning`, `$opportunity-manager`, `$job-application-assistant`, `$interview-prep`, `$offer-decision`, or `$career-review`.
- Use `$career-os` itself when the request spans modules or asks for priorities across the lifecycle.
- Preserve the compact user timeline as a generated view. Do not use it as the only analytical database.
- Never persist credentials, one-time codes, cookies, government identifiers, demographic answers, family data, or browser session state.
- Separate facts, user preferences, and model inferences. Record evidence and confidence for scored external claims.

## Routing workflow

1. Resolve the runtime folder and initialize or validate it.
2. Inspect the current strategy, opportunities, applications, events, interviews, and offers needed for the request.
3. Identify the lifecycle bottleneck:
   - unclear targets -> career strategy;
   - weak or stale pipeline -> opportunity management;
   - selected role ready for application -> application assistant;
   - upcoming or completed interview -> interview preparation;
   - one or more offers -> offer decision;
   - enough recorded outcomes to revise role priorities -> career learning;
   - cross-stage progress or cadence -> career review.
4. Complete only the requested module actions and update the shared runtime.
5. Return the current decision, evidence, uncertainty, and next action.

## Cross-module state

Maintain two independent axes for each application:

- `application_status`: operational progress from draft through verified submission;
- `recruiting_stage`: employer process progress from applied through OA, interviews, offer, rejection, or archive.

Never move a verified submitted application back to a draft state. Continue post-submission progress only through `recruiting_stage` and append-only events.

## Commands

Use the deterministic local engine for state changes:

```text
python3 ../../scripts/career_os.py init RUNTIME_DIR
python3 ../../scripts/career_os.py dashboard RUNTIME_DIR
python3 ../../scripts/career_os.py weekly-review RUNTIME_DIR
python3 ../../scripts/career_os.py validate RUNTIME_DIR
```

Run `validate` after multi-record changes or before reporting a migration complete.

## Completion

Report:

- the module or lifecycle stage handled;
- the decision or data change;
- the evidence and important uncertainty;
- the next user action;
- the runtime path, without exposing sensitive contents.
