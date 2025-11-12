# Maalipay Payment Gateway

A complete, production-ready payment gateway implementation supporting mobile money (MTN, Airtel), card payments (VISA, Mastercard), EFRIS invoicing, wallet transfers, bulk payouts, subscriptions, KYC onboarding, and webhooks.

## Features

- **Payment Collection**: Mobile money (MTN, Airtel), Card payments (VISA/Mastercard), Wallet-to-wallet transfers
- **Invoicing**: EFRIS-compliant invoices (B2B/B2G) and Non-EFRIS invoices (SMEs/Individuals)
- **Payouts**: Single and bulk payouts to mobile money, banks (RTGS), and wallets
- **Subscriptions**: Recurring billing with plans, trials, and bundles
- **KYC Onboarding**: Tiered KYC levels (Tier 1, 2, 3) with document verification
- **QR Payments**: Generate and scan QR codes for instant payments
- **Webhooks**: Event-driven notifications with retry logic and signature verification
- **Reconciliation**: Daily transaction reconciliation and reporting
- **Security**: OAuth2 JWT authentication, idempotency keys, rate limiting, PCI-compliant design

## Architecture

- **API Gateway**: Express.js REST API with OpenAPI 3.0 specification
- **Database**: PostgreSQL for primary data, Redis for caching/idempotency
- **Adapters**: Modular adapter pattern for payment providers (MTN, Airtel, Card processors, EFRIS, Banks)
- **Webhooks**: Asynchronous delivery with exponential backoff retry
- **Ledger**: Immutable audit ledger for all financial transactions

### Optional/Recommended (included for local/testing)
- **NGINX reverse proxy** in Docker (`http://localhost:8880` → API `:3100`)
- **Prometheus metrics** exposed at `GET /metrics` (use Prometheus to scrape)
- **RabbitMQ** service with client stubs (`amqplib`) for future queues
- **Prisma** client generated for typed DB access (alongside existing SQL)

## Quick Start

### Option 1: Docker (Recommended - Easiest)

**Perfect for testing and development:**

```powershell
# Start everything (PostgreSQL, Redis, API)
.\start-docker.ps1
```

Or manually:
```bash
docker-compose up --build
```

