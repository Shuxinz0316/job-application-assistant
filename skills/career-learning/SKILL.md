---
name: career-learning
description: Learn from a user's recorded application outcomes to compare role-family and resume-version performance, detect enough evidence for strategy adjustment, and propose bounded changes to future application weights without changing strategy automatically. Use when the user asks Career OS to learn from OA, interview, rejection, or offer progress; increase or decrease emphasis on product, data, consulting, or another role family; identify which resume version converts better; or adapt future recommendations from recruiting results.
---

# Career Learning

Turn recruiting outcomes into cautious strategy experiments. Treat observed conversion as evidence, not destiny.

## Required context

1. Resolve and validate the Career OS runtime.
2. Read [references/adaptive-allocation.md](references/adaptive-allocation.md) before interpreting a proposal.
3. Confirm the approved target portfolio exists in `strategy_profile`.
4. Use only submitted applications and recorded recruiting stages. Never use protected traits or demographic data.

## Workflow

1. Run `learn-strategy` to calculate mature cohorts by role family and resume version.
2. Show counts beside every score. Separate pending, mature, and excluded observations.
3. Explain confounders such as company selectivity, timing, role mix, and resume version.
4. If samples are insufficient or fewer than two target role families are comparable, keep current weights and recommend the next evidence-gathering experiment.
5. If evidence is sufficient, present baseline and proposed weights, the absolute change for each role family, and the guardrails applied.
6. Ask for explicit approval before changing the target portfolio.
7. Only after approval, call `set-strategy` with the exact proposed weights. Do not silently apply or repeatedly compound a proposal.
8. Re-run portfolio analysis so future recommendations reflect the approved mix.

## Commands

```text
python3 ../../scripts/career_os.py learn-strategy RUNTIME_DIR
python3 ../../scripts/career_os.py learn-strategy RUNTIME_DIR --min-sample 3 --observation-days 14 --max-shift 0.10 --exploration-floor 0.10
python3 ../../scripts/career_os.py set-strategy RUNTIME_DIR --target-portfolio PROPOSED_JSON
python3 ../../scripts/career_os.py portfolio-analysis RUNTIME_DIR
```

## Decision rules

- Do not infer success from application volume alone.
- Do not count a recent unanswered application as failure; default to a 14-day observation window.
- Count OA, interview, rejection, archive, and offer outcomes immediately because they contain a signal.
- Exclude withdrawals from performance scoring.
- Require at least three mature observations per role family by default.
- Use Bayesian shrinkage toward the overall cohort, cap any multiplier at 0.75–1.25, preserve an exploration floor, and limit one review to a 10 percentage-point shift.
- Treat resume-version comparisons as descriptive because role and employer mix may differ.
- Preserve user preferences, hard constraints, and long-term goals even when short-term conversion favors another lane.

## Output

Return cohort size, role-family evidence, resume-version evidence, baseline weights, proposed weights, warnings, limitations, and a clear statement that no strategy changed without approval.
