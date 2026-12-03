import { db } from '@/lib/db';
import {
  buildJazzCashCheckoutFields,
  renderJazzCashAutoSubmitPage,
  sanitizeGatewayFields,
  type JazzCashConfig,
} from '@/lib/payments/jazzcash';

export interface JazzCashOrderLike {
  id: string;
  orderNumber: string;
  total: unknown;
}

/**
 * Builds the signed hosted-checkout payload, records the attempt, and returns
 * the self-submitting HTML page that sends the browser to JazzCash.
 */
export async function createJazzCashCheckoutResponse(
  order: JazzCashOrderLike,
  config: JazzCashConfig,
): Promise<Response> {
  const total = Number(order.total);
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error('Order total is not payable.');
  }

  const fields = buildJazzCashCheckoutFields({
    amount: total,
    billReference: order.orderNumber,
    description: `Medixa order ${order.orderNumber}`,
    config,
  });

  const txnRefNo = fields.pp_TxnRefNo;
  if (!txnRefNo) {
    throw new Error('Could not generate a JazzCash transaction reference.');
  }

  await db.paymentTransaction.create({
    data: {
      orderId: order.id,
      method: 'JAZZCASH',
      gatewayRef: txnRefNo,
      status: 'UNPAID',
      amount: total,
      rawResponse: {
        environment: config.mode,
        request: sanitizeGatewayFields(fields),
      },
    },
  });

  return new Response(renderJazzCashAutoSubmitPage(config.checkoutUrl, fields), {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      Pragma: 'no-cache',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
