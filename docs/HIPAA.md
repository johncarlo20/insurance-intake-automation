# HIPAA / PHI handling notes

> Not legal advice. This documents the technical choices that make the system
> defensible; your compliance officer signs off on the program itself.

Insurance intake often collects PHI (health questions on life/medical lines) and
PII (name, DOB, contact). The architecture is built so that data stays under the
client's control.

## Why self-hosted n8n (not Zapier)

- **Data residency.** With self-hosted n8n, submissions are processed on the
  client's own server. PHI/PII never transits a third-party automation cloud.
- **BAA scope.** A Business Associate Agreement is only needed with vendors that
  actually touch PHI. Self-hosting removes the automation layer from that list.
  (Your CRM vendor still needs a BAA if it stores PHI.)
- **Zapier contrast.** Every Zap routes data through Zapier's servers, and their
  BAA is gated to the top enterprise tier, more cost, more surface area.

## Technical safeguards in this codebase

- **Transport:** webhook is HTTPS-only; a shared secret header is verified before
  any processing (`Verify Webhook Secret` node).
- **Least logging:** structured logs only, with `maskPii()` applied to email and
  phone. Raw PHI/PII is never written to logs.
- **No secrets in code:** all credentials come from environment variables; `.env`
  is git-ignored. `.env.example` ships with empty placeholders.
- **Minimal retention:** the pipeline forwards to the CRM and does not persist
  applicant data itself. Any queue/retry store should have encryption at rest and
  a short TTL.

## Operational checklist (client-owned)

- [ ] Signed BAA with the CRM vendor (and any other PHI processor).
- [ ] n8n behind HTTPS with access controls and audit logging enabled.
- [ ] Encryption at rest on the n8n host and any retry queue.
- [ ] Access to the n8n instance limited to named admins.
- [ ] Webhook secret rotated on a schedule and on any suspected leak.
- [ ] Documented breach-response procedure.

The code reduces technical risk; the checklist above is the client's program.
