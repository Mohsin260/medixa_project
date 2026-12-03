import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_MS = 15 * 60 * 1000;
const TOKEN_VERSION = 1;

export interface OrderPaymentTokenPayload {
  v: 1;
  oid: string;
  on: string;
  amt: number;
  exp: number;
}

function getTokenSecret(): string | null {
  return (
    process.env.PAYMENT_TOKEN_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.JAZZCASH_INTEGRITY_SALT?.trim() ||
    process.env.JAZZCASH_SECURITY_CODE?.trim() ||
    null
  );
}

export function canIssuePaymentTokens(): boolean {
  return getTokenSecret() !== null;
}

function sign(encodedPayload: string, secret: string): string {
  return createHmac('sha256', secret).update(encodedPayload).digest('base64url');
}

function isPayload(value: unknown): value is OrderPaymentTokenPayload {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.v === TOKEN_VERSION &&
    typeof candidate.oid === 'string' &&
    candidate.oid.length > 0 &&
    typeof candidate.on === 'string' &&
    candidate.on.length > 0 &&
    typeof candidate.amt === 'number' &&
    Number.isFinite(candidate.amt) &&
    candidate.amt > 0 &&
    typeof candidate.exp === 'number' &&
    Number.isFinite(candidate.exp)
  );
}

/**
 * A short-lived capability token that proves the browser which created an order
 * is allowed to start a payment attempt for it. The amount is locked into the
 * token so the initiation route never trusts a price sent by the browser.
 */
export function createOrderPaymentToken(input: {
  orderId: string;
  orderNumber: string;
  amount: number;
}): string | null {
  const secret = getTokenSecret();
  if (!secret) return null;

  const amountInPaisa = Math.round(input.amount * 100);
  if (!input.orderId || !input.orderNumber || amountInPaisa <= 0) return null;

  const payload: OrderPaymentTokenPayload = {
    v: TOKEN_VERSION,
    oid: input.orderId,
    on: input.orderNumber,
    amt: amountInPaisa,
    exp: Date.now() + TOKEN_TTL_MS,
  };

  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${encoded}.${sign(encoded, secret)}`;
}

export function verifyOrderPaymentToken(
  token: string | null | undefined,
): OrderPaymentTokenPayload | null {
  const secret = getTokenSecret();
  if (!secret || !token) return null;

  const separator = token.lastIndexOf('.');
  if (separator <= 0) return null;

  const encoded = token.slice(0, separator);
  const receivedSignature = token.slice(separator + 1);
  const expectedSignature = sign(encoded, secret);

  const receivedBuffer = Buffer.from(receivedSignature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!isPayload(parsed)) return null;
  if (parsed.exp <= Date.now()) return null;

  return parsed;
}

/**
 * Signs the status shown on /checkout/result. The visible status must not be
 * forgeable through the query string, otherwise an abandoned order could be
 * made to look paid in a screenshot.
 */
export function createPaymentResultSignature(
  orderNumber: string,
  status: string,
): string | null {
  const secret = getTokenSecret();
  if (!secret) return null;

  return createHmac('sha256', secret)
    .update(`result:${orderNumber}:${status}`)
    .digest('base64url')
    .slice(0, 32);
}

export function verifyPaymentResultSignature(
  orderNumber: string,
  status: string,
  signature: string | null | undefined,
): boolean {
  const expected = createPaymentResultSignature(orderNumber, status);
  if (!expected || !signature) return false;

  const receivedBuffer = Buffer.from(String(signature), 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}
