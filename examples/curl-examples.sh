#!/bin/bash

# Maalipay API cURL Examples
# Replace TOKEN and merchant_id with your actual values

BASE_URL="http://localhost:3000/v1"
TOKEN="your_access_token_here"
MERCHANT_ID="m_123"

# Generate UUID for idempotency (requires uuidgen command)
IDEMPOTENCY_KEY=$(uuidgen)

echo "=== 1. Get OAuth Token ==="
curl -X POST "$BASE_URL/oauth/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=your_client_id&client_secret=your_secret"

echo -e "\n\n=== 2. Create Wallet ==="
curl -X POST "$BASE_URL/wallets" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "owner_id": "user_123",
    "currency": "UGX",
    "type": "personal"
  }'

echo -e "\n\n=== 3. Initiate Mobile Money Collection ==="
curl -X POST "$BASE_URL/collections/mobile-money/initiate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
  -d "{
    \"merchant_id\": \"$MERCHANT_ID\",
    \"amount\": 3200,
    \"currency\": \"UGX\",
    \"mobile_network\": \"MTN\",
    \"mobile_number\": \"+256770000000\",
    \"reference\": \"INV-001\",
    \"callback_url\": \"https://merchant.com/webhook\"
  }"

echo -e "\n\n=== 4. Create Non-EFRIS Invoice ==="
curl -X POST "$BASE_URL/invoices/non-efris" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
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

echo -e "\n\n=== 5. Create EFRIS Invoice ==="
curl -X POST "$BASE_URL/invoices/efris" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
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

echo -e "\n\n=== 6. Get Invoice QR Code ==="
INVOICE_ID="inv_12345"
curl -X GET "$BASE_URL/invoices/$INVOICE_ID/qr" \
  -H "Authorization: Bearer $TOKEN"

echo -e "\n\n=== 7. Pay Invoice ==="
curl -X POST "$BASE_URL/invoices/$INVOICE_ID/pay" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
  -d '{
    "payment_method": "mobile_money",
    "mobile_network": "MTN",
    "mobile_number": "+256770000000"
  }'

echo -e "\n\n=== 8. Single Payout ==="
curl -X POST "$BASE_URL/payouts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
  -d '{
    "merchant_id": "m_123",
    "amount": 5000,
    "currency": "UGX",
    "destination": {
      "type": "mobile_money",
      "network": "MTN",
      "number": "+2567XXXX"
    },
    "reference": "payout-001"
  }'

echo -e "\n\n=== 9. Bulk Payout ==="
curl -X POST "$BASE_URL/payouts/bulk" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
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
        "reference": "line1"
      },
      {
        "destination": {
          "type": "mobile_money",
          "network": "AIRTEL",
          "number": "+2567B"
        },
        "amount": 4500,
        "reference": "line2"
      }
    ],
    "callback_url": "https://merchant.com/webhook"
  }'

echo -e "\n\n=== 10. Submit KYC ==="
WALLET_ID="w_123"
curl -X POST "$BASE_URL/kyc/submit" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"wallet_id\": \"$WALLET_ID\",
    \"kyc_level\": \"tier2\",
    \"documents\": [
      {
        \"type\": \"NIN\",
        \"number\": \"CM12345\",
        \"file_url\": \"https://example.com/docs/nin.pdf\"
      },
      {
        \"type\": \"BusinessLicense\",
        \"number\": \"BL98765\"
      }
    ]
  }"

echo -e "\n\n=== 11. Get Transactions ==="
curl -X GET "$BASE_URL/transactions?merchant_id=$MERCHANT_ID&from=2025-09-01&to=2025-09-16" \
  -H "Authorization: Bearer $TOKEN"

echo -e "\n\n=== 12. Get Reconciliation Report ==="
curl -X GET "$BASE_URL/reconciliation/2025-09-16" \
  -H "Authorization: Bearer $TOKEN"

echo -e "\n\n=== 13. Register Webhook ==="
curl -X POST "$BASE_URL/webhooks/subscriptions" \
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

echo -e "\n\n=== 14. Create Subscription ==="
curl -X POST "$BASE_URL/subscriptions" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $IDEMPOTENCY_KEY" \
  -d '{
    "wallet_id": "w_123",
    "plan_id": "plan_monthly",
    "payment_method": "wallet"
  }'

echo -e "\n\nDone!"


