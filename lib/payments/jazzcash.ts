import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/lib/env';

export type JazzCashMode = 'sandbox' | 'live';
export type JazzCashTxnType = '' | 'MWALLET' | 'MPAY' | 'OTC';
export type JazzCashOutcome = 'paid' | 'pending' | 'failed' | 'unknown';

export interface JazzCashConfig {
  merchantId: string;
  password: string;
  integritySalt: string;
  mode: JazzCashMode;
  checkoutUrl: string;
  returnUrl: string;
  ipnUrl: string | null;
  version: string;
  txnType: JazzCashTxnType;
}

const HOSTS: Record<JazzCashMode, string> = {
  sandbox: 'https://sandbox.jazzcash.com.pk',
  live: 'https://payments.jazzcash.com.pk',
};

const CHECKOUT_PATH = '/CustomerPortal/transactionmanagement/merchantform/';
const RETURN_PATH = '/api/payments/jazzcash/return';
const IPN_PATH = '/api/payments/jazzcash/ipn';
const TXN_EXPIRY_HOURS = 24;
const MAX_BILL_REFERENCE_LENGTH = 20;
const MAX_DESCRIPTION_LENGTH = 100;

function isLocalHostname(hostname: string): boolean {
  const value = hostname.toLowerCase();
  return (
    value === 'localhost' ||
    value === '127.0.0.1' ||
    value === '::1' ||
    value === '[::1]' ||
    value.endsWith('.local')
  );
}

export function isLocalUrl(value: string): boolean {
  try {
    return isLocalHostname(new URL(value).hostname);
  } catch {
    return true;
  }
}

function resolveSiteOrigin(origin?: string): string | null {
  const env = getEnv();
  const configured = env.SITE_URL || env.BETTER_AUTH_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the request origin.
    }
  }
  if (!origin) return null;
  try {
    return new URL(origin).origin;
  } catch {
    return null;
  }
}

function normalizeTxnType(value: string | undefined): JazzCashTxnType {
  const normalized = String(value || '').trim().toUpperCase();
  if (normalized === 'MWALLET' || normalized === 'MPAY' || normalized === 'OTC') {
    return normalized;
  }
  return '';
}

function normalizeVersion(value: string | undefined): string {
  const normalized = String(value || '').trim();
  return /^\d+\.\d+$/.test(normalized) ? normalized : '1.1';
}

function resolveCheckoutUrl(baseUrl: string | undefined, mode: JazzCashMode): string {
  const configured = baseUrl?.trim();
  if (!configured) {
    return `${HOSTS[mode]}${CHECKOUT_PATH}`;
  }

  // A full hosted-checkout endpoint supplied by JazzCash wins. Older Medixa
  // deployments used the legacy `/CustomerGateway/TransactionGateway` value,
  // which is not the hosted merchant form, so anything else falls back to the
  // official endpoint for the selected mode.
  if (/\/CustomerPortal\/transactionmanagement\/merchantform\/?$/i.test(configured)) {
    return configured;
  }

  try {
    const parsed = new URL(configured);
    if (parsed.pathname === '/' || parsed.pathname === '') {
      return `${parsed.origin}${CHECKOUT_PATH}`;
    }
  } catch {
    // Not a URL; fall through to the official endpoint.
  }

  console.warn(
    'Ignoring JAZZCASH_BASE_URL because it is not the hosted-checkout endpoint; using the official JazzCash host.',
  );
  return `${HOSTS[mode]}${CHECKOUT_PATH}`;
}

export function hasJazzCashCredentials(): boolean {
  const env = getEnv();
  return Boolean(
    env.JAZZCASH_MERCHANT_ID?.trim() &&
      env.JAZZCASH_PASSWORD?.trim() &&
      (env.JAZZCASH_INTEGRITY_SALT || env.JAZZCASH_SECURITY_CODE)?.trim(),
  );
}

export interface JazzCashStatus {
  configured: boolean;
  mode: JazzCashMode;
  missing: string[];
}

export function getJazzCashStatus(origin?: string): JazzCashStatus {
  const env = getEnv();
  const missing: string[] = [];
  const mode: JazzCashMode = env.JAZZCASH_MODE === 'live' ? 'live' : 'sandbox';

  if (!env.JAZZCASH_MERCHANT_ID?.trim()) missing.push('JAZZCASH_MERCHANT_ID');
  if (!env.JAZZCASH_PASSWORD?.trim()) missing.push('JAZZCASH_PASSWORD');
  if (!(env.JAZZCASH_INTEGRITY_SALT || env.JAZZCASH_SECURITY_CODE)?.trim()) {
    missing.push('JAZZCASH_INTEGRITY_SALT');
  }

  const siteOrigin = resolveSiteOrigin(origin);
  const returnUrl =
    env.JAZZCASH_RETURN_URL?.trim() ||
    (siteOrigin ? new URL(RETURN_PATH, siteOrigin).toString() : undefined);

  if (!returnUrl) {
    missing.push('JAZZCASH_RETURN_URL');
  } else if (process.env.NODE_ENV === 'production') {
    let isSecure = false;
    try {
      isSecure = new URL(returnUrl).protocol === 'https:' && !isLocalUrl(returnUrl);
    } catch {
      isSecure = false;
    }
    if (!isSecure) {
      missing.push('JAZZCASH_RETURN_URL (must be a public HTTPS URL in production)');
    }
  }

  return { configured: missing.length === 0, mode, missing };
}

