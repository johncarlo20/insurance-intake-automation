/**
 * Local intake simulator. Runs the full pipeline against a sample submission
 * file, with no n8n and no live CRM, so you can see the branching + mapping
 * output end to end.
 *
 *   npm run simulate -- sample-data/applicant-auto.json
 */

import { readFileSync } from 'node:fs';
import { parseSubmission } from '../src/jotform/parseSubmission.js';
import { validateSubmission } from '../src/utils/validate.js';
import { classifyApplicant } from '../src/branching/classify.js';
import { mapToCrm } from '../src/crm/mapToCrm.js';
import { syncToCrm, HubSpotAdapter } from '../src/crm/sync.js';

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: npm run simulate -- <path-to-sample.json>');
    process.exit(1);
  }

  const payload = JSON.parse(readFileSync(file, 'utf8'));

  const t0 = Date.now();

  // 1. parse + normalize
  const submission = parseSubmission(payload);

  // 2. validate
  const validation = validateSubmission(submission);
  if (!validation.valid) {
    console.error('Validation failed:', validation.errors);
    process.exit(2);
  }

  // 3. branch / classify
  const classification = classifyApplicant(submission);

  // 4. map to CRM shape
  const record = mapToCrm(submission, classification);

  // 5. upsert (sample adapter, offline)
  const result = await syncToCrm(record, new HubSpotAdapter());

  const ms = Date.now() - t0;

  console.log('\n=== Intake result ===');
  console.log('Line:        ', classification.lineOfBusiness);
  console.log('Risk tier:   ', classification.riskTier);
  console.log('State OK:    ', classification.stateEligible);
  console.log('Queue:       ', classification.assignedQueue);
  console.log('Follow-up in:', classification.followUpInDays, 'day(s)');
  console.log('Reasons:     ', classification.reasons.join('; ') || 'none');
  console.log('CRM:         ', `${result.crm} contact=${result.contactId}`);
  console.log(`Processed in ${ms}ms (manual equivalent: ~56 min)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
