# JazzCash Hosted Checkout — Integration & Operations Guide

This document describes how the Medixa storefront talks to JazzCash, how to configure it, how to test it, and what to check before going live.

Companion document: [`CLIENT-CREDENTIALS-CHECKLIST.md`](./CLIENT-CREDENTIALS-CHECKLIST.md)

---

## 1. What was built

Medixa uses the **JazzCash Hosted Checkout** flow. The customer is redirected from the Medixa checkout to JazzCash, pays there (wallet, card, or voucher), and is returned to Medixa. JazzCash also sends an independent **IPN** (server-to-server notification).

Key properties:

- **No merchant secrets in the browser.** The hosted-checkout payload is built and signed on the server.
- **Amount is locked server-side.** The order total is recalculated by `/api/orders`; the browser never supplies a payable amount.
- **Every callback is verified.** The `pp_SecureHash` is recomputed and compared in constant time.
- **Idempotent.** A duplicated return/IPN cannot mark an order twice or downgrade a paid order.
- **Fails safe.** Missing credentials leave JazzCash disabled with an explanation instead of creating orphan orders.

### Payment methods

The existing options are unchanged:

| Method | Behaviour |
|--------|-----------|
| `BANK_DEPOSIT` | Default. Manual bank transfer + WhatsApp receipt. |
| `COD` | Cash on delivery. |
| `JAZZCASH` | Hosted checkout redirect. |

---

## 2. File map

| File | Responsibility |
|------|----------------|
| `lib/env.ts` | Validates optional server env values. |
| `lib/payments/jazzcash.ts` | Config resolution, HMAC signing/verification, timestamps, paisa conversion, payload building, response-code mapping, IPN acknowledgement, redirect HTML. |
| `lib/payments/payment-token.ts` | Short-lived signed order token + signed result-page status. |
| `lib/payments/jazzcash-checkout.ts` | Builds the signed payload, records a `PaymentTransaction`, returns the self-submitting HTML page. |
| `lib/payments/jazzcash-processor.ts` | Verifies callbacks, enforces amount/currency checks, updates transaction + order idempotently. |
| `lib/payments/jazzcash-http.ts` | Reads form/JSON/query payloads, builds signed result redirects. |
| `app/api/payments/jazzcash/status/route.ts` | Public readiness check (`configured`, `enabled`, `mode`). |
| `app/api/payments/jazzcash/initiate/route.ts` | Starts the first payment attempt for a newly created order. |
| `app/api/payments/jazzcash/retry/route.ts` | Starts another attempt for an unpaid JazzCash order. |
| `app/api/payments/jazzcash/return/route.ts` | Handles the browser return, applies the result, redirects to the result page. |
| `app/api/payments/jazzcash/ipn/route.ts` | Handles server-to-server notifications and acknowledges them. |
| `app/api/orders/route.ts` | Creates the order, blocks JazzCash when unconfigured, returns `paymentToken`. |
| `app/(storefront)/checkout/page.tsx` | Gateway availability, redirect hand-off, overlay, CTA copy. |
| `app/(storefront)/checkout/result/page.tsx` | Success / pending / failed / invalid result page. |
| `docs/jazzcash/CLIENT-CREDENTIALS-CHECKLIST.md` | What the client must provide. |

---

## 3. Environment variables

All values are **server-only**. Never prefix them with `NEXT_PUBLIC_`.

| Variable | Required | Example | Notes |
|----------|----------|---------|-------|
| `JAZZCASH_MODE` | Recommended | `sandbox` or `live` | Defaults to `sandbox`. |
| `JAZZCASH_MERCHANT_ID` | Yes | `MC12345` | From JazzCash. |
| `JAZZCASH_PASSWORD` | Yes | `********` | Merchant form password, not the portal login. |
| `JAZZCASH_INTEGRITY_SALT` | Yes | `********` | Signing key. `JAZZCASH_SECURITY_CODE` is accepted as a legacy alias. |
| `SITE_URL` | Recommended | `https://medixa.pk` | Used to build return/IPN URLs and validate production URLs. |
| `JAZZCASH_RETURN_URL` | Optional | `https://medixa.pk/api/payments/jazzcash/return` | Must be whitelisted with JazzCash. |
| `JAZZCASH_IPN_URL` | Optional | `https://medixa.pk/api/payments/jazzcash/ipn` | Must be whitelisted with JazzCash. |
| `JAZZCASH_BASE_URL` | Optional | `https://sandbox.jazzcash.com.pk` | Leave blank to use the official host per mode. A full merchant-form URL also works. |
| `JAZZCASH_TXN_TYPE` | Optional | `MWALLET`, `MPAY`, `OTC`, or blank | Blank lets the customer choose on the JazzCash page. |
| `JAZZCASH_VERSION` | Optional | `1.1` | Defaults to `1.1`. |
| `PAYMENT_TOKEN_SECRET` | Recommended | random 32+ chars | Signs checkout tokens and result statuses. Falls back to `BETTER_AUTH_SECRET`, then the integrity salt. |
| `BETTER_AUTH_SECRET` | Existing | — | Used as a fallback signing secret if `PAYMENT_TOKEN_SECRET` is unset. |