export function getJazzCashConfig(origin?: string): JazzCashConfig | null {
  if (!hasJazzCashCredentials()) return null;

  const env = getEnv();
  const status = getJazzCashStatus(origin);
  if (!status.configured) return null;

  const mode: JazzCashMode = env.JAZZCASH_MODE === 'live' ? 'live' : 'sandbox';
  const siteOrigin = resolveSiteOrigin(origin);
  const returnUrl =
    env.JAZZCASH_RETURN_URL?.trim() ||
    (siteOrigin ? new URL(RETURN_PATH, siteOrigin).toString() : null);

  if (!returnUrl) return null;

  let ipnUrl: string | null =
    env.JAZZCASH_IPN_URL?.trim() || (siteOrigin ? new URL(IPN_PATH, siteOrigin).toString() : null);

  if (ipnUrl && process.env.NODE_ENV === 'production' && isLocalUrl(ipnUrl)) {
    console.warn('JazzCash IPN URL is local in production; ignoring it until a public URL is configured.');
    ipnUrl = null;
  }

  return {
    merchantId: env.JAZZCASH_MERCHANT_ID!.trim(),
    password: env.JAZZCASH_PASSWORD!.trim(),
    integritySalt: (env.JAZZCASH_INTEGRITY_SALT || env.JAZZCASH_SECURITY_CODE)!.trim(),
    mode,
    checkoutUrl: resolveCheckoutUrl(env.JAZZCASH_BASE_URL, mode),
    returnUrl,
    ipnUrl,
    version: normalizeVersion(env.JAZZCASH_VERSION),
    txnType: normalizeTxnType(env.JAZZCASH_TXN_TYPE),
  };
}

/**
 * JazzCash signs the values of every non-empty "pp" field, sorted by field
 * name, prefixed with the integrity salt:
 *
 *   salt&value1&value2&...&valueN
 *
 * The result is HMAC-SHA256 (the salt is also the key), encoded as ISO-8859-1
 * and returned as upper-case hexadecimal.
 */
export function generateSecureHash(
  fields: Record<string, string | undefined>,
  integritySalt: string,
): string {
  const salt = integritySalt.trim();
  const values = Object.keys(fields)
    .filter((key) => key.toLowerCase().startsWith('pp') && key !== 'pp_SecureHash')
    .filter((key) => fields[key] !== undefined && fields[key] !== null && String(fields[key]) !== '')
    .sort()
    .map((key) => String(fields[key]));

  const message = [salt, ...values].join('&');

  return createHmac('sha256', Buffer.from(salt, 'latin1'))
    .update(message, 'latin1')
    .digest('hex')
    .toUpperCase();
}

