/**
 * Parse and normalize a raw Jotform webhook payload into a typed Submission.
 *
 * Jotform posts form fields as a flat `rawRequest` object with opaque keys
 * (q3_name, q5_email, ...). In production we map those keys via a form-specific
 * lookup; here we accept an already-normalized shape plus a permissive raw shape
 * so the rest of the pipeline can stay CRM- and form-agnostic.
 */

export type LineOfBusiness = 'auto' | 'home' | 'life' | 'commercial';

export interface Applicant {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  state: string; // 2-letter US code
  dob: string; // ISO YYYY-MM-DD
}

export interface Submission {
  submissionId: string;
  formId: string;
  submittedAt: string; // ISO 8601
  lineOfBusiness: LineOfBusiness;
  applicant: Applicant;
  coverage: Record<string, unknown>;
  riskFactors: Record<string, unknown>;
}

export interface RawJotformPayload {
  submissionID?: string;
  formID?: string;
  ip?: string;
  rawRequest?: Record<string, unknown>;
  // already-normalized passthrough (used by the simulator + tests)
  normalized?: Submission;
}

const VALID_LINES: LineOfBusiness[] = ['auto', 'home', 'life', 'commercial'];

export function parseSubmission(payload: RawJotformPayload): Submission {
  // Test/simulator fast-path: payload already normalized.
  if (payload.normalized) {
    return assertSubmission(payload.normalized);
  }

  const raw = payload.rawRequest ?? {};
  const line = String(raw['lineOfBusiness'] ?? '').toLowerCase();

  const submission: Submission = {
    submissionId: String(payload.submissionID ?? `local-${Date.now()}`),
    formId: String(payload.formID ?? 'unknown'),
    submittedAt: new Date().toISOString(),
    lineOfBusiness: (VALID_LINES.includes(line as LineOfBusiness)
      ? (line as LineOfBusiness)
      : 'auto'),
    applicant: {
      firstName: String(raw['firstName'] ?? ''),
      lastName: String(raw['lastName'] ?? ''),
      email: String(raw['email'] ?? ''),
      phone: String(raw['phone'] ?? ''),
      state: String(raw['state'] ?? '').toUpperCase().slice(0, 2),
      dob: String(raw['dob'] ?? ''),
    },
    coverage: (raw['coverage'] as Record<string, unknown>) ?? {},
    riskFactors: (raw['riskFactors'] as Record<string, unknown>) ?? {},
  };

  return assertSubmission(submission);
}

function assertSubmission(s: Submission): Submission {
  if (!VALID_LINES.includes(s.lineOfBusiness)) {
    throw new Error(`Invalid lineOfBusiness: ${s.lineOfBusiness}`);
  }
  return s;
}
