/**
 * CRM-agnostic upsert layer.
 *
 * A CrmAdapter is a thin wrapper around one CRM's API. The pipeline calls
 * syncToCrm() and never knows which CRM is behind it. Swapping HubSpot for
 * Salesforce is a one-line adapter change, not a rewrite.
 *
 * The HubSpot adapter below is a sample stub: it shows the exact shape of a
 * real call without shipping live credentials or hitting the network.
 */

import type { CrmRecord } from './mapToCrm.js';
import { maskPii } from '../utils/validate.js';

export interface UpsertResult {
  crm: string;
  contactId: string;
  dealId: string;
  created: boolean;
}

export interface CrmAdapter {
  readonly name: string;
  upsert(record: CrmRecord): Promise<UpsertResult>;
}

/**
 * Sample HubSpot adapter. In production this calls the HubSpot CRM API with a
 * private-app token read from the environment. Here it returns a deterministic
 * result so the pipeline is runnable offline.
 */
export class HubSpotAdapter implements CrmAdapter {
  readonly name = 'hubspot';

  constructor(private readonly token = process.env.HUBSPOT_TOKEN ?? '') {}

  async upsert(record: CrmRecord): Promise<UpsertResult> {
    // Real implementation:
    //   POST /crm/v3/objects/contacts (search by upsertKey, then create/update)
    //   POST /crm/v3/objects/deals    (associate to the contact)
    // Offline sample: hash the key into stable ids.
    const id = hash(record.upsertKey);
    return {
      crm: this.name,
      contactId: `contact_${id}`,
      dealId: `deal_${id}`,
      created: true,
    };
  }
}

export async function syncToCrm(
  record: CrmRecord,
  adapter: CrmAdapter,
): Promise<UpsertResult> {
  const result = await adapter.upsert(record);
  // Structured, PII-safe log line.
  log({
    msg: 'crm.upsert',
    crm: result.crm,
    contactId: result.contactId,
    email: maskPii(String(record.contact['email'] ?? '')),
  });
  return result;
}

function hash(input: string): string {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

function log(obj: Record<string, unknown>): void {
  // eslint-disable-next-line no-console
  console.log(JSON.stringify(obj));
}
