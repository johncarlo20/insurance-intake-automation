import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSubmission } from '../src/jotform/parseSubmission.js';
import { classifyApplicant } from '../src/branching/classify.js';
import { mapToCrm } from '../src/crm/mapToCrm.js';

const payload = {
  normalized: {
    submissionId: 'MAP-1',
    formId: 'f',
    submittedAt: '2026-01-01T00:00:00Z',
    lineOfBusiness: 'auto' as const,
    applicant: {
      firstName: 'Sam',
      lastName: 'Lee',
      email: 'sam.lee@example.com',
      phone: '5550009999',
      state: 'TX',
      dob: '1992-03-03',
    },
    coverage: {},
    riskFactors: {},
  },
};

test('maps applicant fields onto CRM contact', () => {
  const s = parseSubmission(payload);
  const c = classifyApplicant(s);
  const record = mapToCrm(s, c);
  assert.equal(record.contact.firstname, 'Sam');
  assert.equal(record.contact.email, 'sam.lee@example.com');
});

test('uses email as the upsert dedupe key', () => {
  const s = parseSubmission(payload);
  const c = classifyApplicant(s);
  const record = mapToCrm(s, c);
  assert.equal(record.upsertKey, 'sam.lee@example.com');
});

test('carries classification onto the deal', () => {
  const s = parseSubmission(payload);
  const c = classifyApplicant(s);
  const record = mapToCrm(s, c);
  assert.equal(record.deal.line_of_business, 'auto');
  assert.equal(record.deal.risk_tier, c.riskTier);
});
