/**
 * Webhook Signature Verification Example
 * Use this to verify Maalipay webhook signatures in your merchant application
 */

import crypto from 'crypto';
import express from 'express';

const app = express();
const WEBHOOK_SECRET = process.env.MAALIPAY_WEBHOOK_SECRET; // Get this from your webhook subscription

app.use(express.json());

/**
 * Verify webhook signature using HMAC SHA256
 */
function verifyWebhookSignature(payload, signature, secret) {
  if (!signature || !secret) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(signature, 'hex')
    );
  } catch (error) {
    return false;
  }
}

/**
 * Webhook endpoint
 */
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-maalipay-signature'];
  const event = req.headers['x-maalipay-event'];

  if (!signature) {
    return res.status(401).json({ error: 'Missing signature' });
  }

  // Verify signature
  if (!verifyWebhookSignature(req.body, signature, WEBHOOK_SECRET)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }

  // Handle webhook event
  const { event: eventType, payload, timestamp } = req.body;

  console.log(`Received webhook: ${eventType} at ${timestamp}`);

  switch (eventType) {
    case 'collection.succeeded':
      handleCollectionSucceeded(payload);
      break;
    case 'collection.failed':
      handleCollectionFailed(payload);
      break;
    case 'payout.succeeded':
      handlePayoutSucceeded(payload);
      break;
    case 'payout.failed':
      handlePayoutFailed(payload);
      break;
    case 'invoice.paid':
      handleInvoicePaid(payload);
      break;
    case 'subscription.renewed':
      handleSubscriptionRenewed(payload);
      break;
    default:
      console.log(`Unhandled event type: ${eventType}`);
  }

  // Always return 200 OK to acknowledge receipt
  res.status(200).json({ received: true });
});

function handleCollectionSucceeded(payload) {
  console.log('Payment succeeded:', payload.collection_id);
  // Update order status, notify user, etc.
}

function handleCollectionFailed(payload) {
  console.log('Payment failed:', payload.collection_id);
  // Handle failure, notify user, retry logic, etc.
}

function handlePayoutSucceeded(payload) {
  console.log('Payout succeeded:', payload.payout_id);
  // Update payout status in your system
}

function handlePayoutFailed(payload) {
  console.log('Payout failed:', payload.payout_id);
  // Handle payout failure, retry logic, etc.
}

function handleInvoicePaid(payload) {
  console.log('Invoice paid:', payload.invoice_id);
  // Mark invoice as paid, send receipt, etc.
}

function handleSubscriptionRenewed(payload) {
  console.log('Subscription renewed:', payload.subscription_id);
  // Update subscription, notify user, etc.
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Webhook server listening on port ${PORT}`);
});


