# Maalipay Integration Guide

This guide helps you integrate Maalipay Payment Gateway into your application.

## Table of Contents

1. [Quick Integration Steps](#quick-integration-steps)
2. [Authentication](#authentication)
3. [Payment Collection](#payment-collection)
4. [Invoicing](#invoicing)
5. [Payouts](#payouts)
6. [Webhooks](#webhooks)
7. [Error Handling](#error-handling)
8. [Testing](#testing)

## Quick Integration Steps

1. **Get API Credentials**
   - Contact Maalipay to get your `client_id` and `client_secret`
   - You'll also receive your `merchant_id`

2. **Set Up Environment**
   ```bash
   export MAALIPAY_API_URL=https://api.maalipay.example/v1
   export MAALIPAY_CLIENT_ID=your_client_id
   export MAALIPAY_CLIENT_SECRET=your_secret
   ```

3. **Install SDK (if available)**
   ```bash
   npm install @maalipay/sdk
   ```

4. **Start Integrating**
   - See examples below for common flows

## Authentication

Every API request requires an OAuth2 access token.

```javascript
// Get access token
const response = await fetch('https://api.maalipay.example/v1/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: process.env.MAALIPAY_CLIENT_ID,
    client_secret: process.env.MAALIPAY_CLIENT_SECRET
  })
});

const { access_token } = await response.json();
```

**Token expires in 1 hour** - implement token refresh logic in production.

## Payment Collection

### Mobile Money Collection

Collect payments from MTN or Airtel mobile money:

```javascript
async function collectMobileMoney(amount, phoneNumber, network = 'MTN') {
  const idempotencyKey = generateUUID(); // Important for retries
  
  const response = await fetch('https://api.maalipay.example/v1/collections/mobile-money/initiate', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': idempotencyKey
    },
    body: JSON.stringify({
      merchant_id: 'm_123',
      amount: 3200,
      currency: 'UGX',
      mobile_network: network,
      mobile_number: phoneNumber,
      reference: `ORDER-${Date.now()}`,
      callback_url: 'https://yoursite.com/webhook'
    })
  });

  const collection = await response.json();
  
  // Status: PENDING
  // User receives prompt on their phone
  // Webhook will be sent when payment completes
  return collection;
}
```

### Card Payment

1. Create payment intent:
```javascript
const intent = await fetch('https://api.maalipay.example/v1/collections/card/create-intent', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': generateUUID()
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    amount: 100.50,
    currency: 'USD',
    return_url: 'https://yoursite.com/3ds/return'
  })
});
```

2. Redirect user to 3DS authentication
3. After 3DS, confirm payment:
```javascript
await fetch('https://api.maalipay.example/v1/collections/card/confirm', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    payment_intent: intent.payment_intent,
    confirmation_data: { /* 3DS data */ }
  })
});
```

## Invoicing

### Create Invoice

```javascript
// Non-EFRIS Invoice (for individuals/SMEs)
const invoice = await fetch('https://api.maalipay.example/v1/invoices/non-efris', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': generateUUID()
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    invoice_no: 'INV-2025-001',
    amount: 50000,
    currency: 'UGX',
    recipient: {
      name: 'John Doe',
      mobile_number: '+256770000000',
      email: 'john@example.com'
    },
    due_date: '2025-12-31',
    payment_methods: ['mobile_money', 'card', 'wallet', 'qr']
  })
});
```

### EFRIS Invoice (B2B/B2G)

```javascript
const efrisInvoice = await fetch('https://api.maalipay.example/v1/invoices/efris', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': generateUUID()
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    amount: 100000,
    currency: 'UGX',
    recipient_tax_id: 'TIN123456',
    line_items: [
      {
        description: 'Consultancy Service',
        quantity: 1,
        unit_price: 100000
      }
    ],
    due_date: '2025-12-31'
  })
});
```

### Get QR Code for Invoice

```javascript
const qr = await fetch(`https://api.maalipay.example/v1/invoices/${invoiceId}/qr`, {
  headers: {
    'Authorization': `Bearer ${accessToken}`
  }
});

const { qr_code, qr_url } = await qr.json();
// Display qr_code as image or redirect to qr_url
```

## Payouts

### Single Payout

```javascript
const payout = await fetch('https://api.maalipay.example/v1/payouts', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': generateUUID()
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    amount: 5000,
    currency: 'UGX',
    destination: {
      type: 'mobile_money',
      network: 'MTN',
      number: '+256770000000'
    },
    reference: 'payout-001'
  })
});
```

### Bulk Payout

```javascript
const bulkPayout = await fetch('https://api.maalipay.example/v1/payouts/bulk', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': generateUUID()
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    currency: 'UGX',
    batch_reference: 'payroll-2025-09',
    payouts: [
      {
        destination: { type: 'mobile_money', network: 'MTN', number: '+2567A' },
        amount: 3000,
        reference: 'emp1'
      },
      {
        destination: { type: 'mobile_money', network: 'AIRTEL', number: '+2567B' },
        amount: 4500,
        reference: 'emp2'
      }
    ],
    callback_url: 'https://yoursite.com/webhook'
  })
});
```

## Webhooks

### Set Up Webhook Endpoint

1. Register webhook URL:
```javascript
await fetch('https://api.maalipay.example/v1/webhooks/subscriptions', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${accessToken}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    merchant_id: 'm_123',
    url: 'https://yoursite.com/webhook',
    events: [
      'collection.succeeded',
      'collection.failed',
      'payout.succeeded',
      'invoice.paid'
    ]
  })
});
```

2. Handle webhook events (see `examples/webhook-verification.js`):

```javascript
app.post('/webhook', (req, res) => {
  const signature = req.headers['x-maalipay-signature'];
  
  // Verify signature
  if (!verifySignature(req.body, signature, webhookSecret)) {
    return res.status(401).send('Invalid signature');
  }

  const { event, payload } = req.body;

  switch (event) {
    case 'collection.succeeded':
      // Update order status, send confirmation email
      handlePaymentSuccess(payload);
      break;
    case 'collection.failed':
      // Notify user, update order status
      handlePaymentFailure(payload);
      break;
    // ... other events
  }

  res.status(200).send('ok'); // Always return 200
});
```

### Webhook Events

- `collection.initiated` - Collection request started
- `collection.succeeded` - Payment completed
- `collection.failed` - Payment failed
- `collection.expired` - Collection request expired
- `payout.succeeded` - Payout completed
- `payout.failed` - Payout failed
- `invoice.paid` - Invoice paid
- `subscription.renewed` - Subscription renewed
- `subscription.cancelled` - Subscription cancelled

## Error Handling

All errors follow this structure:

```json
{
  "error": "error_code",
  "message": "Human-readable error message",
  "code": "ERR_CODE"
}
```

### Common Error Codes

- `ERR_UNAUTHORIZED` (401) - Invalid or expired token
- `ERR_FORBIDDEN` (403) - Insufficient permissions
- `ERR_NOT_FOUND` (404) - Resource not found
- `ERR_INVALID_AMOUNT` (400) - Invalid amount
- `ERR_INSUFFICIENT_BALANCE` (400) - Insufficient wallet balance
- `ERR_RATE_LIMIT` (429) - Too many requests
- `ERR_INVALID_IDEMPOTENCY_KEY` (400) - Invalid idempotency key format

### Retry Logic

- **4xx errors**: Don't retry (client error)
- **5xx errors**: Retry with exponential backoff
- **429 Rate Limit**: Retry after `Retry-After` header

### Idempotency

Always use `Idempotency-Key` header for money-moving operations:

```javascript
const idempotencyKey = generateUUID();
// Use same key for retries - won't create duplicate transactions
```

## Testing

### Sandbox Mode

The gateway includes built-in sandbox mode for testing without provider credentials:

```bash
# Set in environment
export SANDBOX_MODE=true
```

**Sandbox Features:**
- Returns mock responses when provider credentials aren't configured
- Safe for testing all API flows
- No real money transactions

### PowerShell Test Harness

Run the included script to exercise key flows end‑to‑end locally:

```powershell
./test-api.ps1
# Validates: health, token, wallet create/balance, non‑EFRIS invoice
# Collection uses mocked provider responses until real credentials are added
```

### Test Scenarios

1. **Successful Payment**:
   - Use test phone numbers provided by MTN/Airtel sandbox
   - Or use mock mode (no credentials) - payments auto-approve

2. **Failed Payment**:
   - Test with invalid phone numbers
   - Test with insufficient balance scenarios
   - Test with expired collection requests

3. **Webhook Testing**:
   - Use tools like ngrok to expose local endpoint
   - Or use the web interface to monitor webhook deliveries

### Integration Checklist

**Before Production:**
- [ ] OAuth2 authentication working
- [ ] Mobile money collection tested in sandbox
- [ ] Card payment flow tested
- [ ] Invoice creation tested (both EFRIS and Non-EFRIS)
- [ ] QR code generation tested
- [ ] Webhook signature verification working
- [ ] Error handling implemented
- [ ] Idempotency keys used for all money operations
- [ ] Reconciliation reports reviewed
- [ ] Production credentials obtained and configured
- [ ] Rate limits understood and handled
- [ ] Load testing completed
- [ ] Security audit passed

## 🚀 What's Next

After completing your integration:

1. **Provider Setup**: Obtain and configure production credentials
   - See `README.md` → "What's Next" for detailed instructions
   - Replace mock adapters with actual provider implementations

2. **Testing**: Comprehensive testing before production
   - Unit tests for all payment flows
   - Integration tests with sandbox providers
   - Load testing for expected traffic

3. **Production Deployment**: Follow deployment checklist
   - See `README.md` → "What's Next" → "Phase 3: Production Deployment"
   - Set up monitoring, backups, and security measures

## Support

- **API Documentation**: `api/openapi.yaml` (OpenAPI 3.0 spec)
- **Web Interface**: `http://localhost:3000` (for testing)
- **User Guide**: `WEB_INTERFACE_GUIDE.md` (web interface documentation)
- **Project Overview**: `PROJECT_SUMMARY.md` (complete deliverables)
- **Support Email**: api@maalipay.example
- **Status Page**: https://status.maalipay.example