**What happens:**
- ✅ PostgreSQL database starts automatically
- ✅ Redis starts (for caching/idempotency)
- ✅ API server starts
- ✅ NGINX reverse proxy starts (port 8880)
- ✅ RabbitMQ (management at http://localhost:15683 user/pass: guest/guest)
- ✅ Database migrations run automatically
- ✅ Test data seeded (merchant, wallet, subscription)

**Access:**
- API: `http://localhost:3100`
- Proxy: `http://localhost:8880` (via NGINX)
- Web Interface: `http://localhost:3100` (open in browser)

### Option 2: Node.js Directly

**Prerequisites:**
- Node.js 18+ (download from https://nodejs.org/)
- PostgreSQL 14+ (download from https://www.postgresql.org/download/windows/)
- Redis 6+ (optional, for idempotency caching)

**Steps:**

1. **Install dependencies:**
```bash
npm install
```

2. **Set up environment variables:**
```bash
# Create .env file with:
DB_HOST=localhost
DB_PORT=5432
DB_NAME=maalipay
DB_USER=postgres
DB_PASSWORD=postgres
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key-here
SANDBOX_MODE=true
```

3. **Run database migrations:**
```bash
npm run migrate
```

4. **Seed test data (optional):**
```bash
npm run seed
```

5. **Start the server:**
```bash
npm start
# Or for development with auto-reload:
npm run dev
```

The API will be available at `http://localhost:3000`

## Environment Variables

See `.env.example` for all required environment variables. Key ones include:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` - PostgreSQL connection
- `REDIS_URL` - Redis connection (optional)
- `JWT_SECRET` - Secret for signing JWT tokens
- `DATABASE_URL` - Prisma/Postgres URL (in docker-compose for local)
- `RABBITMQ_URL` - e.g., `amqp://rabbitmq:5672`
- `MTN_API_KEY`, `MTN_API_SECRET` - MTN Mobile Money credentials
- `AIRTEL_CLIENT_ID`, `AIRTEL_CLIENT_SECRET` - Airtel Money credentials
- `CARD_PROCESSOR_API_KEY` - Card processor (PSP) credentials
- `EFRIS_MERCHANT_TIN`, `EFRIS_API_KEY` - URA EFRIS credentials
- `SANDBOX_MODE=true` - Enable sandbox mode for testing

## Web Interface 🎨

**Visual API Testing Dashboard - No Code Required!**

Test all API endpoints with a professional web interface that includes:
- ✅ Modern dashboard with sidebar navigation
- ✅ Toast notifications for real-time feedback
- ✅ Auto-fill features (wallet IDs, invoice IDs)
- ✅ Smart invoice number generation
- ✅ QR code generation and display
- ✅ Token management (auto-saved)
- ✅ Transaction history viewer

**Quick Start:**
1. **Open** `http://localhost:3000` in your browser
2. Connection automatically tests - should show **"Connected"** (green badge)
3. Click **"Get Access Token"** button (uses test credentials: `m_test` / `test_secret_123`)
4. Start testing! Navigate using the sidebar:
   - **Dashboard** - Overview and configuration
   - **Wallets** - Create wallets and check balances
   - **Invoices** - Create invoices and generate QR codes
   - **Collections** - Request mobile money payments
   - **Payouts** - Send money to mobile/wallets
   - **Transactions** - View transaction history
   - **Settings** - Configure API credentials

**Complete Guide:** See [`WEB_INTERFACE_GUIDE.md`](WEB_INTERFACE_GUIDE.md) for detailed user documentation

---

## API Documentation 📚

**Interactive API Documentation** - Browse and test all endpoints with Swagger UI!

### Access Documentation

1. **Interactive Swagger UI** (Recommended)
   - URL: `http://localhost:3000/api-docs.html`
   - Features:
     - ✅ Browse all endpoints
     - ✅ Try it out - test API calls directly
     - ✅ View request/response schemas
     - ✅ Authorize and test with authentication
     - ✅ Download OpenAPI spec

2. **OpenAPI Specification (YAML)**
   - URL: `http://localhost:3000/api/openapi.yaml`
   - Use with:
     - Postman (import the YAML)
     - Swagger Editor (online)
     - Any OpenAPI-compatible tool

3. **API Information**
   - URL: `http://localhost:3000/api`
   - Returns JSON with all endpoints and documentation links

### Quick Start with API Docs

1. **Open** `http://localhost:3000/api-docs.html` in your browser
2. **Click "Authorize"** button (top right)
3. **Enter your credentials:**
   - Use test credentials: `m_test` / `test_secret_123`
   - Or your actual `client_id` and `client_secret`
4. **Browse endpoints** - Click any endpoint to expand
5. **Try it out** - Click "Try it out", fill parameters, click "Execute"

### Base URLs

- **Local Development**: `http://localhost:3000/v1`
- **Production**: `https://api.maalipay.example/v1`
- **Sandbox**: `https://sandbox.api.maalipay.example/v1`

## Authentication

Maalipay uses OAuth2 client credentials flow:

```bash
# Get access token
curl -X POST http://localhost:3000/v1/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=your_client_id&client_secret=your_secret"
```

Use the returned `access_token` in subsequent requests:
```
Authorization: Bearer <access_token>
```

## Sample Workflows

### 1. Create a Merchant

```bash
curl -X POST http://localhost:3000/v1/merchants \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Corp",
    "contact_email": "merchant@acme.com"
  }'
```

### 2. Create a Wallet

```bash
curl -X POST http://localhost:3000/v1/wallets \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "owner_id": "user_123",
    "currency": "UGX",
    "type": "personal"
  }'
```

### 3. Initiate Mobile Money Collection

```bash
curl -X POST http://localhost:3000/v1/collections/mobile-money/initiate \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{
    "merchant_id": "m_123",
    "amount": 3200,
    "currency": "UGX",
    "mobile_network": "MTN",
    "mobile_number": "+256770000000",
    "reference": "INV-001",
    "callback_url": "https://merchant.com/webhook"
  }'
```

### 4. Create Non-EFRIS Invoice

```bash
curl -X POST http://localhost:3000/v1/invoices/non-efris \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{
    "merchant_id": "m_123",
    "invoice_no": "INV-2025-010",
    "amount": 50000,
    "currency": "UGX",
    "recipient": {
      "name": "Jane Doe",
      "mobile_number": "+2567XXXXXX",
      "email": "jane@example.com"
    },
    "due_date": "2025-09-30"
  }'
```

### 5. Create EFRIS Invoice

```bash
curl -X POST http://localhost:3000/v1/invoices/efris \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{
    "merchant_id": "m_123",
    "amount": 100000,
    "currency": "UGX",
    "recipient_tax_id": "TIN123456",
    "line_items": [
      {
        "description": "Consultancy Service",
        "quantity": 1,
        "unit_price": 100000
      }
    ],
    "due_date": "2025-09-30"
  }'
```

### 6. Bulk Payout

```bash
curl -X POST http://localhost:3000/v1/payouts/bulk \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $(uuidgen)" \
  -d '{
    "merchant_id": "m_123",
    "currency": "UGX",
    "batch_reference": "bulk-20250916",
    "payouts": [
      {
        "destination": {
          "type": "mobile_money",
          "network": "MTN",
          "number": "+2567A"
        },
        "amount": 3000,
        "reference": "payout-1"
      },
      {
        "destination": {
          "type": "mobile_money",
          "network": "AIRTEL",
          "number": "+2567B"
        },
        "amount": 4500,
        "reference": "payout-2"
      }
    ]
  }'
```

## Integration Notes

### Mobile Money Integration (MTN/Airtel)

1. **Obtain API Credentials**:
   - Register as a merchant/aggregator with MTN Mobile Money
   - Register with Airtel Money
   - Obtain API keys, secrets, and callback URLs

2. **Configure Environment**:
   ```
   MTN_API_KEY=your_mtn_key
   MTN_API_SECRET=your_mtn_secret
   MTN_SANDBOX_URL=https://sandbox.mtn.com/api
   MTN_PRODUCTION_URL=https://api.mtn.com
   
   AIRTEL_CLIENT_ID=your_client_id
   AIRTEL_CLIENT_SECRET=your_client_secret
   AIRTEL_SANDBOX_URL=https://sandbox.airtel.com/api
   AIRTEL_PRODUCTION_URL=https://api.airtel.com
   ```

3. **Implement Adapters**:
   - Update `src/adapters/mobileMoney.js` with actual API calls
   - Implement push collection and payout flows
   - Handle provider callbacks/webhooks

### Card Payments (VISA/Mastercard)

1. **Choose a PSP/Acquirer**:
   - Integrate with a Payment Service Provider (Stripe, Paystack, Flutterwave, etc.)
   - Or integrate directly with an Acquirer if you have BIN sponsorship

2. **Configure**:
   ```
   CARD_PROCESSOR_API_KEY=your_psp_key
   CARD_PROCESSOR_SANDBOX_URL=https://api.stripe.com/v1
   CARD_PROCESSOR_PRODUCTION_URL=https://api.stripe.com/v1
   ```

3. **Implement 3DS Flow**:
   - Update `src/adapters/cardProcessor.js`
   - Implement 3DS2 authentication
   - Handle tokenization (PCI SAQ A compliance)

### URA EFRIS Integration

1. **Obtain EFRIS Credentials**:
   - Register with Uganda Revenue Authority (URA)
   - Obtain Merchant TIN and API credentials
   - Obtain digital certificates for XML signing

2. **Configure**:
   ```
   EFRIS_MERCHANT_TIN=your_tin
   EFRIS_API_KEY=your_key
   EFRIS_CERTIFICATE_PATH=/path/to/cert.pem
   EFRIS_PRIVATE_KEY_PATH=/path/to/private.key
   EFRIS_SANDBOX_URL=https://sandbox.efris.go.ug/api
   EFRIS_PRODUCTION_URL=https://efris.go.ug/api
   ```

3. **Implement EFRIS Adapter**:
   - Update `src/adapters/efrisAdapter.js`
   - Implement signed XML generation
   - Handle EFRIS API responses and error codes

### Bank/RTGS Integration

1. **Connect to RTGS Network**:
   - Obtain RTGS API credentials
   - Configure bank codes and account mappings

2. **Configure**:
   ```
   RTGS_API_KEY=your_rtgs_key
   RTGS_MERCHANT_ID=your_merchant_id
   RTGS_SANDBOX_URL=https://sandbox.rtgs.ug/api
   RTGS_PRODUCTION_URL=https://rtgs.ug/api
   ```

3. **Implement Bank Adapter**:
   - Update `src/adapters/bankAdapter.js`
   - Handle RTGS submission and reconciliation

## Webhooks

### Register Webhook Subscription

```bash
curl -X POST http://localhost:3000/v1/webhooks/subscriptions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "merchant_id": "m_123",
    "url": "https://merchant.com/webhook",
    "events": [
      "collection.succeeded",
      "collection.failed",
      "payout.succeeded",
      "invoice.paid"
    ]
  }'
```

### Webhook Signature Verification

Webhooks are signed with HMAC SHA256. Verify signatures:

```javascript
const crypto = require('crypto');

function verifyWebhookSignature(payload, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(JSON.stringify(payload))
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(expected),
    Buffer.from(signature)
  );
}
```

### Supported Events

- `collection.initiated` - Collection request started
- `collection.succeeded` - Collection completed successfully
- `collection.failed` - Collection failed
- `collection.expired` - Collection request expired
- `payout.succeeded` - Payout completed
- `payout.failed` - Payout failed
- `invoice.paid` - Invoice paid
- `subscription.created` - Subscription created
- `subscription.renewed` - Subscription renewed
- `subscription.cancelled` - Subscription cancelled

## Idempotency

All money-moving operations (collections, payouts, transfers) support idempotency using the `Idempotency-Key` header:

```bash
curl -X POST http://localhost:3000/v1/collections/mobile-money/initiate \
  -H "Idempotency-Key: 123e4567-e89b-12d3-a456-426614174000" \
  ...
```

The same key used twice will return the same response without duplicate processing.

## Testing

### Sandbox Mode

Set `SANDBOX_MODE=true` in `.env` to enable sandbox mode. Providers will return mock responses when credentials are not configured.

### Quick E2E Smoke Tests (PowerShell)

```powershell
./test-api.ps1
# Runs: health, oauth token, wallet create, non‑EFRIS invoice, wallet balance
# Mobile money collect uses mocked provider response until credentials are supplied
```

### Unit Tests

```bash
npm test
```

### Integration Tests

Run end-to-end tests against the API:

```bash
# Start server
npm start

# Run integration tests (in another terminal)
npm run test:integration
```

## Database Schema

The complete schema is defined in `src/db/schema.sql`. Key tables:

- `merchants` - Merchant accounts
- `wallets` - User wallets with KYC levels
- `transactions` - All payment transactions
- `invoices` - EFRIS and Non-EFRIS invoices
- `payout_batches` - Bulk payout batches
- `payout_lines` - Individual payout lines
- `subscriptions` - User subscriptions
- `kyc_submissions` - KYC document submissions
- `webhook_subscriptions` - Merchant webhook configurations
- `audit_ledger` - Immutable audit trail

## Security Best Practices

1. **PCI Compliance**: Use hosted checkout/tokenization to minimize PCI scope (SAQ A)
2. **TLS**: Enforce TLS 1.2+ for all endpoints
3. **Rate Limiting**: Configured per merchant and IP
4. **Secret Management**: Use environment variables, never commit secrets
5. **Audit Logging**: All financial operations logged to immutable ledger
6. **KYC/AML**: Enforce tiered limits and document retention

## 🚀 What's Next - Implementation Roadmap

### ✅ Phase 0: Current Status (COMPLETE)
- ✅ Complete API specification (OpenAPI 3.0)
- ✅ Full server implementation with all routes
- ✅ Database schema and migrations
- ✅ Web interface for testing
- ✅ All adapter interfaces (with mock/sandbox mode)
- ✅ Documentation and examples

### Phase 1: Provider Integration (Weeks 1-4)

**Priority Order:**

1. **Mobile Money (MTN & Airtel)** - High Priority
   - Obtain API credentials from MTN Mobile Money
   - Obtain API credentials from Airtel Money
   - Update `src/adapters/mobileMoney.js` with actual API calls
   - Test in sandbox environment
   - Configure webhook endpoints for payment callbacks

2. **Card Processor** - High Priority
   - Choose PSP (Stripe, Paystack, Flutterwave, or direct Acquirer)
   - Update `src/adapters/cardProcessor.js` with PSP API
   - Implement 3DS2 authentication flow
   - Test tokenization (PCI SAQ A compliance)
   - Configure hosted checkout URLs

3. **EFRIS Integration** - Medium Priority (for B2B/B2G merchants)
   - Register with Uganda Revenue Authority (URA)
   - Obtain Merchant TIN and API credentials
   - Obtain digital certificates for XML signing
   - Update `src/adapters/efrisAdapter.js` with actual EFRIS API
   - Test invoice submission in URA sandbox

4. **Bank/RTGS Integration** - Medium Priority
   - Obtain RTGS API credentials
   - Update `src/adapters/bankAdapter.js` with RTGS API
   - Configure bank codes and account mappings
   - Test bank transfer submissions

**Configuration Required:**
```bash
# Add to .env file:
MTN_API_KEY=your_mtn_key
MTN_API_SECRET=your_mtn_secret
MTN_SANDBOX_URL=https://sandbox.mtn.com/api
MTN_PRODUCTION_URL=https://api.mtn.com

AIRTEL_CLIENT_ID=your_airtel_client_id
AIRTEL_CLIENT_SECRET=your_airtel_secret
AIRTEL_SANDBOX_URL=https://sandbox.airtel.com/api
AIRTEL_PRODUCTION_URL=https://api.airtel.com

CARD_PROCESSOR_API_KEY=your_psp_key
CARD_PROCESSOR_SANDBOX_URL=https://api.stripe.com/v1
CARD_PROCESSOR_PRODUCTION_URL=https://api.stripe.com/v1

EFRIS_MERCHANT_TIN=your_tin
EFRIS_API_KEY=your_efris_key
EFRIS_CERTIFICATE_PATH=/path/to/cert.pem
EFRIS_PRIVATE_KEY_PATH=/path/to/private.key

RTGS_API_KEY=your_rtgs_key
RTGS_MERCHANT_ID=your_merchant_id
```

### Phase 2: Testing & Hardening (Weeks 5-6)

- [ ] Write unit tests for all adapters
- [ ] Integration tests for end-to-end payment flows
- [ ] Load testing (target: 1000+ requests/second)
- [ ] Security audit (penetration testing)
- [ ] PCI compliance review (if using card payments)
- [ ] Webhook delivery reliability testing
- [ ] Error handling and edge case testing

### Phase 3: Production Deployment (Week 7+)

**Infrastructure Setup:**
- [ ] Set up production PostgreSQL with automated backups
- [ ] Configure Redis cluster for idempotency caching
- [ ] Set all production API keys and secrets (use secrets manager)
- [ ] Disable `SANDBOX_MODE=false` in production
- [ ] Set up SSL/TLS certificates (HTTPS)
- [ ] Configure load balancer/API gateway

**Monitoring & Observability:**
- [ ] Set up monitoring (Prometheus/Grafana)
- [ ] Configure log aggregation (ELK/EFK stack)
- [ ] Set up alerting (payment failures, API errors)
- [ ] Dashboard for transaction monitoring

**Security & Compliance:**
- [ ] Implement secrets management (HashiCorp Vault, AWS KMS)
- [ ] Set up automated backups (database + logs)
- [ ] Test disaster recovery procedures
- [ ] Audit logging for all financial operations
- [ ] Rate limiting configuration per merchant

**Deployment:**
- [ ] Set up CI/CD pipeline
- [ ] Deploy to staging environment
- [ ] Run smoke tests in staging
- [ ] Deploy to production with gradual rollout
- [ ] Monitor for first 24-48 hours

## Deployment

### Docker Production Deployment

```bash
# Build production image
docker build -t maalipay-gateway:latest .

# Run with production .env
docker-compose -f docker-compose.prod.yml up -d
```

### Manual Deployment

```bash
# Install production dependencies
npm ci --production

# Run migrations
npm run migrate

# Start with process manager (PM2)
npm install -g pm2
pm2 start src/server.js --name maalipay-gateway
```

## 📚 Documentation

- **[README.md](README.md)** - Main documentation (this file)
- **[ADMIN_GUIDE.md](ADMIN_GUIDE.md)** - **Admin/Operator guide** - How Maali controls the system
- **[API_DOCUMENTATION.md](API_DOCUMENTATION.md)** - Complete guide to API documentation and Swagger UI
- **[INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)** - Developer integration guide with code examples
- **[WEB_INTERFACE_GUIDE.md](WEB_INTERFACE_GUIDE.md)** - Complete guide for using the web interface
- **[PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)** - Overview of all deliverables and features
- **[api/openapi.yaml](api/openapi.yaml)** - Complete OpenAPI 3.0 specification

## Support

For issues, questions, or contributions:
- Review the documentation files listed above
- Check the `examples/` folder for sample code
- Open an issue on the repository for bug reports

## License

MIT License - see LICENSE file for details

