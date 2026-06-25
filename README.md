# Insurance Intake Automation

Self-hosted intake automation that takes a manual insurance application process from **~56 minutes to ~4 minutes per record**, while cutting monthly software spend by removing per-task SaaS pricing.

Built on **n8n** (self-hostable, so PHI/PII never leaves your own infrastructure), with a clean Node/TypeScript service layer for the conditional branching, validation, and CRM sync logic. Make.com is supported as a managed alternative for teams that do not want to run a server.

> This is a sanitized reference architecture. Client-specific field names, credentials, and proprietary scoring rules have been removed under NDA. The structure, patterns, and approach are representative of the production system.

---

## The problem

A manual insurance intake looked like this:

1. Lead fills a long, static web form (no branching, so everyone sees every question).
2. Ops downloads the submission, re-keys it into the CRM by hand.
3. A coordinator manually classifies the applicant (line of business, risk tier, state eligibility).
4. Routing to the right agent happens over email and spreadsheets.
5. Follow-up reminders are set by hand.

Average handling time: **~56 minutes per applicant**, error-prone, and not scalable. Monthly automation cost was high because the prior tooling billed per task.

## The result

| Metric | Before | After |
|---|---|---|
| Time per record | ~56 min | ~4 min |
| Manual data entry | Every field, twice | Zero (auto-synced) |
| Applicant classification | Manual | Automated rules engine |
| Agent routing | Email + spreadsheet | Automated by line/territory |
| Monthly tooling cost | High (per-task SaaS) | Low (self-hosted, flat) |
| PHI/PII exposure | Third-party cloud | Stays on own infra |

---

## Architecture

```
                    ┌──────────────────┐
                    │     Jotform      │  Dynamic, branching intake form
                    │  (conditional)   │  (only relevant questions shown)
                    └────────┬─────────┘
                             │  webhook (HTTPS)
                             ▼
                    ┌──────────────────┐
                    │   n8n (self-     │  Orchestration layer
                    │   hosted)        │  on client infrastructure
                    └────────┬─────────┘
                             │
          ┌──────────────────┼──────────────────┐
          ▼                  ▼                  ▼
  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐
  │  Validation   │  │   Branching   │  │  CRM Sync     │
  │  & normalize  │  │  rules engine │  │  (upsert)     │
  └───────────────┘  └───────┬───────┘  └───────┬───────┘
                             │                  │
                     classify + route           ▼
                     (line, risk tier,   ┌───────────────┐
                      state eligibility) │      CRM       │
                             │           │ (HubSpot /    │
                             ▼           │  Salesforce / │
                     ┌───────────────┐   │  Pipedrive)   │
                     │  Assign agent │   └───────────────┘
                     │  + follow-up  │
                     │  reminders    │
                     └───────────────┘
```

The Node/TypeScript modules in [`src/`](src/) hold all the business logic (validation, branching, classification, CRM mapping). n8n calls them via the Code node or as an HTTP microservice. Keeping the logic in version-controlled code, instead of buried in clickable UI nodes, is what makes the system testable, reviewable, and scalable.

---

## Project structure

```
insurance-intake-automation/
├── README.md                  ← you are here
├── n8n/
│   ├── workflows/
│   │   └── intake-pipeline.json   importable n8n workflow
│   └── README.md
├── src/
│   ├── jotform/               parse + normalize Jotform webhook payloads
│   ├── branching/             conditional rules + applicant classification
│   ├── crm/                   CRM-agnostic upsert + field mapping adapters
│   └── utils/                 validation, logging, env helpers
├── config/
│   ├── branching-rules.json   declarative branching/classification rules
│   └── crm-field-map.json     intake field → CRM field mapping
├── sample-data/               example Jotform submissions for local testing
├── tests/                     unit tests for branching + mapping
├── docs/
│   ├── WORKFLOW.md            end-to-end workflow walkthrough
│   ├── HANDOFF.md             maintenance + handoff guide
│   └── HIPAA.md               PHI handling notes
└── scripts/                   local dev + import helpers
```

---

## Quick start (local)

```bash
# 1. install
npm install

# 2. copy env template and fill in CRM creds
cp config/.env.example .env

# 3. run the local intake simulator against sample data
npm run simulate -- sample-data/applicant-auto.json

# 4. run tests
npm test
```

To run the full pipeline, import [`n8n/workflows/intake-pipeline.json`](n8n/workflows/intake-pipeline.json) into a self-hosted n8n instance and point your Jotform webhook at the n8n trigger URL. See [`n8n/README.md`](n8n/README.md).

---

## Why n8n over Zapier for healthcare/insurance

- **PHI/PII stays on your infrastructure.** Self-hosted n8n means sensitive applicant data never transits a third-party cloud. With Zapier, every record passes through their servers, and a BAA is only available on their top enterprise tier.
- **Real conditional branching.** Multi-path logic, loops, and a code layer, not just linear "if this then that."
- **Flat cost.** No per-task billing, so cost does not balloon as application volume grows.
- **Versionable.** Workflow and logic live in git, so changes are reviewable and reversible.

Make.com is the recommended managed alternative when a team does not want to maintain a server, it keeps most of the branching power with no infrastructure overhead.

---

## Documentation

- [Workflow walkthrough](docs/WORKFLOW.md)
- [Maintenance & handoff guide](docs/HANDOFF.md)
- [HIPAA / PHI handling](docs/HIPAA.md)

## License

MIT, sample/reference code. See [LICENSE](LICENSE).
