import { z } from 'zod';

/**
 * Empty strings in .env files are common (especially when a value has not been
 * issued yet). Treat them as "not set" instead of failing validation.
 */
const optionalString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().url().optional(),
);

const envSchema = z.object({
  DATABASE_URL: optionalUrl,
  BETTER_AUTH_SECRET: optionalString,
  BETTER_AUTH_URL: optionalUrl,
  SITE_URL: optionalUrl,

  // JazzCash Payment Gateway
  JAZZCASH_MODE: z.preprocess(
    (value) => {
      if (typeof value !== 'string') return value;
      const normalized = value.trim().toLowerCase();
      // Be forgiving: an unexpected value must not break the whole app. Any
      // unknown mode falls back to sandbox (no real charges).
      return normalized === 'live' || normalized === 'sandbox' ? normalized : undefined;
    },
    z.enum(['sandbox', 'live']).optional(),
  ),
  JAZZCASH_MERCHANT_ID: optionalString,
  JAZZCASH_PASSWORD: optionalString,
  JAZZCASH_INTEGRITY_SALT: optionalString,
  // Legacy name kept for existing deployments. Acts as an alias for the salt.
  JAZZCASH_SECURITY_CODE: optionalString,
  JAZZCASH_BASE_URL: optionalUrl,
  JAZZCASH_RETURN_URL: optionalUrl,
  JAZZCASH_IPN_URL: optionalUrl,
  JAZZCASH_TXN_TYPE: optionalString,
  JAZZCASH_VERSION: optionalString,
  PAYMENT_TOKEN_SECRET: optionalString,

  EASYPAISA_MERCHANT_ID: optionalString,
  EASYPAISA_SECURED_PAY_PAGE: optionalString,
  EASYPAISA_RETURN_URL: optionalString,
  EASYPAISA_IPN_URL: optionalString,
  RESEND_API_KEY: optionalString,
  BLOB_READ_WRITE_TOKEN: optionalString,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv === null) {
    cachedEnv = envSchema.parse({
      DATABASE_URL: process.env.DATABASE_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
      SITE_URL: process.env.SITE_URL,

      JAZZCASH_MODE: process.env.JAZZCASH_MODE,
      JAZZCASH_MERCHANT_ID: process.env.JAZZCASH_MERCHANT_ID,
      JAZZCASH_PASSWORD: process.env.JAZZCASH_PASSWORD,
      JAZZCASH_INTEGRITY_SALT: process.env.JAZZCASH_INTEGRITY_SALT,
      JAZZCASH_SECURITY_CODE: process.env.JAZZCASH_SECURITY_CODE,
      JAZZCASH_BASE_URL: process.env.JAZZCASH_BASE_URL,
      JAZZCASH_RETURN_URL: process.env.JAZZCASH_RETURN_URL,
      JAZZCASH_IPN_URL: process.env.JAZZCASH_IPN_URL,
      JAZZCASH_TXN_TYPE: process.env.JAZZCASH_TXN_TYPE,
      JAZZCASH_VERSION: process.env.JAZZCASH_VERSION,
      PAYMENT_TOKEN_SECRET: process.env.PAYMENT_TOKEN_SECRET,

      EASYPAISA_MERCHANT_ID: process.env.EASYPAISA_MERCHANT_ID,
      EASYPAISA_SECURED_PAY_PAGE: process.env.EASYPAISA_SECURED_PAY_PAGE,
      EASYPAISA_RETURN_URL: process.env.EASYPAISA_RETURN_URL,
      EASYPAISA_IPN_URL: process.env.EASYPAISA_IPN_URL,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
      NODE_ENV: process.env.NODE_ENV,
    });
  }
  return cachedEnv;
}
