import { NextRequest } from 'next/server';
import { processJazzCashNotification, type JazzCashOutcome } from '@/lib/payments/jazzcash-processor';
import { readJazzCashFields, redirectToPaymentResult } from '@/lib/payments/jazzcash-http';

const RESULT_STATUS: Record<JazzCashOutcome, string> = {
  paid: 'success',
  pending: 'pending',
  failed: 'failed',
  invalid: 'invalid',
  not_found: 'not_found',
  not_configured: 'unavailable',
  amount_mismatch: 'amount_mismatch',
  currency_mismatch: 'currency_mismatch',
  unknown: 'error',
};

async function handleReturn(request: NextRequest) {
  const fields = await readJazzCashFields(request);
  const result = await processJazzCashNotification(fields, 'return');

  return redirectToPaymentResult(request, {
    status: RESULT_STATUS[result.outcome] || 'error',
    order: result.orderNumber,
    code: result.code,
  });
}

// JazzCash redirects the customer back with a POST. GET is supported so the
// endpoint can also be checked manually or used by a gateway variant that
// appends the result to the return URL.
export async function POST(request: NextRequest) {
  return handleReturn(request);
}

export async function GET(request: NextRequest) {
  return handleReturn(request);
}