export function verifySecureHash(
  fields: Record<string, string | undefined>,
  integritySalt: string,
): boolean {
  const received = String(fields.pp_SecureHash || '').trim().toUpperCase();
  if (!/^[0-9A-F]{64}$/.test(received)) return false;

  const expected = generateSecureHash(fields, integritySalt);
  const receivedBuffer = Buffer.from(received, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');

  return (
    receivedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(receivedBuffer, expectedBuffer)
  );
}

/** JazzCash expects yyyyMMddHHmmss in Pakistan Standard Time. */
export function formatJazzCashDateTime(date: Date): string {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00';

  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}${get('month')}${get('day')}${hour}${get('minute')}${get('second')}`;
}

/** Rupees -> paisa string. Rs 1,250.50 becomes "125050". */
export function toPaisa(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('JazzCash amount must be greater than zero.');
  }
  return String(Math.round(Number((amount * 100).toPrecision(15))));
}

export function generateTxnRefNo(now = new Date()): string {
  return `T${formatJazzCashDateTime(now)}${String(randomInt(0, 1000)).padStart(3, '0')}`;
}

/** JazzCash bill references must be 1-20 letters or digits. */
export function toBillReference(orderNumber: string): string {
  const cleaned = String(orderNumber || '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, MAX_BILL_REFERENCE_LENGTH);

  if (cleaned) return cleaned;
  return `MX${String(Date.now()).slice(-8)}`;
}

export function assertLatin1(field: string, value: string): void {
  if ([...value].some((character) => character.charCodeAt(0) > 0xff)) {
    throw new Error(`${field} contains characters JazzCash cannot sign. Use English text only.`);
  }
}

export interface BuildCheckoutFieldsInput {
  amount: number;
  billReference: string;
  description: string;
  config: JazzCashConfig;
  now?: Date;
}

export function buildJazzCashCheckoutFields({
  amount,
  billReference,
  description,
  config,
  now = new Date(),
}: BuildCheckoutFieldsInput): Record<string, string> {
  const billReferenceValue = toBillReference(billReference);
  const descriptionValue = String(description || '').trim().slice(0, MAX_DESCRIPTION_LENGTH);

  if (!descriptionValue) {
    throw new Error('JazzCash payment description is required.');
  }

  assertLatin1('pp_BillReference', billReferenceValue);
  assertLatin1('pp_Description', descriptionValue);

  const fields: Record<string, string> = {
    pp_Version: config.version,
    pp_TxnType: config.txnType,
    pp_Language: 'EN',
    pp_MerchantID: config.merchantId,
    pp_SubMerchantID: '',
    pp_Password: config.password,
    pp_BankID: '',
    pp_ProductID: '',
    pp_TxnRefNo: generateTxnRefNo(now),
    pp_Amount: toPaisa(amount),
    pp_TxnCurrency: 'PKR',
    pp_TxnDateTime: formatJazzCashDateTime(now),
    pp_BillReference: billReferenceValue,
    pp_Description: descriptionValue,
    pp_TxnExpiryDateTime: formatJazzCashDateTime(
      new Date(now.getTime() + TXN_EXPIRY_HOURS * 60 * 60 * 1000),
    ),
    pp_ReturnURL: config.returnUrl,
    ppmpf_1: '',
    ppmpf_2: '',
    ppmpf_3: '',
    ppmpf_4: '',
    ppmpf_5: '',
  };

  fields.pp_SecureHash = generateSecureHash(fields, config.integritySalt);
  return fields;
}

export function mapResponseCode(code: string | undefined): JazzCashOutcome {
  const normalized = String(code || '').trim();
  if (!normalized) return 'unknown';
  if (normalized === '000') return 'paid';
  // 124: voucher issued, waiting to be paid at a retailer.
  // 157: waiting for the customer to complete the payment.
  if (normalized === '124' || normalized === '157') return 'pending';
  return 'failed';
}

/** Remove secrets before persisting or logging a gateway payload. */
export function sanitizeGatewayFields(
  fields: Record<string, string | undefined>,
): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (key === 'pp_Password' || key === 'pp_SecureHash') continue;
    if (value === undefined) continue;
    sanitized[key] = String(value);
  }
  return sanitized;
}

export function buildIpnAcknowledgement(integritySalt: string): Record<string, string> {
  const fields: Record<string, string> = {
    pp_ResponseCode: '000',
    pp_ResponseMessage: 'IPN received',
  };
  return { ...fields, pp_SecureHash: generateSecureHash(fields, integritySalt) };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * The hosted checkout is completed by a normal browser form POST to JazzCash.
 * This page keeps the gateway password out of client-side application code and
 * submits the signed fields immediately.
 */
export function renderJazzCashAutoSubmitPage(
  actionUrl: string,
  fields: Record<string, string>,
): string {
  const inputs = Object.entries(fields)
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}" />`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <title>Redirecting to JazzCash…</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #f6f7fb;
      color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      padding: 24px;
    }
    .card {
      width: min(420px, 100%);
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      padding: 32px 28px;
      text-align: center;
      box-shadow: 0 18px 50px rgba(5, 34, 99, 0.10);
    }
    .spinner {
      width: 46px;
      height: 46px;
      margin: 0 auto 20px;
      border: 4px solid #e5e7eb;
      border-top-color: #052263;
      border-radius: 50%;
      animation: spin 0.9s linear infinite;
    }
    h1 { margin: 0 0 8px; font-size: 20px; color: #052263; }
    p { margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #4b5563; }
    button {
      border: 0;
      border-radius: 8px;
      padding: 12px 18px;
      background: #052263;
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .secure { margin-top: 16px; font-size: 12px; color: #6b7280; }
    @keyframes spin { to { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <main class="card">
    <div class="spinner" aria-hidden="true"></div>
    <h1>Redirecting to JazzCash…</h1>
    <p>Please do not close this window. You will return to Medixa after completing the payment.</p>
    <form id="jazzcash-checkout-form" method="post" action="${escapeHtml(actionUrl)}" accept-charset="UTF-8" referrerpolicy="no-referrer">
      ${inputs}
      <noscript>
        <p>JavaScript is disabled. Tap the button below to continue.</p>
        <button type="submit">Continue to JazzCash</button>
      </noscript>
    </form>
    <div class="secure">Secured by JazzCash · Medixa never sees your card or wallet PIN.</div>
  </main>
  <script>document.getElementById('jazzcash-checkout-form').submit();</script>
</body>
</html>`;
}
