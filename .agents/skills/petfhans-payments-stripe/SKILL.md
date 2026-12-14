---
name: petfhans-payments-stripe
description: >-
  Governs payment processing, Stripe SDK usage, deterministic UUID idempotency,
  webhook HMAC verification, and appointment status constraints in Petfhans.
  Use when modifying billing, checkout, refunds, or payment webhooks.
license: MIT
---

# Petfhans Payments & Stripe Integration Protocol

This skill governs all financial transactions, Stripe SDK usage, and billing lifecycle in Petfhans Platform.

## 1. Official SDK Instance vs. Raw Fetch

1. **Always Use Typed Stripe Client**:
   Never use raw `fetch('https://api.stripe.com/v1/...')`. Always import and use the centralized client from `@/lib/stripe`:
   ```ts
   import { getStripeClient } from '@/lib/stripe'
   const stripe = getStripeClient()
   ```
2. **Dynamic Payment Methods**:
   Never pass `payment_method_types: ['card']`. Omit this parameter entirely to allow Stripe Dashboard to dynamically present the best eligible payment methods (Cards, Apple Pay, Google Pay, Bizum, etc.).

---

## 2. Idempotency & Database Schema Invariants

1. **UUID Constraint on `payments.idempotency_key`**:
   In Petfhans PostgreSQL, `payments.idempotency_key` is of type `UUID`. Free-text strings like `cs_test_1234` or `pi_1234` will cause a database type error.
   Always convert external IDs using `toDeterministicUuid()`:
   ```ts
   import { createHash } from 'crypto'

   export function toDeterministicUuid(input: string): string {
     const hash = createHash('md5').update(input).digest('hex')
     const variant = ((parseInt(hash.substring(16, 17), 16) & 0x3) | 0x8).toString(16)
     return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(13, 16)}-${variant}${hash.substring(17, 20)}-${hash.substring(20, 32)}`
   }
   ```

2. **Appointment Status Invariants**:
   Postgres constraint `status` in `appointments` only permits:
   - `pending` (newly booked, awaiting checkout/confirmation)
   - `confirmed` (payment processed or approved)
   - `cancelled` (user or vet cancelled)
   - `completed` (consultation finalized)
   - `expired` (unpaid hold expired)

---

## 3. Tester & $0 Bypass Rules

1. **Free Invoices**:
   If `profile.is_tester === true` or the calculated total is `0` (e.g. promotional consultation or test run):
   - Bypass Stripe Checkout session creation entirely.
   - Record the invoice directly as `status: 'paid'`.
   - Update appointment directly to `status: 'confirmed'`.
   - Use gateway reference `'tester-bypass'` or `'zero-amount-bypass'`.

---

## 4. Webhook Security & Verification

1. **HMAC Signature Verification**:
   All webhooks at `/api/webhooks/payments` must be cryptographically validated with `stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)`.
2. **Fail-Closed on Missing Secrets**:
   If `STRIPE_WEBHOOK_SECRET` is missing, reject requests with `503 Service Unavailable`.
3. **Idempotent Webhook Processing**:
   Check if the target invoice is already `paid` before performing state updates to prevent duplicate notification triggers.

---

## 5. Refunds & Rollbacks

When processing appointment refunds:
1. Use `stripe.refunds.create({ payment_intent: paymentIntentId, reason: 'requested_by_customer' })`.
2. If the payment was a simulated/tester bypass (`tester-bypass`), update the local record to `refunded` without calling Stripe.
3. If Stripe fails or network times out, mark record as `refund_failed` and output `[SUPPORT AUDIT REQUIRED]` logs.
