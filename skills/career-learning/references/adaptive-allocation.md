# Adaptive allocation method

## Purpose

Use application outcomes to update where the user explores next while resisting small-sample noise and self-reinforcing recommendations. The output is always a proposal; only the user can approve a strategy change.

## Cohort maturity

Include only verified submitted applications. Treat OA, interview rounds, HR, offer, rejection, and archive as mature immediately. Treat an application still at `applied` as mature only after the observation window, which defaults to 14 days. Exclude withdrawals.

Assign stage values for a compact progress signal:

```text
applied=0.00, oa=0.35, interview_1=0.65, interview_2=0.80,
hr=0.90, offer=1.00, rejected=0.00, archived=0.00
```

These values measure recruiting progress, not candidate worth or job quality.

## Noise controls

- Default minimum: 3 mature observations per role family.
- Shrink each group score toward the overall mature-cohort mean with a prior strength of 3.
- Require at least two approved target role families with enough data before shifting allocation.
- Clamp performance multipliers to 0.75–1.25.
- Cap each review's absolute weight shift at 0.10.
- Do not reduce an existing lane below the smaller of its current share and the 0.10 exploration floor.
- Normalize proposed weights to sum to 1.

## Interpretation

Compare role-family outcomes and resume-version outcomes separately. A resume may appear stronger because it was used for less selective employers or better-matched roles. A role family may convert better because its applications were earlier, more numerous, or concentrated in a different company tier. Report these as possible confounders.

Use the proposal alongside preferences, hard eligibility, long-term goals, compensation, and work-style fit. Never use protected traits or demographic data.

## Applying a proposal

Show exact baseline and proposed weights. Ask the user to approve the change. Only then use `set-strategy`; otherwise leave the stored target portfolio unchanged. After approval, use `portfolio-analysis` to translate the new mix into near-term application priorities.
