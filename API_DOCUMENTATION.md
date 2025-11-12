# Maalipay API Documentation Guide

## 📚 Documentation Resources

The Maalipay Payment Gateway API is fully documented using OpenAPI 3.0. Access the documentation in multiple ways:

### 1. Interactive Swagger UI (Recommended) 🌟

**URL:** `http://localhost:3000/api-docs.html`

**Features:**
- ✅ Browse all API endpoints organized by category
- ✅ Try it out - Test API calls directly from the browser
- ✅ View detailed request/response schemas
- ✅ OAuth2 authentication support
- ✅ Auto-generated examples
- ✅ Download OpenAPI specification

**How to use:**
1. Open `http://localhost:3000/api-docs.html` in your browser
2. Click the **"Authorize"** button (top right, lock icon)
3. Enter your credentials:
   - **Client ID**: `m_test` (or your actual client ID)
   - **Client Secret**: `test_secret_123` (or your actual secret)
4. Click **"Authorize"** then **"Close"**
5. Browse endpoints by category:
   - **Authentication** - Get OAuth2 tokens
   - **Merchants** - Merchant management
   - **Wallets** - Wallet operations
   - **Collections** - Payment collection
   - **Payouts** - Money payouts
   - **Invoices** - Invoice management
   - **Subscriptions** - Recurring billing
   - **KYC** - KYC onboarding
   - **Transactions** - Query transactions
   - **Webhooks** - Webhook management
6. Click any endpoint to expand details
7. Click **"Try it out"** to test the endpoint
8. Fill in parameters and click **"Execute"**

### 2. OpenAPI Specification (YAML)

**URL:** `http://localhost:3000/api/openapi.yaml`

**File Location:** `api/openapi.yaml`

**Use Cases:**
- Import into Postman for API testing
- Generate client SDKs using OpenAPI generators
- Import into other API documentation tools
- Code generation for various languages

**Tools that support OpenAPI 3.0:**
- Postman
- Insomnia
- Swagger Editor (online)
- Redoc
- Stoplight
- APIMatic
- Code generators (openapi-generator, swagger-codegen)

### 3. API Information Endpoint

**URL:** `http://localhost:3000/api`

Returns JSON with:
- API version and status
- Links to all documentation resources
- List of all endpoint groups
- Timestamp

**Example Response:**
```json
{
  "name": "Maalipay Payment Gateway API",
  "version": "1.0.0",
  "status": "running",
  "documentation": {
    "interactive": "/api-docs.html",
    "openapi": "/api/openapi.yaml",
    "health": "/health",
    "webInterface": "/"
  },
  "endpoints": {
    "base": "/v1",
    "authentication": "/v1/oauth/token",
    "collections": "/v1/collections",
    "payouts": "/v1/payouts",
    "invoices": "/v1/invoices",
    ...
  }
}
```

---

## 🔐 Authentication in Documentation

### OAuth2 Client Credentials Flow

All API endpoints (except authentication) require an OAuth2 Bearer token.

**Get Token:**
1. In Swagger UI, click **"Authorize"** (top right)
2. Enter:
   - `client_id`: Your merchant client ID
   - `client_secret`: Your merchant secret
3. Click **"Authorize"**
4. Token is automatically included in all requests

**Test Credentials (for development):**
- Client ID: `m_test`
- Client Secret: `test_secret_123`

**Manual Token Request (cURL):**
```bash
curl -X POST http://localhost:3000/v1/oauth/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=m_test&client_secret=test_secret_123"
```

**Use Token:**
```bash
Authorization: Bearer <access_token>
```

---

## 📖 Using Swagger UI Effectively

### Testing Endpoints

1. **Expand an endpoint** - Click the endpoint path (e.g., `POST /v1/wallets`)
2. **Click "Try it out"** - Enables editable parameters
3. **Fill in parameters:**
   - Required fields are marked with `*`
   - Optional fields can be left empty
   - Use example values as reference
