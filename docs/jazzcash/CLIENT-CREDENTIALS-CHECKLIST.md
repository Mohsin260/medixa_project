# JazzCash Payment Gateway — Client Credentials Checklist

**Purpose:** Everything Medixa needs from you (the merchant) to switch on JazzCash online payments on the Medixa storefront.

**Who fills this in:** The person who owns the JazzCash merchant account or can contact JazzCash merchant support.

**How to send it back:** Fill the tables below, then email them to your Medixa project contact. For the three secret values, send them through a password manager / secure note — not plain WhatsApp.

> ⚠️ **Never send JazzCash credentials in a public GitHub issue, website chat, or screenshot with visible values.**

---

## 1. At a glance — what we need

| # | Item | Why it is needed | Status |
|---|------|------------------|--------|
| 1 | JazzCash **Merchant ID** (sandbox + live) | Identifies your shop to JazzCash | ☐ |
| 2 | JazzCash **Merchant Password** (sandbox + live) | Authenticates the hosted checkout form | ☐ |
| 3 | JazzCash **Integrity Salt** (sandbox + live) | Signs every payment request/response (HMAC-SHA256) | ☐ |
| 4 | Confirmation of **enabled payment channels** | Wallet / card / voucher / mobile account | ☐ |
| 5 | **Whitelisted Return URL and IPN URL** | Where JazzCash sends the customer and payment notifications | ☐ |
| 6 | **Business KYC documents** (if not already submitted) | Required by JazzCash to activate live payments | ☐ |
| 7 | **Public website compliance pages** | JazzCash reviews these before live approval | ☐ |
| 8 | **Support contact details** shown on the website | Required for customer payment disputes | ☐ |

---

## 2. Credentials to provide

JazzCash usually issues **two separate sets**: one for testing (sandbox) and one for real payments (live/production). Please provide both. If you only have one set, tell us which one it is.

| Environment | Variable we set | Value |
|-------------|-----------------|-------|
| Sandbox | `JAZZCASH_MERCHANT_ID` | `MC________` |
| Sandbox | `JAZZCASH_PASSWORD` | `________________` |
| Sandbox | `JAZZCASH_INTEGRITY_SALT` | `________________` |
| Live | `JAZZCASH_MERCHANT_ID` | `MC________` |
| Live | `JAZZCASH_PASSWORD` | `________________` |
| Live | `JAZZCASH_INTEGRITY_SALT` | `________________` |

**Field definitions**

- **Merchant ID** — starts with `MC`, provided on the JazzCash merchant onboarding email/portal.
- **Merchant Password** — the password paired with that Merchant ID for the payment form. This is **not** your JazzCash app login password.
- **Integrity Salt** — a long random string used to sign the payment. Called *Integrity Salt* in newer JazzCash documentation and sometimes *Security Code* in older documents. Our integration accepts both names.

> If JazzCash gave you a single "Security Code" value instead of an "Integrity Salt", send it and tell us its exact label.

---

## 3. URLs to whitelist / register with JazzCash

JazzCash only accepts callbacks from URLs registered on your merchant profile. Please ask your JazzCash relationship manager to whitelist **exactly** these URLs (replace `https://medixa.pk` with the final production domain if it changes):

### Production (live)

| Purpose | URL |
|---------|-----|
| Customer return URL | `https://medixa.pk/api/payments/jazzcash/return` |
| Instant Payment Notification (IPN) | `https://medixa.pk/api/payments/jazzcash/ipn` |
| Website origin | `https://medixa.pk` |

### Sandbox / testing

| Purpose | URL |
|---------|-----|
| Customer return URL | `https://staging.medixa.pk/api/payments/jazzcash/return` |
| Instant Payment Notification (IPN) | `https://staging.medixa.pk/api/payments/jazzcash/ipn` |
| Website origin | `https://staging.medixa.pk` |

Notes:

- URLs **must be HTTPS** in production. JazzCash does not post live payments back to `http://` or `localhost`.
- If you do not have a staging domain, tell us and we will use a temporary HTTPS tunnel during acceptance testing.
- Some JazzCash onboarding forms call these fields **Return URL**, **Post Back URL**, or **IPN URL**. They map to the two rows above.
- If JazzCash requires an **allowed server IP**, send us the IP(s) they expect and confirm whether outbound requests must come from that IP.

---

## 4. Payment channels to enable

Tell us which options customers should see on the JazzCash page. Our default is to let JazzCash display all channels enabled on your merchant account.

| Channel | JazzCash code | Enable? |
|---------|---------------|---------|
| Mobile wallet (JazzCash / Easypaisa / Zindigi etc.) | `MWALLET` | ☐ Yes ☐ No |
| Debit / credit card | `MPAY` | ☐ Yes ☐ No |
| Voucher / over-the-counter (retailer) | `OTC` | ☐ Yes ☐ No |
| Let customer choose on JazzCash page (recommended) | *(blank)* | ☐ Yes |

Also confirm:

| Question | Answer |
|----------|--------|
| Currency of settlement | PKR (fixed) |
| Is 3-D Secure / OTP enabled for card payments? | ☐ Yes ☐ No |
| Do you accept international cards? | ☐ Yes ☐ No |
| Any minimum or maximum transaction amount? | ____________ |
| Refund policy timeframe (days) | ____________ |

---

## 5. Business documents (KYC)

