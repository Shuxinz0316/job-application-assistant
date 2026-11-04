# Portal application practices

Read this reference before registration, profile completion, attachment upload, or application-form work.

## Contents

- [Language and field semantics](#language-and-field-semantics)
- [Verified prefill](#verified-prefill)
- [User corrections and provenance](#user-corrections-and-provenance)
- [Attachments](#attachments)
- [Client-side inconsistencies](#client-side-inconsistencies)
- [Review and submission](#review-and-submission)
- [Post-submission optional pages](#post-submission-optional-pages)

## Language and field semantics

- Match the portal language. Use English field values on an English portal unless the field explicitly asks for another language.
- Preserve official English employer names and job titles when they are the portal's canonical values.
- Treat residence country, mailing country, mailing address, citizenship, and work authorization as separate concepts. Never copy one into another merely because the countries differ.
- Map degrees to their exact user-approved meaning. Do not collapse Bachelor of Economics into a generic Bachelor of Arts or Bachelor of Science.
- Treat current work authorization and future sponsorship or support as different questions for every geography.
- When a site supports only a month for availability, enter the approved month and note the site's loss of day precision in the review.

## Verified prefill

Before telling the user that a registration or profile page is ready:

1. Fill all approved, non-secret values visible on the page.
2. Read the current visible values back from the live page.
3. Check required blanks, validation messages, and select/radio state.
4. Report only fields that remain for the user, such as passwords, one-time codes, CAPTCHA, or genuinely missing answers.

Do not treat a successful typing action as proof that the value persisted. Re-inspect after navigation, save, or validation.

## User corrections and provenance

- A user's explicit correction overrides resume parsing for the current application. Record the correction in the ephemeral candidate snapshot with user provenance.
- Preserve exact employment start and end dates supplied by the user.
- Omit an experience the user instructs not to disclose, even when it appears on another resume version.
- When the user edits a field directly and reports the corrected value, treat that reported value as canonical for the current company session and verify it on the next review page when visible.
- Do not persist corrections containing sensitive, demographic, family, address, work-authorization, or compliance data in the timeline.

## Attachments

- Use the designated resume variant and verify the filename shown by the portal.
- Before uploading a locally discovered transcript, certificate, or other attachment that the user did not designate, disclose its exact source path and purpose and obtain explicit upload approval.
- If combining approved PDFs, preserve the originals, put the combined output in the designated campaign folder, verify page count and legibility, and show the final filename before upload.
- Never imply that the user supplied a file in the current request when it was discovered elsewhere.

## Client-side inconsistencies

When a displayed total, enabled state, or validation indicator conflicts with the entered values:

1. Re-read the live field values.
2. Perform at most one normal reversible save or reload when the portal supports it.
3. Use server acceptance after Continue or Save as stronger evidence than a stale client-side display.
4. If the server rejects the page or the state remains ambiguous, stop and report the conflict instead of repeatedly clicking or changing correct values.

Do not use repeated navigation, duplicate tabs, or duplicate applications to work around a visual bug.

## Review and submission

On the final review page:

- Confirm employer, role, requisition or stable job URL, and base locations.
- Expand all available review sections without editing.
- Verify location allocations, work-authorization and future-support answers, education values, attachment filenames, declarations, and visible validation errors.
- Compare the displayed values with the approved candidate snapshot and the user's direct corrections.
- Summarize the check compactly, with sensitive answers masked or described only as user-confirmed.
- Obtain fresh role-specific final confirmation after the review.
- Click Submit exactly once, then switch to read-only verification.
- Accept only an official success page, receipt, application record, or the user's direct success report as evidence under the main skill's verification rules.

## Post-submission optional pages

Treat diversity, affinity-network, talent-community, marketing, and similar interest pages shown after an official submission success message as separate voluntary actions.

- Do not select, save, or skip voluntary interests on the user's behalf without an explicit request.
- Do not mistake an optional post-submission page for an incomplete application when the site already confirms submission.
- Record the application as submitted first; mention the optional page only if the user needs to decide whether to complete it.
