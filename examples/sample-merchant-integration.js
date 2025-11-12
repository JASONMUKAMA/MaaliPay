/**
 * Sample Merchant Integration Code
 * Demonstrates how to integrate with Maalipay Gateway
 */

import axios from 'axios';

const MAALIPAY_API_URL = process.env.MAALIPAY_API_URL || 'http://localhost:3000/v1';
const CLIENT_ID = process.env.MAALIPAY_CLIENT_ID;
const CLIENT_SECRET = process.env.MAALIPAY_CLIENT_SECRET;

// 1. Authenticate and get access token
async function getAccessToken() {
  const response = await axios.post(`${MAALIPAY_API_URL}/oauth/token`, {
    grant_type: 'client_credentials',
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET
  }, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });

  return response.data.access_token;
}

// 2. Create Invoice
async function createInvoice(token, merchantId) {
  const invoice = await axios.post(
    `${MAALIPAY_API_URL}/invoices/non-efris`,
    {
      merchant_id: merchantId,
      invoice_no: `INV-${Date.now()}`,
      amount: 50000,
      currency: 'UGX',
      recipient: {
        name: 'John Doe',
        mobile_number: '+256770000000',
        email: 'john@example.com'
      },
      due_date: '2025-12-31',
      payment_methods: ['mobile_money', 'card', 'wallet', 'qr'],
      callback_url: 'https://my-merchant.com/webhook'
    },
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': generateUUID()
      }
    }
  );

  return invoice.data;
}

// 3. Initiate Mobile Money Collection
async function collectPayment(token, merchantId, phoneNumber) {
  const collection = await axios.post(
    `${MAALIPAY_API_URL}/collections/mobile-money/initiate`,
    {
      merchant_id: merchantId,
      amount: 3200,
      currency: 'UGX',
      mobile_network: 'MTN',
      mobile_number: phoneNumber,
      reference: `REF-${Date.now()}`,
      callback_url: 'https://my-merchant.com/webhook'
    },
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': generateUUID()
      }
    }
  );

  return collection.data;
}

// 4. Handle Webhook
import express from 'express';
import crypto from 'crypto';

const app = express();
app.use(express.json());

const WEBHOOK_SECRET = process.env.MAALIPAY_WEBHOOK_SECRET;

app.post('/webhook', (req, res) => {
  const signature = req.headers['x-maalipay-signature'];
  const payload = JSON.stringify(req.body);

  // Verify signature
  const expected = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(payload)
    .digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) {
    return res.status(401).send('Invalid signature');
  }

  // Handle event
  const { event, payload: data } = req.body;

  switch (event) {
    case 'collection.succeeded':
      console.log('Payment succeeded:', data);
      // Update your database, notify user, etc.
      break;
    case 'collection.failed':
      console.log('Payment failed:', data);
      break;
    case 'invoice.paid':
      console.log('Invoice paid:', data);
      break;
    default:
      console.log('Unknown event:', event);
  }

  res.status(200).send('ok');
});

// 5. Bulk Payout
async function bulkPayout(token, merchantId, payouts) {
  const bulk = await axios.post(
    `${MAALIPAY_API_URL}/payouts/bulk`,
    {
      merchant_id: merchantId,
      currency: 'UGX',
      batch_reference: `BATCH-${Date.now()}`,
      payouts: payouts,
      callback_url: 'https://my-merchant.com/webhook'
    },
    {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': generateUUID()
      }
    }
  );

  return bulk.data;
}

// Helper function
function generateUUID() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// Example usage
async function main() {
  try {
    const token = await getAccessToken();
    const merchantId = 'm_123';

    // Create invoice
    const invoice = await createInvoice(token, merchantId);
    console.log('Invoice created:', invoice.id);

    // Collect payment
    const collection = await collectPayment(token, merchantId, '+256770000000');
    console.log('Collection initiated:', collection.collection_id);

    // Bulk payout
    const payout = await bulkPayout(token, merchantId, [
      {
        destination: { type: 'mobile_money', network: 'MTN', number: '+2567A' },
        amount: 3000,
        reference: 'payout-1'
      },
      {
        destination: { type: 'mobile_money', network: 'AIRTEL', number: '+2567B' },
        amount: 4500,
        reference: 'payout-2'
      }
    ]);
    console.log('Bulk payout initiated:', payout.bulk_id);

  } catch (error) {
    console.error('Error:', error.response?.data || error.message);
  }
}

// Uncomment to run
// main();

export { getAccessToken, createInvoice, collectPayment, bulkPayout };

