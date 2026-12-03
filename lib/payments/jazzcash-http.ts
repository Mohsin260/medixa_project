import { NextRequest, NextResponse } from 'next/server';
import { createPaymentResultSignature } from '@/lib/payments/payment-token';

/**
 * JazzCash posts application/x-www-form-urlencoded data to the return URL.
 * IPNs are usually form encoded too, but accepting JSON and query strings makes
 * local testing and manual replays much easier.
 */
export async function readJazzCashFields(
  request: NextRequest,
): Promise<Record<string, string>> {
  const fields: Record<string, string> = {};

  if (request.method === 'GET') {
    request.nextUrl.searchParams.forEach((value, key) => {
      fields[key] = value;
    });
    return fields;
  }

  const contentType = request.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (body) {
      for (const [key, value] of Object.entries(body)) {
        if (value !== undefined && value !== null) {
          fields[key] = String(value);
        }
      }
    }
    return fields;
  }

  const text = await request.text().catch(() => '');
  if (!text.trim()) {
    request.nextUrl.searchParams.forEach((value, key) => {
      fields[key] = value;
    });
    return fields;
  }

  const params = new URLSearchParams(text);
  params.forEach((value, key) => {
    fields[key] = value;
  });

  return fields;
}

export function redirectToPaymentResult(
  request: NextRequest,
  params: Record<string, string | undefined>,
): NextResponse {
  const url = new URL('/checkout/result', request.nextUrl.origin);

  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }

  const order = params.order?.trim();
  const status = params.status?.trim();
  if (order && status) {
    const signature = createPaymentResultSignature(order, status);
    if (signature) url.searchParams.set('sig', signature);
  }

  const response = NextResponse.redirect(url, 303);
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  return response;
}
