import { db } from '@/lib/db';
import type { OrderStatus } from '@/generated/prisma/client';
import {
  getJazzCashConfig,
  mapResponseCode,
  sanitizeGatewayFields,
  verifySecureHash,
  type JazzCashConfig,
} from '@/lib/payments/jazzcash';

export type JazzCashOutcome =
  | 'paid'
  | 'pending'
  | 'failed'
  | 'invalid'
  | 'not_found'
  | 'not_configured'
  | 'amount_mismatch'
  | 'currency_mismatch'
  | 'unknown';

export interface JazzCashProcessResult {
  outcome: JazzCashOutcome;
  orderNumber?: string;
  code?: string;
  message?: string;
  transactionId?: string;
}

interface TransactionRow {
  id: string;
  orderId: string;
  amount: unknown;
  status: string;
}

interface OrderRow {
  id: string;
  orderNumber: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  confirmedAt: Date | null;
}

function snapshot(
  source: 'return' | 'ipn',
  fields: Record<string, string>,
  extra?: Record<string, unknown>,
) {
  return {
    source,
    receivedAt: new Date().toISOString(),
    ...extra,
    response: sanitizeGatewayFields(fields),
  };
}

async function applyGatewayResult(
  transaction: TransactionRow,
  order: OrderRow,
  fields: Record<string, string>,
  source: 'return' | 'ipn',
  config: JazzCashConfig,
): Promise<JazzCashProcessResult> {
  const code = String(fields.pp_ResponseCode || '').trim();
  const message = String(fields.pp_ResponseMessage || '').trim();
  const transactionId = String(fields.pp_RetreivalReferenceNo || '').trim() || undefined;

  if (order.paymentMethod !== 'JAZZCASH') {
    return { outcome: 'invalid', orderNumber: order.orderNumber, code, message };
  }

  // JazzCash can deliver the return redirect and the IPN for the same payment.
  // A confirmed transaction is final: never let a later or malformed duplicate
  // downgrade it. Log a mismatch for investigation, but keep the payment paid.
  if (transaction.status === 'PAID') {
    return { outcome: 'paid', orderNumber: order.orderNumber, code, message, transactionId };
  }

  const expectedPaisa = Math.round(Number(transaction.amount) * 100);
  const receivedPaisa = Number(fields.pp_Amount);

  if (!Number.isFinite(expectedPaisa) || expectedPaisa <= 0) {
    return { outcome: 'invalid', orderNumber: order.orderNumber, code, message };
  }

  if (!Number.isFinite(receivedPaisa) || receivedPaisa !== expectedPaisa) {
    await db.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        status: 'FAILED',
        rawResponse: snapshot(source, fields, {
          reason: 'amount_mismatch',
          expectedPaisa,
          receivedPaisa: Number.isFinite(receivedPaisa) ? receivedPaisa : null,
        }),
      },
    });

    await db.order.updateMany({
      where: { id: order.id, paymentStatus: { notIn: ['PAID', 'REFUNDED'] } },
      data: { paymentStatus: 'FAILED' },
    });

    console.warn('JazzCash amount mismatch', {
      orderNumber: order.orderNumber,
      expectedPaisa,
      receivedPaisa,
    });

    return {
      outcome: 'amount_mismatch',
      orderNumber: order.orderNumber,
      code,
      message: message || 'The paid amount did not match the order total.',
      transactionId,
    };
  }

  const currency = String(fields.pp_TxnCurrency || '').trim().toUpperCase();
  if (currency && currency !== 'PKR') {
    await db.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        status: 'FAILED',
        rawResponse: snapshot(source, fields, { reason: 'currency_mismatch', receivedCurrency: currency }),
      },
    });

    await db.order.updateMany({
      where: { id: order.id, paymentStatus: { notIn: ['PAID', 'REFUNDED'] } },
      data: { paymentStatus: 'FAILED' },
    });

    return {
      outcome: 'currency_mismatch',
      orderNumber: order.orderNumber,
      code,
      message: message || 'The payment currency was not PKR.',
      transactionId,
    };
  }

  const outcome = mapResponseCode(code);

  if (outcome === 'unknown') {
    console.warn('JazzCash response did not include a response code', {
      orderNumber: order.orderNumber,
      transactionId,
    });
    return { outcome: 'unknown', orderNumber: order.orderNumber, code, message, transactionId };
  }

  if (outcome === 'paid') {
    await db.$transaction([
      db.paymentTransaction.update({
        where: { id: transaction.id },
        data: {
          status: 'PAID',
          rawResponse: snapshot(source, fields, { environment: config.mode }),
        },
      }),
      db.order.updateMany({
        where: { id: order.id, paymentStatus: { notIn: ['PAID', 'REFUNDED'] } },
        data: {
          paymentStatus: 'PAID',
          status: order.status === 'PENDING' ? ('CONFIRMED' as OrderStatus) : (order.status as OrderStatus),
          confirmedAt: order.confirmedAt ?? new Date(),
        },
      }),
    ]);
  } else if (outcome === 'pending') {
    await db.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        status: 'UNPAID',
        rawResponse: snapshot(source, fields, { environment: config.mode }),
      },
    });

    // A retry after a declined attempt is now waiting on JazzCash again.
    await db.order.updateMany({
      where: { id: order.id, paymentStatus: 'FAILED' },
      data: { paymentStatus: 'UNPAID' },
    });
  } else {
    await db.$transaction([
      db.paymentTransaction.update({
        where: { id: transaction.id },
        data: {
          status: 'FAILED',
          rawResponse: snapshot(source, fields, { environment: config.mode }),
        },
      }),
      db.order.updateMany({
        where: { id: order.id, paymentStatus: { notIn: ['PAID', 'REFUNDED'] } },
        data: { paymentStatus: 'FAILED' },
      }),
    ]);
  }

  return { outcome, orderNumber: order.orderNumber, code, message, transactionId };
}

