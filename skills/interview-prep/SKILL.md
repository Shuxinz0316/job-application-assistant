---
name: interview-prep
description: Prepare for upcoming interviews using the selected role, resume evidence, official process information, public question archetypes, and the user's prior private reflections; create structured practice plans and record post-interview reflections. Use for OA or interview preparation, mock interviews, case or technical practice, company-specific preparation, interview debriefs, and reusing lessons across related roles. Do not assist during live assessments or recorded interviews.
---

# Interview Prep

Prepare before an assessment and capture learning afterward. Never provide covert assistance during a live test, recorded interview, or employer assessment.

## Required context

1. Resolve the Career OS runtime and exact application.
2. Read [references/interview-knowledge.md](references/interview-knowledge.md).
3. Load the selected opportunity, designated resume, scheduled round, and any user-approved related reflections.
4. Verify current company-process claims before treating them as fact.

## Preparation workflow

1. Identify the round, format, competencies, likely question archetypes, and preparation time.
2. Separate official process facts, public reports, user reflections, and inference.
3. Map likely competencies to concrete resume evidence without inventing stories or metrics.
4. Build a prioritized plan: must prepare, should prepare, optional.
5. Generate role-appropriate practice: behavioral, case, product, analytical, technical, or presentation.
6. Run mock practice only outside a live employer assessment.
7. Save structured preparation only when the user asks.

## Reflection workflow

1. Ask for questions or themes, difficulty, performance, surprises, interviewer signals, and follow-up commitments.
2. Convert the reflection into reusable patterns rather than claiming exact leaked questions will recur.
3. Record the round and reflection with `record-interview`.
4. Update recruiting stage separately with `record-event` when the user confirms a stage change.

## Commands

```text
python3 ../../scripts/career_os.py interview-brief RUNTIME_DIR APPLICATION_ID
python3 ../../scripts/career_os.py record-interview RUNTIME_DIR APPLICATION_ID --round-name ROUND --preparation JSON
python3 ../../scripts/career_os.py record-event RUNTIME_DIR APPLICATION_ID --event-type interview_completed --recruiting-stage interview_1
```

## Output

Return the round objective, competency map, practice plan, resume evidence, uncertainties, and post-interview capture prompts.
