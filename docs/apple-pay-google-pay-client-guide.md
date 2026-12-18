# Adding Apple Pay & Google Pay to Medixa — Client Guide

This guide explains in simple terms how **Apple Pay** and **Google Pay** work, what accounts and documents are needed from your side, and the exact steps to launch them on the **Medixa** online store.

---

## 1. How Apple Pay & Google Pay Work (Simple Overview)

Think of **Apple Pay** and **Google Pay** as **digital wallets**, not banks:
- When a customer taps **Apple Pay** or **Google Pay** at checkout, their phone securely shares an encrypted card token (so they don't have to type their 16-digit card number).
- However, Apple and Google **do not process the money themselves or deposit it into your bank account**.
- To actually receive the money in your bank account, Medixa must connect through a **Payment Gateway (Payment Processor / Bank)**.

> **In short:** Customer's Phone (Apple Pay / Google Pay) → **Payment Gateway (Bank / PSP)** → **Your Business Bank Account**.

---

## 2. Which Payment Gateway Should Medixa Use?

Because global gateways like Stripe and PayPal do not directly support Pakistan-registered businesses, you have two main options:

### Option A: Pakistani Payment Gateway (Recommended for PKR Settlement)
If you want money deposited directly in **PKR** into your **Pakistani business bank account**:
- **Google Pay:** Supported by Pakistani payment providers such as **PayFast**, **XPay**, and **Bank Alfalah IPG**.
- **Apple Pay:** Supported by **Bank Alfalah IPG** for Pakistani merchants (we can also confirm latest Apple Pay availability with **PayFast**, **XPay**, or **Safepay** when applying).

### Option B: International Payment Gateway (If You Have a Foreign Company)
If you already own a registered company and bank account in the **USA, UK, or UAE**:
- **Stripe** supports **both Apple Pay and Google Pay** together in a single setup.

---

## 3. What You (The Client) Need to Provide

Before we can connect Apple Pay and Google Pay to Medixa, we need the following from your side:

### A. Business & Bank Onboarding (For the Payment Gateway)
1. **Business Registration Documents:** NTN certificate, SECP/business registration (or sole proprietorship details), and owner's CNIC.
2. **Business Bank Account:** Your Pakistani business bank account **IBAN** where customer payments will be settled.
3. **Live Website Domain with SSL (`https://`):** Your live domain (for example, `https://medixa.pk`). *Apple Pay and Google Pay cannot go live on a local test link or without HTTPS security.*
4. **Gateway Account Credentials:** Once the payment provider approves your merchant account, they will give you **Sandbox (Test)** and **Live** API keys/Merchant IDs to share with the development team.

*(Note: Standard store policy pages—Terms, Privacy, Refund, and Shipping—are already built into your Medixa website, which helps speed up bank/gateway approval.)*

### B. Apple Pay Requirements
- **Apple Developer Account ($99/year):** Required if you want the Apple Pay button directly on your Medixa checkout page. *(Note: Some local banks/gateways handle Apple Pay on their own hosted payment page, which may not require a separate Apple Developer account—we will confirm this with your chosen provider.)*
- **Domain Verification:** Apple provides a small verification file that we upload to your website (`https://medixa.pk/.well-known/...`) to prove you own `medixa.pk`.
- **Apple Pay Merchant ID & Certificate:** Created inside the Apple Developer account and linked with your payment gateway.

### C. Google Pay Requirements
- **Google Pay & Wallet Console Registration (Free):** There is **no annual fee** for Google Pay. Registering gives you a **Google Merchant ID** for live payments.
- **Approval Screenshots:** Before switching Google Pay from test mode to live mode, Google reviews screenshots of your checkout page to confirm the button looks clean and follows their branding rules.

---

## 4. What Happens on Medixa Once Connected?

Once your gateway and wallet accounts are approved, here is how we will set it up on your website:

1. **Admin Panel Controls:**
   - You will get **Apple Pay** and **Google Pay** ON/OFF switches inside **Admin Dashboard → Store Settings → Payment Gateways & Options**, just like COD, JazzCash, and Bank Account.
2. **Customer Checkout Experience:**
   - Customers on **iPhone / Safari** will see the **Apple Pay** button.
   - Customers on **Android / Chrome** will see the **Google Pay** button.
   - **Instant Confirmation:** Unlike Bank Deposit or manual JazzCash transfers, Apple Pay and Google Pay verify payment automatically—customers **do not** need to upload a receipt screenshot.
   - Orders are automatically marked **Paid** and **Confirmed** in your Admin Dashboard, and your notification email receives the order right away.

---

## 5. Step-by-Step Checklist to Get Started

| Step | Action | Who Handles It |
| :--- | :--- | :--- |
| **1** | Decide between a **Pakistani Gateway** (PKR) or **International Gateway** (if foreign company) | Client |
| **2** | Apply for a merchant account with the chosen Payment Gateway (e.g., Bank Alfalah IPG, PayFast, or XPay) and confirm both **Apple Pay** & **Google Pay** are enabled on your plan | Client |
| **3** | Register for **Google Pay Console** (free) and, if required by the gateway, **Apple Developer Account** ($99/year) | Client |
| **4** | Share Sandbox & Live Merchant credentials with the developer | Client |
| **5** | Host Apple domain verification, integrate Apple Pay & Google Pay in Checkout + Admin Settings, and test end-to-end | Developer |
| **6** | Submit checkout screenshots to Google Pay for live approval and switch from Test to Live mode | Developer & Client |

---

## 6. Three Quick Decisions Needed From You

To proceed with the exact setup, please confirm:
1. **Where should payments be deposited?** (A Pakistani bank account in PKR, or an international US/UK/UAE business account?)
2. **Which payment provider do you prefer** to apply with (or do you already have an account with Bank Alfalah, PayFast, XPay, Safepay, or Stripe)?
3. **Checkout style:** Do you want the **Apple Pay / Google Pay buttons directly inside Medixa's checkout page**, or is redirecting to the **bank/gateway's secure payment page** acceptable if it simplifies Apple Pay approval?