### Official hosts

| Mode | Host |
|------|------|
| Sandbox | `https://sandbox.jazzcash.com.pk` |
| Live | `https://payments.jazzcash.com.pk` |

Checkout endpoint: `/CustomerPortal/transactionmanagement/merchantform/`

If blank, the code builds the correct endpoint automatically. Override `JAZZCASH_BASE_URL` only if JazzCash gives you a different endpoint.

### Switching sandbox → live

1. Replace all three credentials with the **live** set.
2. Set `JAZZCASH_MODE="live"`.
3. Set `SITE_URL` (or the explicit URLs) to the production domain.
4. Confirm the production Return/IPN URLs are whitelisted with JazzCash.
5. Redeploy/restart the app so env changes are loaded.
6. Run one small real payment, verify the order becomes `PAID`, then refund it in the JazzCash portal.

> Sandbox and live credentials are **not interchangeable**. A sandbox merchant ID on the live host (or vice versa) produces hash/authentication failures.

---

## 4. End-to-end flow

```
Checkout form
   │  POST /api/orders  (cart, customer, shipping, paymentMethod=JAZZCASH)
   ▼
Order created (UNPAID / PENDING) + signed paymentToken (15 min)
   │  hidden form POST /api/payments/jazzcash/initiate { orderNumber, paymentToken }
   ▼
Server verifies token + order ownership + amount, records PaymentTransaction
   │  200 HTML with signed fields, auto-submits POST to JazzCash
   ▼
JazzCash Hosted Checkout (customer pays)
   │                                   │
   │ browser POST/GET                 │ server POST (IPN)
   ▼                                   ▼
/api/payments/jazzcash/return      /api/payments/jazzcash/ipn
   │                                   │
   └──────────► verify hash, amount, currency, status ◄──────────┘
                       │
                       ▼
         PaymentTransaction + Order updated
                       │
                       ▼
       303 redirect to /checkout/result?order=…&status=…&sig=…
```

### Why a payment token

`/api/orders` returns a short-lived HMAC token containing the order id, order number, and **amount in paisa**. `/initiate` verifies it and re-reads the order from the database. This prevents:

- paying an arbitrary order number from the browser,
- changing the amount between order creation and gateway hand-off,
- reusing an old browser session indefinitely.

`/retry` intentionally does not require the token: it only starts a new attempt for an existing **unpaid JazzCash** order and cannot change the amount.

---

## 5. Signing algorithm

JazzCash signs the **values** of all non-empty `pp*` fields:

1. Take all request/response fields whose names start with `pp`.
2. Exclude `pp_SecureHash`.
3. Drop `undefined`, `null`, and empty-string values.
4. Sort by **field name** (alphabetical).
5. Join the values with `&`, prefixing the integrity salt:
   `INTEGRITY_SALT&value1&value2&…`
6. HMAC-SHA256 using the integrity salt as the key.
7. Encode as **uppercase hexadecimal**.

Implementation: `generateSecureHash()` / `verifySecureHash()` in `lib/payments/jazzcash.ts`.

Verification uses `crypto.timingSafeEqual` and also rejects a malformed hash length. The comparison is case-insensitive on input but the canonical output is uppercase.

### Amount handling

- Storefront prices are in **PKR**.
- JazzCash expects **paisa**: `amount × 100`.
- Conversion: `Math.round(amount * 100)` (with a float-safety precision step).
- Callbacks are compared against the **transaction's recorded amount**, not the browser or the order form.

### Timestamps

- Format: `yyyyMMddHHmmss`
- Timezone: **Asia/Karachi**
- Expiry: `pp_TxnDateTime + 24 hours`
- `pp_TxnRefNo`: `T` + timestamp + 3 random digits (max 20 chars)
- `pp_BillReference`: order number stripped to letters/digits, max 20 chars (e.g. `MX-123456` → `MX123456`)

