import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createJazzCashCheckoutResponse } from '@/lib/payments/jazzcash-checkout';
import { getJazzCashConfig } from '@/lib/payments/jazzcash';
import { readJazzCashFields, redirectToPaymentResult } from '@/lib/payments/jazzcash-http';
import { isJazzCashEnabled } from '@/lib/payments/jazzcash-settings';

/**
 * Retry entry point used by the payment-result page. It only allows orders
 * that are already recorded as JazzCash orders and have not been paid.
 */
export async function POST(request: NextRequest) {
  const body = await readJazzCashFields(request);
  const orderNumber = String(body.orderNumber || '').trim();

  if (!orderNumber) {
    return redirectToPaymentResult(request, { status: 'invalid' });
  }

  const order = await db.order.findFirst({
    where: { orderNumber: { equals: orderNumber, mode: 'insensitive' } },
  });

  if (!order || order.paymentMethod !== 'JAZZCASH') {
    return redirectToPaymentResult(request, { status: 'invalid', order: order?.orderNumber });
  }

  if (order.paymentStatus === 'PAID') {
    return redirectToPaymentResult(request, { status: 'success', order: order.orderNumber });
  }

  if (order.paymentStatus === 'REFUNDED' || order.status === 'CANCELLED') {
    return redirectToPaymentResult(request, { status: 'invalid', order: order.orderNumber });
  }

  const config = getJazzCashConfig(request.nextUrl.origin);
  if (!config || !(await isJazzCashEnabled())) {
    return redirectToPaymentResult(request, { status: 'unavailable', order: order.orderNumber });
  }

  try {
    return await createJazzCashCheckoutResponse(order, config);
  } catch (error) {
    console.error('JazzCash retry initiation failed:', error);
    return redirectToPaymentResult(request, { status: 'error', order: order.orderNumber });
  }
}

export async function GET() {
  return NextResponse.json(
    { error: 'Use the retry button on the payment result page.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
