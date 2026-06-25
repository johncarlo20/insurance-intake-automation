import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSubmission, type Submission } from '../src/jotform/parseSubmission.js';
import { classifyApplicant } from '../src/branching/classify.js';

function make(overrides: Partial<Submission>): Submission {
  const base: Submission = {
    submissionId: 'T-1',
    formId: 'f',
    submittedAt: '2026-01-01T00:00:00Z',
    lineOfBusiness: 'auto',
    applicant: {
      firstName: 'Test',
      lastName: 'User',
      email: 'test.user@example.com',
      phone: '5550000000',
      state: 'TX',
      dob: '1990-01-01',
    },
    coverage: {},
    riskFactors: {},
  };
  return parseSubmission({ normalized: { ...base, ...overrides } });
}

test('young auto driver is elevated', () => {
  const c = classifyApplicant(make({ applicant: { ...make({}).applicant, dob: '2005-01-01' } }));
  assert.equal(c.riskTier, 'elevated');
  assert.ok(c.reasons.some((r) => r.includes('under 25')));
});

test('two at-fault accidents is high risk', () => {
  const c = classifyApplicant(make({ riskFactors: { atFaultAccidents: 2 } }));
  assert.equal(c.riskTier, 'high');
});

test('ineligible state forces decline', () => {
  const c = classifyApplicant(
    make({ applicant: { ...make({}).applicant, state: 'AK' } }),
  );
  assert.equal(c.stateEligible, false);
  assert.equal(c.riskTier, 'decline');
});

test('clean auto applicant is standard and routed to auto-team', () => {
  const c = classifyApplicant(make({}));
  assert.equal(c.riskTier, 'standard');
  assert.equal(c.assignedQueue, 'auto-team');
});

test('elevated risk shortens follow-up window', () => {
  const standard = classifyApplicant(make({}));
  const elevated = classifyApplicant(
    make({ applicant: { ...make({}).applicant, dob: '2005-01-01' } }),
  );
  assert.ok(elevated.followUpInDays < standard.followUpInDays);
});
