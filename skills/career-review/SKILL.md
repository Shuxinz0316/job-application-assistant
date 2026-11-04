---
name: career-review
description: Generate Career OS dashboards, deadline views, recruiting funnels, portfolio-balance checks, conversion metrics, weekly reviews, and prioritized next actions from append-only application history. Use when the user asks what was accomplished, what is overdue, where the pipeline is weak, what deadlines are next, how interview or offer conversion is changing, or wants a weekly recruiting review.
---

# Career Review

Turn recruiting history into a compact operating review. Prefer actionable signals over decorative statistics.

## Required context

1. Resolve and validate the Career OS runtime.
2. Read [references/review-metrics.md](references/review-metrics.md).
3. Use append-only events for weekly changes and current summary tables for present state.
4. Compare portfolio mix against the user's approved targets.

## Workflow

1. Validate the runtime and surface integrity warnings.
2. Generate current application and recruiting-stage counts.
3. List verified deadlines in the next 14 days and overdue next actions.
4. Compare submitted role mix with the target portfolio.
5. Calculate conversion only when the denominator is clear; show counts beside rates.
6. Summarize this week's events and next actions.
7. Recommend a small number of actions tied to deadlines, pipeline gaps, interviews, or offers.
8. When at least two role families have enough mature outcomes, offer to run `$career-learning`; do not present a small-sample rate as an allocation decision.
9. When the user wants a visual workbook, use spreadsheet tooling to render the structured dashboard data while keeping the compact Timeline separate.

## Commands

```text
python3 ../../scripts/career_os.py validate RUNTIME_DIR
python3 ../../scripts/career_os.py dashboard RUNTIME_DIR --output dashboard.json
python3 ../../scripts/career_os.py portfolio-analysis RUNTIME_DIR
python3 ../../scripts/career_os.py learn-strategy RUNTIME_DIR
python3 ../../scripts/career_os.py weekly-review RUNTIME_DIR --output weekly-review.md
python3 ../../scripts/career_os.py export-timeline RUNTIME_DIR timeline.csv
```

## Output

Return accomplishments, current funnel, portfolio gaps, upcoming deadlines, blockers, and the top next actions. Avoid overstating rates from small samples.