/**
 * Verifies and applies a JazzCash return/IPN payload. Both channels share this
 * implementation so duplicate notifications are handled idempotently.
 */
export async function processJazzCashNotification(
  fields: Record<string, string>,
  source: 'return' | 'ipn',
): Promise<JazzCashProcessResult> {
  const config = getJazzCashConfig();
  if (!config) {
    return { outcome: 'not_configured' };
  }

  const code = String(fields.pp_ResponseCode || '').trim();
  const message = String(fields.pp_ResponseMessage || '').trim();
  const txnRefNo = String(fields.pp_TxnRefNo || '').trim();

  if (!txnRefNo) {
    return { outcome: 'invalid', code, message: message || 'Missing transaction reference.' };
  }

  if (!verifySecureHash(fields, config.integritySalt)) {
    console.warn('JazzCash secure hash verification failed', { txnRefNo, code, source });
    return { outcome: 'invalid', code, message: message || 'Secure hash mismatch.' };
  }

  const transaction = await db.paymentTransaction.findFirst({
    where: { gatewayRef: txnRefNo, method: 'JAZZCASH' },
    include: { order: true },
    orderBy: { createdAt: 'desc' },
  });

  if (transaction) {
    return applyGatewayResult(transaction, transaction.order, fields, source, config);
  }

  // Fallback for a notification whose transaction row was not found by ref.
  // Only use the order's most recent JazzCash attempt, never an arbitrary one.
  const billReference = String(fields.pp_BillReference || '').trim();
  if (!billReference) {
    return { outcome: 'not_found', code, message };
  }

  const candidateOrderNumber = /^MX\d+$/i.test(billReference)
    ? `MX-${billReference.slice(2)}`
    : billReference;

  const order = await db.order.findFirst({
    where: { orderNumber: { equals: candidateOrderNumber, mode: 'insensitive' } },
    include: {
      transactions: {
        where: { method: 'JAZZCASH' },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  const latestTransaction = order?.transactions[0];
  if (!order || !latestTransaction) {
    console.warn('JazzCash notification did not match an order', {
      txnRefNo,
      billReference,
      source,
    });
    return { outcome: 'not_found', code, message };
  }

  return applyGatewayResult(latestTransaction, order, fields, source, config);
}
