# Opportunity scoring

## Score structure

Apply hard eligibility before any score. Use a 0–5 scale only for dimensions that have evidence:

- `resume_fit`
- `growth`
- `business_ownership`
- `business_exposure`
- `exit_opportunities`
- `ai_resilience`
- `location_fit`
- `preference_fit`
- `timing`

Each component must contain:

```json
{
  "value": 4,
  "confidence": "inference",
  "evidence": "Reason or source supporting this value"
}
```

Keep the weighted score and confidence score separate. A score is a preference model, not a prediction of career success or application probability.

## Defaults and overrides

Default weights emphasize resume fit, growth, ownership, and business exposure. Replace them with the user's approved strategy weights when available. Do not silently change weights to justify a preferred result.

## Uncertain dimensions

Treat AI resilience, exit opportunities, competition, and work-life balance cautiously. Prefer qualitative ranges and scenario discussion when evidence is weak. Competition belongs in application-cost analysis rather than intrinsic opportunity quality unless the user explicitly wants it weighted.

## Explanation requirement

Every recommendation must state:

- hard eligibility result;
- top positive drivers;
- largest gaps or risks;
- evidence confidence;
- what new information could change the ranking.
