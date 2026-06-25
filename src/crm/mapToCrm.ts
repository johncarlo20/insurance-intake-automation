/**
 * Map a normalized Submission + Classification to a CRM contact/deal record.
 *
 * The mapping is driven by config/crm-field-map.json so the same code targets
 * HubSpot, Salesforce, or Pipedrive by swapping the map, never the logic.
 */

import type { Submission } from '../jotform/parseSubmission.js';
import type { Classification } from '../branching/classify.js';
import fieldMap from '../../config/crm-field-map.json' assert { type: 'json' };

export interface CrmRecord {
  contact: Record<string, unknown>;
  deal: Record<string, unknown>;
  /** dedupe key the upsert uses to avoid duplicate contacts */
  upsertKey: string;
}

interface FieldMap {
  contact: Record<string, string>; // crmField -> source path
  deal: Record<string, string>;
  upsertKeyField: string; // source path used as dedupe key
}

const map = fieldMap as unknown as FieldMap;

export function mapToCrm(s: Submission, c: Classification): CrmRecord {
  const source = flatten(s, c);

  const contact: Record<string, unknown> = {};
  for (const [crmField, path] of Object.entries(map.contact)) {
    contact[crmField] = source[path];
  }

  const deal: Record<string, unknown> = {};
  for (const [crmField, path] of Object.entries(map.deal)) {
    deal[crmField] = source[path];
  }

  return {
    contact,
    deal,
    upsertKey: String(source[map.upsertKeyField] ?? s.submissionId),
  };
}

/** Build a flat path -> value lookup the field map can reference. */
function flatten(s: Submission, c: Classification): Record<string, unknown> {
  return {
    'applicant.firstName': s.applicant.firstName,
    'applicant.lastName': s.applicant.lastName,
    'applicant.email': s.applicant.email,
    'applicant.phone': s.applicant.phone,
    'applicant.state': s.applicant.state,
    'applicant.dob': s.applicant.dob,
    submissionId: s.submissionId,
    submittedAt: s.submittedAt,
    lineOfBusiness: c.lineOfBusiness,
    riskTier: c.riskTier,
    assignedQueue: c.assignedQueue,
    stateEligible: c.stateEligible,
    followUpInDays: c.followUpInDays,
  };
}
