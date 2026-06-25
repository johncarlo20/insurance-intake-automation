/**
 * Conditional branching + applicant classification engine.
 *
 * This is the heart of the automation. In the manual process a coordinator
 * read each submission and decided: which line, what risk tier, is the state
 * eligible, and which agent gets it. Here that judgement is encoded as
 * declarative rules (config/branching-rules.json) evaluated deterministically.
 */

import type { Submission, LineOfBusiness } from '../jotform/parseSubmission.js';
import { ageFromDob } from '../utils/validate.js';
import rules from '../../config/branching-rules.json' assert { type: 'json' };

export type RiskTier = 'standard' | 'elevated' | 'high' | 'decline';

export interface Classification {
  lineOfBusiness: LineOfBusiness;
  riskTier: RiskTier;
  stateEligible: boolean;
  assignedQueue: string;
  followUpInDays: number;
  reasons: string[];
}

interface RulesConfig {
  ineligibleStates: Partial<Record<LineOfBusiness, string[]>>;
  riskRules: Array<{
    line?: LineOfBusiness;
    field: string;
    op: 'gt' | 'gte' | 'lt' | 'eq' | 'truthy';
    value?: number | string | boolean;
    tier: RiskTier;
    reason: string;
  }>;
  queues: Record<LineOfBusiness, string>;
  followUpDays: Record<RiskTier, number>;
}

const cfg = rules as unknown as RulesConfig;

const TIER_ORDER: RiskTier[] = ['standard', 'elevated', 'high', 'decline'];

export function classifyApplicant(s: Submission): Classification {
  const reasons: string[] = [];
  const line = s.lineOfBusiness;

  // 1. State eligibility (hard gate per line of business)
  const ineligible = cfg.ineligibleStates[line] ?? [];
  const stateEligible = !ineligible.includes(s.applicant.state);
  if (!stateEligible) {
    reasons.push(`State ${s.applicant.state} not serviced for ${line}`);
  }

  // 2. Risk tier: start standard, escalate as rules match.
  let tier: RiskTier = 'standard';
  const age = s.applicant.dob ? ageFromDob(s.applicant.dob) : null;

  for (const rule of cfg.riskRules) {
    if (rule.line && rule.line !== line) continue;
    const actual = resolveField(s, rule.field, age);
    if (matches(actual, rule.op, rule.value)) {
      tier = escalate(tier, rule.tier);
      reasons.push(rule.reason);
    }
  }

  if (!stateEligible) tier = 'decline';

  return {
    lineOfBusiness: line,
    riskTier: tier,
    stateEligible,
    assignedQueue: cfg.queues[line] ?? 'general-intake',
    followUpInDays: cfg.followUpDays[tier] ?? 3,
    reasons,
  };
}

function resolveField(
  s: Submission,
  field: string,
  age: number | null,
): unknown {
  if (field === 'age') return age;
  if (field.startsWith('riskFactors.')) {
    return s.riskFactors[field.slice('riskFactors.'.length)];
  }
  if (field.startsWith('coverage.')) {
    return s.coverage[field.slice('coverage.'.length)];
  }
  return undefined;
}

function matches(actual: unknown, op: string, value: unknown): boolean {
  switch (op) {
    case 'gt':
      return typeof actual === 'number' && actual > Number(value);
    case 'gte':
      return typeof actual === 'number' && actual >= Number(value);
    case 'lt':
      return typeof actual === 'number' && actual < Number(value);
    case 'eq':
      return actual === value;
    case 'truthy':
      return Boolean(actual);
    default:
      return false;
  }
}

function escalate(current: RiskTier, next: RiskTier): RiskTier {
  return TIER_ORDER.indexOf(next) > TIER_ORDER.indexOf(current) ? next : current;
}
