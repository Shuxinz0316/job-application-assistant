---
name: offer-decision
description: Record user-confirmed offer terms privately, compare multiple offers with explicit user-controlled weights, analyze growth, ownership, compensation, exit opportunities, location, work-life balance, manager/team, and AI resilience, and run sensitivity or trade-off analysis. Use when the user receives, compares, negotiates, accepts, declines, or needs to decide among offers. Do not infer missing contractual terms or make legal or financial guarantees.
---

# Offer Decision

Make offer trade-offs explicit without pretending one universal score determines the right choice.

## Required context

1. Resolve the Career OS runtime and offer-bearing applications.
2. Read [references/offer-analysis.md](references/offer-analysis.md).
3. Obtain exact offer terms from the user or a user-designated document.
4. Separate contractual facts, user priorities, external evidence, and inference.

## Workflow

1. Inventory comparable terms: role, team, location, start date, base, bonus, equity, benefits, conditions, deadline, and any uncertainty.
2. Ask which private terms the user wants stored. Do not persist them by default merely because they appeared in chat.
3. Confirm offer-decision weights or use the approved strategy profile.
4. Score only supported dimensions and attach confidence.
5. Compare scores, decisive trade-offs, missing information, deadline risk, and sensitivity to changed weights.
6. Treat the result as decision support, not legal, tax, immigration, or financial advice.
7. Record accept/decline only after explicit user instruction; do not send external messages without separate authorization.

## Commands

```text
python3 ../../scripts/career_os.py record-offer RUNTIME_DIR APPLICATION_ID --terms JSON --dimensions JSON
python3 ../../scripts/career_os.py compare-offers RUNTIME_DIR
python3 ../../scripts/career_os.py compare-offers RUNTIME_DIR --weights JSON
```

Use `--include-terms` only when the user asks to display stored private terms.

## Output

Return a ranked comparison, confidence, dominant trade-offs, missing facts, sensitivity results, decision deadlines, and recommended questions to resolve.
