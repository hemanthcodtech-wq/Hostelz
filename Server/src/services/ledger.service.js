import FinancialLedger from '../models/FinancialLedger.js';
import { generateReference } from '../utils/security.js';

export async function appendLedgerEntry(
  {
    organizationId = null,
    propertyId = null,
    entryType,
    accountHead,
    amountPaise,
    referenceModel = '',
    referenceId = null,
    description,
    createdBy = null,
  },
  session = null
) {
  const payload = [
    {
      entryNumber: generateReference('LED'),
      organization: organizationId,
      property: propertyId,
      entryType,
      accountHead,
      amountPaise,
      referenceModel,
      referenceId,
      description,
      createdBy,
    },
  ];
  const opts = session ? { session } : {};
  const docs = await FinancialLedger.create(payload, opts);
  return docs[0];
}
