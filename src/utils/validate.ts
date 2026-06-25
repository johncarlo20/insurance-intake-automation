/**
 * Lightweight validation + normalization helpers.
 * Kept dependency-free so they can run inside an n8n Code node unchanged.
 */

import type { Submission } from '../jotform/parseSubmission.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const US_STATE_RE = /^[A-Z]{2}$/;

export function validateSubmission(s: Submission): ValidationResult {
  const errors: string[] = [];

  if (!s.applicant.firstName.trim()) errors.push('Missing first name');
  if (!s.applicant.lastName.trim()) errors.push('Missing last name');
  if (!EMAIL_RE.test(s.applicant.email)) errors.push('Invalid email');
  if (!US_STATE_RE.test(s.applicant.state)) errors.push('Invalid state code');
  if (!isValidIsoDate(s.applicant.dob)) errors.push('Invalid date of birth');

  return { valid: errors.length === 0, errors };
}

export function isValidIsoDate(value: string): boolean {
  // expects YYYY-MM-DD
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

export function ageFromDob(dob: string, now = new Date()): number {
  const birth = new Date(dob);
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

/** Mask PII for logs. Never log raw email/phone in a healthcare/insurance context. */
export function maskPii(value: string): string {
  if (value.includes('@')) {
    const [user, domain] = value.split('@');
    return `${user.slice(0, 2)}***@${domain}`;
  }
  if (value.length >= 4) return `***${value.slice(-4)}`;
  return '***';
}
