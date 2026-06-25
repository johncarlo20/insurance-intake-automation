# Maintenance & handoff guide

Everything your team needs to run, change, and extend this system without the original developer.

## Running it

| Task | Command |
|---|---|
| Install deps | `npm install` |
| Run a sample through the pipeline | `npm run simulate -- sample-data/applicant-auto.json` |
| Run the tests | `npm test` |
| Type-check | `npm run typecheck` |

## Changing the business rules (no code)

Most changes are config-only:

- **Add/remove an ineligible state** -> edit `ineligibleStates` in `config/branching-rules.json`.
- **Change a risk rule** (e.g. flag drivers under 23 instead of 25) -> edit the matching entry in `riskRules`.
- **Re-route a line of business** -> edit `queues`.
- **Change follow-up timing** -> edit `followUpDays`.

After any change, run `npm test` to confirm nothing broke, then redeploy the n8n Code node / microservice.

## Mapping to a different CRM

1. Add an adapter class in `src/crm/sync.ts` implementing `CrmAdapter` (copy `HubSpotAdapter`).
2. Update the right-hand property names in `config/crm-field-map.json` to that CRM's field names.
3. Swap the adapter passed to `syncToCrm()`.

No other code changes. The pipeline never hard-codes a CRM.

## Adding a new line of business

1. Add it to the `LineOfBusiness` type in `src/jotform/parseSubmission.ts`.
2. Add its queue to `queues` and any rules to `riskRules`.
3. Add the matching branch in the Jotform conditional form.

## Operational notes

- **Secrets** live in `.env` (never committed). Rotate the `JOTFORM_WEBHOOK_SECRET` if it leaks.
- **Logs** are structured JSON with PII masked (`maskPii`). Do not add raw email/phone to logs.
- **n8n** should run behind HTTPS on infrastructure you control. Back up the workflow JSON with each change.
- **Failure handling**: the webhook responds only after the CRM upsert. If the CRM is down, n8n's retry/queue settings should be enabled so submissions are not lost.

## Where to look when something breaks

| Symptom | Check |
|---|---|
| Submissions not arriving | Jotform webhook URL + `x-jotform-secret` header |
| Everyone classified wrong | `config/branching-rules.json` (recent edit?) |
| Duplicate CRM contacts | `upsertKeyField` in `config/crm-field-map.json` |
| Validation rejects good leads | regexes in `src/utils/validate.ts` |