4. **Click "Execute"** - Sends the request
5. **View response:**
   - Status code and description
   - Response body (formatted JSON)
   - Response headers
   - cURL command equivalent

### Understanding Responses

- **200 OK** - Success, data returned
- **201 Created** - Resource created successfully
- **400 Bad Request** - Invalid parameters
- **401 Unauthorized** - Invalid or missing token
- **404 Not Found** - Resource doesn't exist
- **500 Server Error** - Internal server error

### Common Workflows in Swagger UI

**1. Create and Use a Wallet:**
1. Authenticate (Authorize button)
2. `POST /v1/wallets` - Create a wallet
3. Copy the `id` from response
4. `GET /v1/wallets/{wallet_id}` - Get wallet details

**2. Create and Pay an Invoice:**
1. Authenticate
2. `POST /v1/invoices/non-efris` - Create invoice
3. Copy the `id` from response
4. `GET /v1/invoices/{invoice_id}/qr` - Get QR code
5. `POST /v1/collections/mobile-money/initiate` - Request payment

**3. Query Transactions:**
1. Authenticate
2. `GET /v1/transactions` - Query with filters
3. Use query parameters to filter by date, status, type

---

## 🛠️ Integration with Other Tools

### Postman

1. **Import OpenAPI Spec:**
   - Open Postman
   - Click "Import"
   - Choose "Link" and enter: `http://localhost:3000/api/openapi.yaml`
   - Or download the YAML file and import it

2. **Set Up Authentication:**
   - Create environment variables: `client_id`, `client_secret`
   - Use Pre-request Script to get token automatically
   - Or manually get token and set as Bearer token

### Insomnia

1. **Import OpenAPI:**
   - Create new Design Document
   - Import from URL: `http://localhost:3000/api/openapi.yaml`
   - All endpoints auto-imported

### Code Generation

**Generate Client SDKs:**
```bash
# Using openapi-generator
npx @openapitools/openapi-generator-cli generate \
  -i http://localhost:3000/api/openapi.yaml \
  -g javascript \
  -o ./generated-client

# Other languages available:
# -g typescript-node
# -g python
# -g java
# -g go
# -g php
```

---

## 📝 OpenAPI Specification Details

### Specification Version
- **OpenAPI:** 3.0.3
- **Format:** YAML
- **Location:** `api/openapi.yaml`

### Included Information

- ✅ **All endpoints** - Complete API surface
- ✅ **Request schemas** - Parameters, body formats
- ✅ **Response schemas** - Success and error responses
- ✅ **Authentication** - OAuth2 client credentials
- ✅ **Examples** - Request/response examples
- ✅ **Descriptions** - Detailed endpoint documentation
- ✅ **Error codes** - All possible error responses
- ✅ **Security** - Authentication requirements

### Schema Definitions

The OpenAPI spec includes reusable schemas for:
- `Merchant`, `Wallet`, `Transaction`, `Invoice`
- `CollectionRequest`, `PayoutRequest`
- `Error` responses
- Webhook events
- And more...

---

## 🔗 Quick Links

- **Interactive Docs**: http://localhost:3000/api-docs.html
- **OpenAPI YAML**: http://localhost:3000/api/openapi.yaml
- **API Info**: http://localhost:3000/api
- **Web Interface**: http://localhost:3000
- **Health Check**: http://localhost:3000/health

---

## 💡 Tips

1. **Use Swagger UI for Exploration** - Best for understanding the API structure
2. **Use OpenAPI Spec for Integration** - Import into your favorite tools
3. **Use Web Interface for Quick Testing** - Visual forms for common operations
4. **Combine All Three** - Each tool has its strengths

---

## 📚 Additional Resources

- **[INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md)** - Code examples and integration patterns
- **[WEB_INTERFACE_GUIDE.md](WEB_INTERFACE_GUIDE.md)** - Visual testing interface guide
- **[README.md](README.md)** - Setup and configuration

**Happy API Exploring! 🚀**


