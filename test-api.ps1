# Maalipay API Testing Script
# This script helps you test the API endpoints

param(
    [string]$BaseUrl = "http://localhost:3000"
)

Write-Host "`nMaalipay API Test Script" -ForegroundColor Cyan
Write-Host "==============================`n" -ForegroundColor Cyan

# Test credentials
$CLIENT_ID = "m_test"
$CLIENT_SECRET = "test_secret_123"

Write-Host "1. Testing Health Endpoint..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "$BaseUrl/health" -Method Get
    Write-Host "   [OK] Health check passed: $($health.status)" -ForegroundColor Green
} catch {
    Write-Host "   [FAIL] Health check failed" -ForegroundColor Red
}

Write-Host "`n2. Getting OAuth Token..." -ForegroundColor Yellow
try {
    $tokenBody = @{
        grant_type = "client_credentials"
        client_id = $CLIENT_ID
        client_secret = $CLIENT_SECRET
    }
    
    $tokenResponse = Invoke-RestMethod -Uri "$BaseUrl/v1/oauth/token" `
        -Method Post `
        -Body $tokenBody `
        -ContentType "application/x-www-form-urlencoded"
    
    $TOKEN = $tokenResponse.access_token
    Write-Host "   [OK] Token obtained: $($TOKEN.Substring(0, 20))..." -ForegroundColor Green
    Write-Host "   Expires in: $($tokenResponse.expires_in) seconds" -ForegroundColor Gray
} catch {
    Write-Host "   [FAIL] Token request failed: $_" -ForegroundColor Red
    Write-Host "   Make sure test merchant exists. Run: npm run seed" -ForegroundColor Yellow
    exit 1
}

Write-Host "`n3. Creating a Test Wallet..." -ForegroundColor Yellow
try {
    $walletBody = @{
        owner_id = "user_test_$(Get-Date -Format 'yyyyMMddHHmmss')"
        currency = "UGX"
        type = "personal"
    } | ConvertTo-Json
    
    $headers = @{
        "Authorization" = "Bearer $TOKEN"
        "Content-Type" = "application/json"
    }
    
    $wallet = Invoke-RestMethod -Uri "$BaseUrl/v1/wallets" `
        -Method Post `
        -Headers $headers `
        -Body $walletBody
    
    $WALLET_ID = $wallet.id
    Write-Host "   [OK] Wallet created: $WALLET_ID" -ForegroundColor Green
    Write-Host "   Balance: $($wallet.balance) $($wallet.currency)" -ForegroundColor Gray
} catch {
    Write-Host "   [FAIL] Wallet creation failed: $_" -ForegroundColor Red
    if ($_.ErrorDetails.Message) {
        Write-Host "   Error: $($_.ErrorDetails.Message)" -ForegroundColor Red
    }
}

Write-Host "`n4. Creating a Non-EFRIS Invoice..." -ForegroundColor Yellow
try {
    $invoiceBody = @{
        merchant_id = $CLIENT_ID
        invoice_no = "INV-TEST-$(Get-Date -Format 'yyyyMMddHHmmss')"
        amount = 10000
        currency = "UGX"
        recipient = @{
            name = "Test Customer"
            mobile_number = "+256770000000"
            email = "customer@test.com"
        }
        due_date = (Get-Date).AddDays(30).ToString("yyyy-MM-dd")
    } | ConvertTo-Json
    
    $headers["Idempotency-Key"] = [guid]::NewGuid().ToString()
    
    $invoice = Invoke-RestMethod -Uri "$BaseUrl/v1/invoices/non-efris" `
        -Method Post `
        -Headers $headers `
        -Body $invoiceBody
    
    Write-Host "   [OK] Invoice created: $($invoice.id)" -ForegroundColor Green
    Write-Host "   Invoice No: $($invoice.invoice_no)" -ForegroundColor Gray
    Write-Host "   Amount: $($invoice.amount) $($invoice.currency)" -ForegroundColor Gray
    
    $INVOICE_ID = $invoice.id
} catch {
    Write-Host "   [FAIL] Invoice creation failed: $_" -ForegroundColor Red
}

Write-Host "`n5. Getting Wallet Balance..." -ForegroundColor Yellow
if ($WALLET_ID) {
    try {
        $balance = Invoke-RestMethod -Uri "$BaseUrl/v1/wallets/$WALLET_ID/balance" `
            -Method Get `
            -Headers @{"Authorization" = "Bearer $TOKEN"}
        
        Write-Host "   [OK] Wallet Balance: $($balance.balance) $($balance.currency)" -ForegroundColor Green
    } catch {
        Write-Host "   [FAIL] Failed to get balance: $_" -ForegroundColor Red
    }
}

Write-Host "`nAPI Testing Complete!`n" -ForegroundColor Green
Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "   - Test mobile money collection"
Write-Host "   - Test payouts"
Write-Host "   - Test subscriptions"
Write-Host "   - See examples/curl-examples.sh for more examples"
Write-Host ""