---

## 6. Callback handling

Both `/return` and `/ipn` call the same `processJazzCashNotification()` function.

Checks performed, in order:

1. JazzCash is configured.
2. `pp_TxnRefNo` is present.
3. `pp_SecureHash` matches the recomputed hash.
4. The transaction is found by `gatewayRef` (fallback: latest JazzCash transaction for the bill reference).
5. The order is a `JAZZCASH` order.
6. `pp_Amount` equals the recorded transaction amount in paisa.
7. `pp_TxnCurrency` is `PKR` (when present).
8. The response code is mapped to an outcome.

### Response code mapping

| Code | Outcome | Order effect |
|------|---------|--------------|
| `000` | Paid | `paymentStatus = PAID`, pending order becomes `CONFIRMED`, `confirmedAt` set |
| `124` | Pending | Stays `UNPAID` (voucher issued, awaiting retailer) |
| `157` | Pending | Stays `UNPAID` (awaiting customer completion) |
| anything else | Failed | `paymentStatus = FAILED`, transaction `FAILED` |
| missing | Unknown | No state change; logged |

A **paid** transaction is never downgraded by a later failed/pending callback.

### Duplicate callbacks

Return + IPN for the same payment is normal. Both are processed through the same path:

- The order update is guarded with `paymentStatus: { notIn: ['PAID', 'REFUNDED'] }`.
- A `PAID` transaction stays `PAID`.
- Repeating a paid callback is harmless.

### Tampering and mismatches

| Scenario | Result |
|----------|--------|
| Invalid `pp_SecureHash` | IPN → HTTP 400; return → `invalid` page. No state change. |
| Amount mismatch | Transaction/order marked `FAILED`, warning logged, `amount_mismatch` page. |
| Currency not PKR | Transaction/order marked `FAILED`, `currency_mismatch` page. |
| Unknown order/transaction | `not_found` page; no state change. |
| Duplicate callback | Idempotent no-op. |
| Customer closes browser | Order stays `UNPAID`; IPN can still confirm payment. User can retry from the result page or support. |

### IPN acknowledgement

The IPN route returns HTTP 200 with a signed JSON acknowledgement:

```json
{
  "ok": true,
  "outcome": "paid",
  "pp_ResponseCode": "000",
  "pp_ResponseMessage": "IPN received",
  "pp_SecureHash": "…"
}
```

Invalid signatures return HTTP 400; unconfigured gateways return HTTP 503.

---

## 7. Local and sandbox testing

### Prerequisites

- Sandbox credentials in `.env`:
  ```bash
  JAZZCASH_MODE="sandbox"
  JAZZCASH_MERCHANT_ID="MC…"
  JAZZCASH_PASSWORD="…"
  JAZZCASH_INTEGRITY_SALT="…"
  SITE_URL="http://localhost:3000"
  ```
- A public HTTPS tunnel for return/IPN during sandbox testing (JazzCash cannot call `localhost`):
  ```bash
  npx localtunnel --port 3000
  # or: ngrok http 3000
  ```
  Then set `JAZZCASH_RETURN_URL` and `JAZZCASH_IPN_URL` to the tunnel URLs and whitelist them with JazzCash sandbox support.

### Readiness check

```bash
curl -s http://localhost:3000/api/payments/jazzcash/status
```

Expected when configured:

```json
{ "configured": true, "enabled": true, "mode": "sandbox", "missing": [] }
```

When credentials are absent, **JazzCash is disabled** in checkout and `/api/orders` rejects a JazzCash order with HTTP 503.

### Manual test matrix

| # | Test | Expected |
|---|------|----------|
| 1 | Select JazzCash with no credentials | Option shows “temporarily unavailable”; order cannot be submitted |
| 2 | Successful sandbox payment | Return + IPN → order `PAID`, result page “Payment received” |
| 3 | Cancel/close on JazzCash | Order remains `UNPAID`; result/retry path available |
| 4 | Declined payment | Order `FAILED`; result page offers retry |
| 5 | Pay, then replay the same return URL | Still `PAID`; no duplicate confirmation |
| 6 | Tamper `pp_Amount` in a callback | `amount_mismatch`; order not paid |
| 7 | Tamper `pp_TxnCurrency` | `currency_mismatch`; order not paid |
| 8 | Tamper `pp_SecureHash` | IPN 400 / return `invalid`; no state change |
| 9 | Guess another order’s result URL | Signature fails → `invalid` page |
| 10 | Re-POST initiate with an expired/edited token | `invalid` page, no gateway hand-off |
| 11 | Retry a `FAILED` order | New transaction created, payment can complete |
| 12 | Visit `/checkout/result` directly | `invalid` page, no false success |
| 13 | Mobile viewport | Checkout and result pages remain usable |

