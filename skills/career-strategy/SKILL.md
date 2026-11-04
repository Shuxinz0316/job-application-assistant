---
name: career-strategy
description: Turn a resume, preferences, constraints, and career hypotheses into an explicit target-role portfolio, Dream/Core/Safety strategy, application cadence, user-controlled opportunity and offer weights, and resume-version routing rules. Use when the user is unsure what careers to pursue, wants to compare career paths, define autumn-recruiting priorities, adjust application balance, or choose which resume version best fits a role.
---

# Career Strategy

Create an explicit, revisable decision policy before recommending applications.

## Required context

1. Resolve or initialize the Career OS runtime.
2. Read [references/strategy-profile.md](references/strategy-profile.md).
3. Read [../career-os/references/privacy-and-evidence.md](../career-os/references/privacy-and-evidence.md).
4. Use only the user-designated resume versions and user-confirmed preferences.

## Workflow

1. Extract job-relevant strengths, demonstrated experiences, skill gaps, degree and graduation constraints from the designated resume.
2. Ask a compact strategy intake covering target role families, exclusions, locations, relocation/travel, employment type, risk tolerance, preferred work style, and long-term priorities.
3. Separate hard constraints from soft preferences and unresolved hypotheses.
4. Propose a target portfolio with shares that sum to 1. Explain why each lane exists and what evidence would invalidate it.
5. Propose opportunity and offer weights. Show changes before saving them.
6. Save only after user approval with `set-strategy`.
7. Register resume versions only after the user designates their files. Tag each version by role family and language.
8. Recommend, but never silently upload, a registered resume version for a selected role.
9. Run portfolio analysis after material application-stage changes and describe only meaningful deviations.
10. When enough outcomes exist, use `$career-learning` as a performance signal. Show its bounded proposal and require approval before saving revised target weights.

## Commands

```text
python3 ../../scripts/career_os.py set-strategy RUNTIME_DIR --target-portfolio JSON --preferences JSON --constraints JSON
python3 ../../scripts/career_os.py register-resume RUNTIME_DIR FILE --name NAME --role-family FAMILY
python3 ../../scripts/career_os.py recommend-resume RUNTIME_DIR --role-family FAMILY --language LANGUAGE
python3 ../../scripts/career_os.py portfolio-analysis RUNTIME_DIR
```

## Decision rules

- Do not optimize solely for application count, prestige, or a universal sector mix.
- Keep exploration lanes when evidence is genuinely incomplete.
- Do not let short-term conversion automatically override preferences, hard constraints, or long-term goals.
- Treat strategy as versioned judgment that the user can revise, not a permanent personality label.
- Do not use protected traits or demographic information.
- Before an external application upload, require exact resume-file confirmation even when one version ranks first.

## Output

Return target lanes, rationale, hard constraints, weights, portfolio gaps, assumptions, and the next experiment or application action.
