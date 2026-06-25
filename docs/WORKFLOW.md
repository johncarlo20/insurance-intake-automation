# Workflow walkthrough

End-to-end, what happens when a lead submits the intake form.

## 1. Submission (Jotform)

The form uses **conditional branching**: a lead picks a line of business first, and Jotform shows only the questions relevant to that line. An auto applicant never sees life-insurance medical questions. This alone cuts completion time and bad data.

On submit, Jotform fires a webhook to n8n with the full payload plus a shared-secret header.

## 2. Verify + parse

n8n verifies the `x-jotform-secret` header, then hands the payload to the pipeline:

- `parseSubmission()` normalizes Jotform's opaque field keys into a typed `Submission`.
- `validateSubmission()` rejects bad email/state/DOB before anything touches the CRM.

## 3. Branch + classify (the core)

`classifyApplicant()` evaluates the declarative rules in `config/branching-rules.json`:

- **State eligibility** is a hard gate per line (e.g. auto not serviced in AK/HI).
- **Risk tier** starts at `standard` and escalates as rules match (young driver -> elevated; two at-fault accidents or a DUI -> high; ineligible state -> decline).
- **Queue** is chosen by line of business (auto-team, property-team, ...).
- **Follow-up window** tightens as risk rises (standard 3 days, high 1 day).

Every decision is recorded in `reasons[]`, so the CRM record explains *why* an applicant landed where they did. No black box.

## 4. Map + upsert (CRM)

`mapToCrm()` turns the submission + classification into a CRM contact and deal using `config/crm-field-map.json`. The adapter (`HubSpotAdapter`, swappable) upserts by email so a returning lead updates their record instead of creating a duplicate.

## 5. Route + follow-up

The n8n **Switch** node routes `decline` / `high` / standard down different paths (e.g. high-risk pings an underwriter in Slack; decline sends a polite templated email). A follow-up reminder is scheduled using the computed window.

## 6. Respond

n8n returns `{ ok: true }` so the applicant sees a success screen.

## The time saving

Steps 2-6 used to be a coordinator reading the form, re-keying into the CRM, looking up state rules, deciding a tier, and emailing an agent: **~56 minutes**. Automated, the same path runs in **~4 minutes** of human time (just the review of flagged edge cases); the machine portion is sub-second.
