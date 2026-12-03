import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { createJazzCashCheckoutResponse } from '@/lib/payments/jazzcash-checkout';
import { getJazzCashConfig } from '@/lib/payments/jazzcash';
import { readJazzCashFields, redirectToPaymentResult } from '@/lib/payments/jazzcash-http';
import { verifyOrderPaymentToken } from '@/lib/payments/payment-token';
import { isJazzCashEnabled } from '@/lib/payments/jazzcash-settings';

/**
 * Starts a hosted-checkout attempt for an order that was just created.
 *
 * The browser posts `orderNumber` + `paymentToken` here. The token is signed by
 * the order API, expires quickly, and locks the amount to the server-side order
 * total, so this route never trusts a price from the browser.
 */
export async function POST(request: NextRequest) {
  const body = await readJazzCashFields(request);
  const orderNumber = String(body.orderNumber || '').trim();
  const token = verifyOrderPaymentToken(body.paymentToken);

  if (!orderNumber || !token || token.on.toLowerCase() !== orderNumber.toLowerCase()) {
    return redirectToPaymentResult(request, { status: 'invalid' });
  }

  const order = await db.order.findFirst({
    where: { orderNumber: { equals: orderNumber, mode: 'insensitive' } },
  });

  if (
    !order ||
    order.id !== token.oid ||
    order.paymentMethod !== 'JAZZCASH' ||
    Math.round(Number(order.total) * 100) !== token.amt
  ) {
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
    return redirectToPaymentResult(request, {
      status: 'unavailable',
      order: order.orderNumber,
    });
  }

  try {
    return await createJazzCashCheckoutResponse(order, config);
  } catch (error) {
    console.error('JazzCash checkout initiation failed:', error);
    return redirectToPaymentResult(request, { status: 'error', order: order.orderNumber });
  }
}

export async function GET() {
  return NextResponse.json(
    { error: 'Use POST to start a JazzCash payment.' },
    { status: 405, headers: { Allow: 'POST' } },
  );
}
