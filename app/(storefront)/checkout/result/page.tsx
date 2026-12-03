import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { verifyPaymentResultSignature } from '@/lib/payments/payment-token';
import styles from './result.module.css';

export const metadata: Metadata = {
  title: 'Payment status | Medixa',
  robots: { index: false, follow: false },
};

type ResultStatus =
  | 'success'
  | 'failed'
  | 'pending'
  | 'invalid'
  | 'unavailable'
  | 'error'
  | 'not_found'
  | 'amount_mismatch'
  | 'currency_mismatch';

const SIGNED_STATUSES = new Set<ResultStatus>([
  'success',
  'failed',
  'pending',
  'amount_mismatch',
  'currency_mismatch',
]);

interface StatusCopy {
  tone: 'success' | 'warning' | 'error' | 'info';
  icon: string;
  title: string;
  description: string;
  hint?: string;
}

const COPY: Record<ResultStatus, StatusCopy> = {
  success: {
    tone: 'success',
    icon: '✓',
    title: 'Payment received',
    description:
      'Thank you! JazzCash has confirmed your payment and your Medixa order is now confirmed.',
    hint: 'A confirmation email is on its way. Keep your order number for tracking and support.',
  },
  pending: {
    tone: 'info',
    icon: '…',
    title: 'Payment is still processing',
    description:
      'JazzCash has not finalised this payment yet. This usually means the payment is waiting for your wallet confirmation or a retailer to accept a voucher.',
    hint: 'You will receive a confirmation once JazzCash completes the transaction. You can safely close this page.',
  },
  failed: {
    tone: 'error',
    icon: '×',
    title: 'Payment was not completed',
    description:
      'JazzCash declined or cancelled the payment, so your order is still awaiting payment. No money has been taken by Medixa.',
    hint: 'You can retry the payment for this order, or contact us on WhatsApp (+92 343 5114065) if you were charged.',
  },
  invalid: {
    tone: 'error',
    icon: '!',
    title: 'We could not verify this payment',
    description:
      'The payment response could not be verified, so we have not marked the order as paid. Your card or wallet has not been charged by us.',
    hint: 'Please contact support with your order number before trying again.',
  },
  unavailable: {
    tone: 'warning',
    icon: '!',
    title: 'Online payment is unavailable',
    description:
      'JazzCash online payments are not active on this store yet. Your order was not charged.',
    hint: 'Please choose Bank Deposit or Cash on Delivery, or contact us for help.',
  },
  error: {
    tone: 'error',
    icon: '!',
    title: 'Something went wrong',
    description:
      'We could not read the payment result. Your order may still be awaiting payment.',
    hint: 'Please contact support with your order number before trying another payment.',
  },
  not_found: {
    tone: 'error',
    icon: '?',
    title: 'Order not found',
    description:
      'We could not match this payment to a Medixa order. Please contact support so we can locate it.',
    hint: 'Send us the JazzCash transaction ID from your receipt.',
  },
  amount_mismatch: {
    tone: 'error',
    icon: '!',
    title: 'Payment amount did not match',
    description:
      'The amount JazzCash reported does not match the order total, so the order was not marked as paid.',
    hint: 'Please contact support before retrying. If money was deducted, it is normally reversed automatically.',
  },
  currency_mismatch: {
    tone: 'error',
    icon: '!',
    title: 'Unsupported payment currency',
    description:
      'The payment was not made in PKR, so we could not apply it to your order.',
    hint: 'Please contact support with your order number and JazzCash receipt.',
  },
};

const SUPPORT_LINK =
  'https://wa.me/923435114065?text=' +
  encodeURIComponent('Hello Medixa, I need help with a JazzCash payment.');

function normalizeStatus(value: string | undefined): ResultStatus {
  const allowed: ResultStatus[] = [
    'success',
    'failed',
    'pending',
    'invalid',
    'unavailable',
    'error',
    'not_found',
    'amount_mismatch',
    'currency_mismatch',
  ];
  return allowed.includes(value as ResultStatus) ? (value as ResultStatus) : 'invalid';
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function PaymentResult({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const orderNumber = first(params.order)?.trim() || null;
  const requestedStatus = normalizeStatus(first(params.status));
  const signature = first(params.sig) || null;

  const isVerified =
    orderNumber !== null &&
    (!SIGNED_STATUSES.has(requestedStatus) ||
      verifyPaymentResultSignature(orderNumber, requestedStatus, signature));

  // A success/failed/pending claim without a valid signature is untrusted.
  const status: ResultStatus = isVerified ? requestedStatus : 'invalid';
  const copy = COPY[status];
  const verifiedOrder = isVerified ? orderNumber : null;

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={`${styles.icon} ${styles[copy.tone]}`} aria-hidden="true">
          {copy.icon}
        </div>

        <h1 className={styles.title}>{copy.title}</h1>

        {verifiedOrder && (
          <p className={styles.reference}>
            Order reference: <strong>{verifiedOrder}</strong>
          </p>
        )}

        <p className={styles.description}>{copy.description}</p>
        {copy.hint && <p className={styles.hint}>{copy.hint}</p>}

        <div className={styles.actions}>
          {status === 'failed' && verifiedOrder && (
            <form
              method="post"
              action="/api/payments/jazzcash/retry"
              className={styles.inlineForm}
            >
              <input type="hidden" name="orderNumber" value={verifiedOrder} />
              <button type="submit" className={styles.primaryButton}>
                Try payment again
              </button>
            </form>
          )}

          {(status === 'success' || status === 'pending') && verifiedOrder && (
            <Link
              href={`/orders/${encodeURIComponent(verifiedOrder)}/invoice`}
              className={styles.primaryButton}
            >
              View order invoice
            </Link>
          )}

          <Link href="/shop" className={styles.secondaryButton}>
            Continue shopping
          </Link>
        </div>

        <p className={styles.support}>
          Need help?{' '}
          <a href={SUPPORT_LINK} target="_blank" rel="noopener noreferrer">
            Chat with Medixa support on WhatsApp
          </a>
        </p>
      </div>
    </main>
  );
}

function ResultFallback() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={`${styles.icon} ${styles.info}`} aria-hidden="true">
          …
        </div>
        <h1 className={styles.title}>Checking your payment…</h1>
        <p className={styles.description}>
          Please wait while we confirm the result with JazzCash.
        </p>
      </div>
    </main>
  );
}

export default function CheckoutResultPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<ResultFallback />}>
      <PaymentResult searchParams={searchParams} />
    </Suspense>
  );
}
