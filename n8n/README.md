# n8n setup

This folder holds the importable workflow that orchestrates the intake pipeline.

## Import

1. In your self-hosted n8n: **Workflows -> Import from File** -> select [`workflows/intake-pipeline.json`](workflows/intake-pipeline.json).
2. Open the **Jotform Webhook** node, copy the **Production URL**.
3. In Jotform: **Settings -> Integrations -> Webhooks**, paste that URL.
4. Add a custom header `x-jotform-secret` with the value you set in `JOTFORM_WEBHOOK_SECRET`. The **Verify Webhook Secret** node rejects anything that does not match.

## Nodes

| Node | What it does |
|---|---|
| Jotform Webhook | Receives the form submission over HTTPS |
| Verify Webhook Secret | Rejects requests without the shared secret |
| Parse + Branch + Map | Runs the pipeline logic (parse, validate, classify, map). In production this calls the compiled `src/` bundle or an HTTP microservice rather than inline code. |
| Route by Risk Tier | Switches `decline` / `high` / everything-else down different paths |
| CRM Upsert (HubSpot) | Dedupe-by-email upsert of contact + deal |
| Respond to Jotform | Returns `{ ok: true }` so the form shows success |

## Why the logic lives in `src/`, not in nodes

The Code node here is intentionally a thin shim. Keeping parsing, branching, and mapping in version-controlled TypeScript (`src/`) means the rules are testable (`npm test`), reviewable in pull requests, and identical between local simulation and production. Clicking rules into the n8n UI does not give you any of that.

## Make.com equivalent

The same flow maps 1:1 to a Make.com scenario: Webhook -> Filter (secret) -> Tools/Custom function (pipeline) -> Router (risk tier) -> CRM module -> Webhook response. Use Make.com when you do not want to host n8n yourself.
