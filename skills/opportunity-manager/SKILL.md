---
name: opportunity-manager
description: Build and maintain a persistent role-level job pool, verify official opportunities and deadlines, classify Dream/Core/Safety targets, apply hard eligibility gates, score roles with user-controlled weights and evidence confidence, balance the application portfolio, and prioritize next actions. Use for job discovery, role comparison, deadline planning, application portfolio gaps, or deciding what to apply to next.
---

# Opportunity Manager

Manage one record per role or requisition and explain why each opportunity should or should not be prioritized.

## Required context

1. Resolve the Career OS runtime.
2. Read [../career-os/references/data-contract.md](../career-os/references/data-contract.md).
3. Read [references/opportunity-scoring.md](references/opportunity-scoring.md) before scoring or ranking.
4. Resolve the user's strategy profile and designated resume versions. Ask only for missing constraints that materially change eligibility or ranking.

## Workflow

1. Discover or receive a role.
2. Verify employer identity, official URL, requisition, location, graduation eligibility, opening status, deadline, and evidence date.
3. Upsert the role with `../../scripts/career_os.py upsert-opportunity`.
4. Apply hard eligibility as `pass`, `fail`, or `review_required` before scoring.
5. Score only supported dimensions with evidence and confidence. Missing dimensions remain missing rather than receiving neutral invented values.
6. Present component scores, overall score, confidence score, decisive evidence, and gaps.
7. Classify the opportunity as Dream, Core, Safety, Applied, Archived, or Unclassified only when the user's strategy supports that label.
8. Rebalance by role family, industry, location, deadline, and recruiting stage relative to the user's target portfolio.
9. Ask for role selection before starting an application.

## Commands

```text
python3 ../../scripts/career_os.py upsert-opportunity RUNTIME_DIR --company COMPANY --role ROLE ...
python3 ../../scripts/career_os.py score-opportunity RUNTIME_DIR OPPORTUNITY_ID --components JSON
python3 ../../scripts/career_os.py dashboard RUNTIME_DIR
```

Use `@path.json` instead of inline JSON for large component payloads.

## Ranking rules

- Rank eligibility first, then user-weighted opportunity score, then confidence and deadline.
- Do not hide a high-score/low-confidence conflict.
- Do not call an unverified or stale role open.
- Do not recommend application volume for its own sake.
- Treat portfolio warnings as deviations from the user's chosen target mix, not universal sector quotas.

## Output

Return a compact ranked view with employer, role, deadline, bucket, eligibility, score, confidence, decisive reasons, evidence date, and recommended next action.
