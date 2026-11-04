# Privacy and evidence rules

## Persistent data boundary

Persist only what the user has designated for the private Career OS runtime. Never write credentials, authentication material, cookies, session identifiers, government identifiers, demographic answers, family data, signatures, or voluntary compliance answers.

Resume registration is opt-in and stores file location, hash, role tags, and metadata rather than extracted resume text. Recommend a version automatically, but require the user to designate or confirm the exact file before an external upload.

Offer terms and interview reflections are private user data. Store them only after the user asks to record them. Do not reproduce them in general examples, plugin assets, logs, or public company intelligence.

## Evidence labels

Use these confidence labels for scored components:

- `official`: current employer or official regulatory evidence;
- `user_confirmed`: information directly confirmed by the user;
- `corroborated`: consistent evidence from multiple credible sources;
- `historical`: dated evidence that may no longer be current;
- `inference`: reasoned judgment rather than a direct fact;
- `unknown`: insufficient evidence.

Never present `inference`, `historical`, or `unknown` as a current fact. Show component confidence separately from the opportunity or offer score.

## Recommendation safety

- Exclude protected traits and demographic data from ranking.
- Apply hard eligibility gates before preference scoring.
- Explain each recommendation with component scores and evidence.
- Treat AI resilience, competition, growth, exit opportunities, and work-life balance as uncertain unless supported.
- Let user priorities control weights; do not impose a universal definition of the best career.