JazzCash normally requires the following before live activation. Tick what you have already submitted; attach what is missing.

| Document | Details | Status |
|----------|---------|--------|
| Business registration / incorporation certificate | Company or sole-proprietor registration | ☐ Submitted ☐ Attached |
| NTN certificate | Tax registration | ☐ Submitted ☐ Attached |
| STRN / sales tax registration (if applicable) | | ☐ Submitted ☐ Attached |
| Owner / authorized signatory CNIC | Front and back, clear scan | ☐ Submitted ☐ Attached |
| Bank account maintenance letter | On bank letterhead, showing account title, IBAN, branch | ☐ Submitted ☐ Attached |
| Cancelled cheque | For the settlement account | ☐ Submitted ☐ Attached |
| Company profile / nature of business | 1-page description, products, expected volume | ☐ Submitted ☐ Attached |
| Website screenshots | Home, product, checkout, policy pages | ☐ Submitted ☐ Attached |
| Signed JazzCash merchant agreement | If not already signed | ☐ Submitted ☐ Attached |

**Settlement account details**

| Field | Value |
|-------|-------|
| Account title | |
| Bank name | |
| IBAN | |
| Branch | |
| Contact person for settlement issues | |
| Phone / email | |

---

## 6. Website compliance pages

JazzCash reviewers check that the store looks legitimate and that customers can find policies and support information. The Medixa site already has routes for these; please confirm the **content** is accurate and approved by your business:

| Page | URL | Confirmed? |
|------|-----|------------|
| Terms of service | `https://medixa.pk/terms-of-service` | ☐ |
| Privacy policy | `https://medixa.pk/privacy-policy` | ☐ |
| Refund / return policy | `https://medixa.pk/refund-policy` | ☐ |
| Shipping policy | `https://medixa.pk/shipping-policy` | ☐ |
| Contact page with physical address, phone, email | `https://medixa.pk/contact` | ☐ |
| About page | `https://medixa.pk/about` | ☐ |

Please also confirm the following are displayed on the website:

- [ ] Legal business name: ______________________
- [ ] Physical business address: ______________________
- [ ] Customer support phone: ______________________
- [ ] Customer support email: ______________________
- [ ] Prices shown in **PKR**
- [ ] Clear description of what is sold (medical apparel / scrubs)
- [ ] Delivery timelines and charges
- [ ] Refund and exchange process

---

## 7. Technical contact

| Question | Answer |
|----------|--------|
| Who is our contact at JazzCash for onboarding/whitelisting? | Name: ____________ Email: ____________ Phone: ____________ |
| Merchant account number / MID | ____________ |
| Is the merchant account already **live** or still in onboarding? | ☐ Live ☐ Onboarding ☐ Unknown |
| Sandbox access confirmed? | ☐ Yes ☐ No ☐ Not provided |
| Any IP allow-list required? | ☐ Yes (list: ____________) ☐ No |
| Do you receive JazzCash IPN emails/alerts today? | ☐ Yes ☐ No |

---

## 8. What happens after you send this

1. We add the credentials to the server environment (never to client-side code).
2. We switch the store to **sandbox mode** and run test payments with you.
3. We confirm the payment result page, order status, duplicate-callback handling, and failure cases.
4. After your sign-off, we switch to **live mode** and run one small real payment, then refund it.
5. JazzCash live payments go fully live.

Typical turnaround after all items are received: **1–2 business days** for sandbox, plus JazzCash's own review time for live activation.

---

## 9. Copy-paste email template

> **Subject:** Medixa — JazzCash Payment Gateway credentials and go-live details
>
> Hello JazzCash Merchant Support,
>
> We are integrating the JazzCash Hosted Checkout on our website **https://medixa.pk** (Medixa Essentials, medical apparel).
>
> Please provide / confirm the following for our merchant account:
>
> 1. Sandbox Merchant ID, Merchant Password, and Integrity Salt.
> 2. Live Merchant ID, Merchant Password, and Integrity Salt.
> 3. Whitelisting of these URLs:
>    - Return URL: `https://medixa.pk/api/payments/jazzcash/return`
>    - IPN URL: `https://medixa.pk/api/payments/jazzcash/ipn`
> 4. Confirmation that Mobile Wallet, Card, and Voucher channels are enabled.
> 5. Any server IP allow-list requirements.
> 6. A list of any KYC documents still outstanding for live activation.
>
> Our business details:
> - Legal name: ______________________
> - NTN: ______________________
> - STRN (if applicable): ______________________
> - Business address: ______________________
> - Support phone: ______________________
> - Support email: ______________________
>
> Please send the secret values through a secure channel. Kindly confirm receipt of this request and the expected activation timeline.
>
> Thank you,
> ______________________
> Medixa Essentials

---

## 10. Final internal checklist (Medixa team)

- [ ] `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT` set for sandbox
- [ ] `JAZZCASH_MODE="sandbox"` and `SITE_URL` set to the staging origin
- [ ] Return/IPN URLs reachable over public HTTPS
- [ ] Test payment succeeds and order becomes `PAID`
- [ ] Failed payment leaves order unpaid and shows the failure page
- [ ] Duplicate return + IPN does not double-confirm or corrupt the order
- [ ] Tampered amount/currency is rejected
- [ ] Live credentials swapped in and `JAZZCASH_MODE="live"`
- [ ] One small live payment completed and refunded
- [ ] Client sign-off recorded