### Verifying the hash locally

You can compute a known hash with Node:

```bash
node -e "
const { createHmac } = require('node:crypto');
const salt = 'test-salt';
const fields = { pp_Amount: '150000', pp_BillReference: 'MX123456', pp_TxnCurrency: 'PKR' };
const message = [salt, ...Object.keys(fields).sort().map(k => fields[k])].join('&&');
" 
```

Instead of hand-rolling, use the exported helper in a short `tsx` script and compare against a response captured from JazzCash sandbox. Never log the salt or password.

---

## 8. Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| Checkout shows “JazzCash is temporarily unavailable” | Missing/incomplete env | Check `/api/payments/jazzcash/status` → `missing` array |
| `/api/orders` returns 503 for JazzCash | Credentials or public return URL missing | Set credentials + `SITE_URL` |
| JazzCash shows “Invalid hash” | Wrong salt, wrong mode, or fields changed after signing | Re-check `JAZZCASH_INTEGRITY_SALT` and `JAZZCASH_MODE` |
| Return page says “could not verify” | Tampering, wrong salt, or proxy rewriting the body | Check server logs for hash failure; ensure the body is passed through unchanged |
| Order stays `UNPAID` after a successful payment | IPN/return URL not whitelisted or unreachable | Confirm public HTTPS URLs and JazzCash merchant profile |
| Duplicate confirmation emails/updates | Not expected — idempotency guard | Check for a second integration still writing orders |
| Works in sandbox, fails live | Sandbox credentials still set | Swap credentials and set `JAZZCASH_MODE="live"` |
| Local test fails | JazzCash cannot reach `localhost` | Use an HTTPS tunnel and whitelist it |
| Result always `invalid` | `PAYMENT_TOKEN_SECRET` changed between redirect and verification | Keep the secret stable across deploys |

Logs to inspect:

- `JazzCash secure hash verification failed`
- `JazzCash amount mismatch`
- `JazzCash response did not include a response code`
- `JazzCash notification did not match an order`
- `JazzCash checkout initiation failed`

Secrets are stripped from stored/logged gateway payloads by `sanitizeGatewayFields()`. Customer names, emails, and phone numbers are never stored in the gateway payload.

---

## 9. Security notes

- The merchant password and integrity salt exist only in server env and server memory.
- The checkout HTML contains `pp_Password` because the JazzCash hosted form requires it; that page is served over HTTPS with `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`. It is never embedded in the React bundle.
- Signed fields are built from the **database order total**, not from client input.
- Result-page statuses are HMAC-signed so a forged URL cannot display a fake “paid” screen.
- Callback hash comparison is constant-time.
- IPN and return are rate-limited only by the platform; if abuse becomes a concern, add an edge/WAF rule. Invalid signatures are cheap to reject and never touch order state.
- Do not enable verbose request-body logging in production; it can expose `pp_Password`.

### Data stored

`PaymentTransaction` stores:

- `gatewayRef` = `pp_TxnRefNo`
- `status` = `UNPAID` / `PAID` / `FAILED`
- `amount` = PKR total
- `rawResponse` = sanitized request/callback snapshot (no password, no hash)
- `method` = `JAZZCASH`

No schema migration was required.

---

## 10. Go-live checklist

- [ ] Client checklist completed (`CLIENT-CREDENTIALS-CHECKLIST.md`)
- [ ] Live credentials installed; sandbox values removed
- [ ] `JAZZCASH_MODE="live"`
- [ ] `SITE_URL` = production HTTPS origin
- [ ] Production Return/IPN URLs whitelisted with JazzCash
- [ ] HTTPS certificate valid; no redirects that drop POST bodies
- [ ] `/api/payments/jazzcash/status` returns `configured: true, mode: live`
- [ ] Checkout shows JazzCash only when it is actually ready
- [ ] Small live payment succeeds → order `PAID` → refund completed
- [ ] Failed/cancelled live payment leaves order unpaid
- [ ] Duplicate IPN does not duplicate updates
- [ ] Client notified of the support/refund process
- [ ] `PAYMENT_TOKEN_SECRET` set to a unique production value
