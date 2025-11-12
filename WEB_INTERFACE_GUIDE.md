# Maalipay Payment Gateway - Web Interface User Guide

## Overview

The Maalipay Payment Gateway Web Interface is a **professional web management dashboard** that provides a simple, visual way to test and interact with all API endpoints without needing to write code or use command-line tools.

**Access the interface:** Open your browser and go to `http://localhost:3000`

### Key Features

- 🎨 **Modern Dashboard UI** - Professional sidebar navigation with clean design
- 🔔 **Toast Notifications** - Real-time notifications for all operations
- ✅ **Smart Error Handling** - User-friendly error messages with suggestions
- 🔄 **Auto-Generation** - Automatic generation of unique invoice numbers
- 💾 **Smart Token Management** - Automatic token refresh and validation
- 📱 **Responsive Design** - Works on desktop and mobile devices

---

## Getting Started

### 1. First Steps

When you first open the web interface, you'll see:

- **Sidebar Navigation** - Quick access to all features (Dashboard, Wallets, Invoices, etc.)
- **Top Bar** - Shows current page title and connection status
- **Status Badge** - Shows "Disconnected" initially (will auto-connect)
- **Dashboard** - Overview with stats and configuration

### 2. Test Your Connection

The interface **automatically tests the connection** when the page loads. You should see:

- Status badge changes to **"Connected"** (green) with a success toast notification
- Toast notification appears in the top-right corner: "Connection successful!"
- Response box appears showing: `{"status": "ok", "timestamp": "..."}`

If you see an error:
- Check that the API server is running: `docker compose ps`
- Verify Docker containers are healthy
- Click **"Test Connection"** button manually to retry

**Toast notifications** (small popups in top-right) will show:
- ✅ Green = Success
- ❌ Red = Error  
- ⚠️ Yellow = Warning
- ℹ️ Blue = Info

### 3. Get Your Access Token

1. Click the **"Get Access Token"** button in the Dashboard
2. A toast notification will appear: "Requesting access token..."
3. When successful, you'll see:
   - **Toast notification**: "Token obtained successfully!"
   - **Token display** showing the first 50 characters
   - Token automatically saved in browser for future requests
4. Token is valid for **1 hour** and refreshes automatically when needed

**Test Credentials (Pre-filled):**
- Client ID: `m_test`
- Client Secret: `test_secret_123`
- API URL: `http://localhost:3000`

---

## Using the Interface

### Tab Navigation

The interface is organized into tabs at the top:

- **Wallets** - Create and manage wallets
- **Invoices** - Create invoices and generate QR codes
- **Collections** - Initiate mobile money payments
- **Payouts** - Send money to mobile money or wallets
- **Transactions** - View transaction history

Click any tab to see its features.

---

## Features by Tab

### 📱 Wallets Tab

#### Create a Wallet

1. Navigate to the **"Wallets"** tab in the sidebar
2. Enter an **Owner ID** (e.g., `user_123` or `merchant_456`)
3. Select **Currency** (UGX, USD, KES)
4. Choose **Type**: Personal or Merchant
5. Click **"Create Wallet"**

**What happens:**
- Toast notification: "Creating wallet..."
- On success: Green toast shows "Wallet created: w_abc123..."
- Wallet ID automatically filled in the "Get Balance" section
- Response box shows full wallet details with balance (starts at 0)

**Response shows:**
- Wallet ID (e.g., `w_abc123...`)
- Balance (starts at 0)
- Currency
- KYC level
- Created timestamp

#### Get Wallet Balance

1. Enter the **Wallet ID** (or use the one auto-filled from creating a wallet)
2. Click **"Get Balance"**

**What happens:**
- Toast notification: "Fetching wallet balance..."
- On success: Green toast shows "Balance: 0.00 UGX"
- Response box shows detailed balance information

---

### 📄 Invoices Tab

#### Create Non-EFRIS Invoice

Non-EFRIS invoices are for individuals and SMEs that don't require URA tax compliance.

1. Navigate to the **"Invoices"** tab in the sidebar
2. Fill in the invoice details:
   - **Invoice Number**: 
     - Leave blank to auto-generate (recommended)
     - Or enter a unique identifier (e.g., `INV-2025-001`)
     - **Smart feature**: If you enter a duplicate number, the system automatically appends a timestamp to make it unique
   - **Amount**: Payment amount (required)
   - **Currency**: UGX or USD
   - **Recipient Name**: Customer name
   - **Recipient Mobile**: Phone number (e.g., `+256770000000`)
   - **Recipient Email**: Customer email
3. Click **"Create Invoice"**

**What happens:**
- If invoice number is blank: Toast shows "Auto-generated invoice number: INV-..."
- Toast notification: "Creating invoice..."
- On success: Green toast shows "Invoice created: inv_..."
- Invoice ID automatically filled in the "Get QR Code" section
- Response box shows full invoice details

**Smart Invoice Number Handling:**
- ✅ **Empty field**: Auto-generates unique number (e.g., `INV-1730218161234-A3X9K2`)
- ✅ **Duplicate number**: Automatically appends timestamp (e.g., `INV-TEST-001` → `INV-TEST-001-1730218161234`)
- ✅ **Warning toast**: Shows when number is auto-updated

**Response shows:**
- Invoice ID
- Invoice number (as saved, may differ if auto-modified)
- Amount and currency
- Status (pending)
- Due date

#### Get Invoice QR Code

Generate a QR code that customers can scan to pay the invoice.

1. Enter the **Invoice ID** (auto-filled if you just created an invoice)
2. Click **"Generate QR Code"**

**What happens:**
- Toast notification: "Generating QR code..."
- On success: Green toast shows "QR code generated!"
- QR code image appears below the form
- Response box shows QR code data URL and payment URL

**Response shows:**
- QR code as an image (scan with phone)
- QR URL (link to payment page)
- Invoice details

**Use the QR code:**
- Print it on invoices
- Send it via SMS/email
- Display it on a screen for customers to scan
- Copy the QR URL to share via any channel

---

### 💰 Collections Tab

#### Initiate Mobile Money Collection

Request payment from a customer's mobile money wallet.

1. Enter collection details:
   - **Amount**: How much to collect
   - **Currency**: UGX or USD
   - **Mobile Network**: MTN or Airtel
   - **Mobile Number**: Customer's phone (e.g., `+256770000000`)
   - **Reference**: Your unique reference (e.g., `ORDER-001`)
2. Click **"Initiate Collection"**

**Response shows:**
- Collection ID
- Status (PENDING initially)
- Provider reference
- Expiration time

**What happens next:**
- Customer receives a prompt on their phone
- They authorize the payment
- You receive a webhook when payment succeeds/fails
- Status updates automatically

---

### 💸 Payouts Tab

#### Single Payout

Send money to a mobile money number or wallet.

1. Enter payout details:
   - **Amount**: Amount to send
   - **Currency**: UGX or USD
   - **Destination Type**: 
     - Mobile Money (requires network & phone number)
     - Wallet (requires wallet ID)
   - **Reference**: Your reference code
2. Click **"Create Payout"**

**Response shows:**
- Payout ID
- Status (QUEUED initially)
- Provider reference (when processed)

**Processing:**
- Payouts are processed asynchronously
- Status updates when complete
- Check status using Transactions tab

---

### 📊 Transactions Tab

#### Query Transactions

View all transactions for a merchant with filters.

1. Enter query parameters:
   - **Merchant ID**: Your merchant ID (e.g., `m_test`)
   - **From Date**: Start date (optional)
   - **To Date**: End date (optional)
   - **Status**: Filter by status (All, Pending, Succeeded, Failed)
2. Click **"Query Transactions"**

**Response shows:**
- List of transactions matching your criteria
- Transaction IDs
- Amounts and currencies
- Status
- Timestamps
- Provider references

**Use cases:**
- View payment history
- Track pending payments
- Reconcile accounts
- Audit transactions

---

## Understanding Responses and Notifications

### Toast Notifications

**Toast notifications** are small popups that appear in the **top-right corner** of your screen:

- ✅ **Success (Green)**: Operation completed successfully
  - Example: "Wallet created: w_abc123..."
  - Example: "Connection successful!"
  
- ❌ **Error (Red)**: Something went wrong
  - Example: "Failed to create wallet"
  - Example: "Invoice number already exists"
  
- ⚠️ **Warning (Yellow)**: Important information
  - Example: "Invoice number auto-updated to: INV-TEST-001-1234"
  - Example: "Session expired, refreshing token..."
  
- ℹ️ **Info (Blue)**: Status updates
  - Example: "Creating wallet..."
  - Example: "Requesting access token..."

**Features:**
- Toasts automatically disappear after 5 seconds
- Click the × to close manually
- Multiple toasts stack vertically
- Color-coded for quick understanding

### Success Responses (Green Box)

When an operation succeeds, you'll see:
1. **Toast notification** in top-right corner (immediate feedback)
2. **Green response box** below the form with full details:
   - Operation details
   - Generated IDs
   - Status information
   - Relevant data

**Example:**
```json
{
  "id": "w_abc123",
  "balance": 0.00,
  "currency": "UGX",
  "status": "active"
}
```

### Error Responses (Red Box)

When something goes wrong, you'll see:
1. **Toast notification** in top-right (immediate error feedback)
2. **Red response box** below the form with details:
   - Error code
   - Error message
   - Details about what failed

**Common errors:**
- `ERR_UNAUTHORIZED` - Invalid or expired token
  - **Auto-fix**: System tries to refresh token automatically
  - **Manual fix**: Click "Get Access Token" button
  
- `ERR_NOT_FOUND` - Resource doesn't exist
  - Check that IDs are correct
  - Verify the resource was created first
  
- `ERR_INVALID_AMOUNT` - Amount must be greater than 0
  - Enter a valid amount
  - Check that amount field is not empty
  
- `ERR_INSUFFICIENT_BALANCE` - Not enough funds
  - Check wallet balance
  - Add funds to wallet first
  
- `ERR_DUPLICATE_INVOICE_NO` - Invoice number already exists
  - **Auto-fix**: System automatically appends timestamp and retries
  - **Manual fix**: Change invoice number to something unique

**What to do:**
1. **Check the toast notification** first (fastest feedback)
2. **Read the error message** in the red response box
3. **Verify your input** (amounts, IDs, etc.)
4. **Follow suggestions** - error messages often include helpful hints
5. **Retry** - many issues are auto-resolved (duplicates, tokens, etc.)

---

## Navigation Guide

### Sidebar Navigation

The **sidebar** (left side) provides quick access to all features:

- 📊 **Dashboard** - Overview, connection status, token management, quick stats
- 💳 **Wallets** - Create wallets and check balances
- 📄 **Invoices** - Create invoices and generate QR codes
- 💰 **Collections** - Initiate mobile money payments
- 💸 **Payouts** - Send money to mobile money or wallets
- 📊 **Transactions** - View transaction history with filters
- ⚙️ **Settings** - Configure API credentials and manage tokens

**How to use:**
- Click any item in the sidebar to switch pages
- Current page is highlighted with blue accent
- Page title updates in the top bar

### Top Bar

The **top bar** shows:
- Current page title (updates as you navigate)
- Connection status badge:
  - 🟢 **Connected** = API is reachable
  - 🔴 **Disconnected** = API is offline or unreachable

---

## Tips & Best Practices

### 1. Token Management (Automatic!)

- ✅ Tokens automatically refresh when expired
- ✅ Tokens are saved in browser (no need to re-enter)
- ✅ Token status shown in Dashboard
- ⚠️ If you see `ERR_UNAUTHORIZED`, just click "Get Access Token" again

### 2. Smart Invoice Numbers

- ✅ **Leave blank** - System auto-generates unique numbers
- ✅ **Use duplicates** - System automatically makes them unique
- ✅ **Warning toasts** - You'll be notified if number was modified
- 💡 **Tip**: For testing, just leave invoice number blank for easiest workflow

### 3. Copy IDs for Reference

When creating resources:
- **IDs are auto-filled** - System automatically puts IDs in related fields
  - Creating wallet → Wallet ID filled in "Get Balance"
  - Creating invoice → Invoice ID filled in "Get QR Code"
- **Copy from response box** if needed for other operations
- **Keep a note** of important transaction references

### 4. Test Workflow

**Recommended testing workflow:**
1. ✅ **Open Dashboard** - Check connection (auto-tests on load)
2. ✅ **Get Access Token** - Click button (uses pre-filled credentials)
3. ✅ **Navigate to Wallets** - Click sidebar item
4. ✅ **Create Wallet** - Fill form, click button, see toast + response
5. ✅ **Check Balance** - Wallet ID auto-filled, just click button
6. ✅ **Navigate to Invoices** - Click sidebar item
7. ✅ **Create Invoice** - Leave invoice number blank (auto-generates)
8. ✅ **Get QR Code** - Invoice ID auto-filled, click button
9. ✅ **Navigate to Collections** - Test payment requests
10. ✅ **Navigate to Transactions** - View all activity

### 5. Toast Notifications

- **Read toasts first** - They give immediate feedback
- **Different colors** mean different things (success/error/warning/info)
- **Auto-dismiss** - Toasts disappear after 5 seconds
- **Manual close** - Click × if needed
- **Multiple toasts** - Stack vertically if many actions happen quickly

### 6. Mobile Money Collections

- Collections are **push** requests - you request payment from customer
- Customer receives prompt on their phone
- Status updates when they approve/reject
- In sandbox mode, payments may auto-approve for testing
- Use toast notifications to track status

### 7. Response Formatting

- **Two layers of feedback**:
  1. **Toast notifications** (instant, top-right)
  2. **Response boxes** (detailed, below forms)
- All responses are formatted JSON
- **Green box** = Success ✅
- **Red box** = Error ❌
- Scroll long responses to see all data
- Response boxes auto-scroll into view

---

## Troubleshooting

### "Disconnected" Status

**Possible causes:**
- API server not running
- Wrong URL in configuration
- Network issues
- Docker containers stopped

**Solutions:**
1. Check Docker containers: `docker compose ps`
2. Verify all containers are running (api, postgres, redis)
3. Check API URL in Settings (should be `http://localhost:3000`)
4. Click **"Test Connection"** button to retry
5. Check browser console (F12) for errors
6. Try refreshing the page (Ctrl+F5)

**Check server logs:**
```bash
docker compose logs api
```

### "ERR_UNAUTHORIZED" Errors

**Cause:** Invalid or expired token

**Auto-fix attempts:**
- System tries to refresh token automatically
- If refresh fails, error toast appears

**Manual solution:**
1. Navigate to **Dashboard** or **Settings**
2. Click **"Get Access Token"** button
3. Verify Client ID and Secret are correct
4. Check toast notification for success

### "ERR_NOT_FOUND" Errors

**Cause:** Resource doesn't exist

**Solutions:**
- ✅ **Verify the ID** - Copy from response boxes, don't type manually
- ✅ **Check creation** - Make sure you created the resource first
- ✅ **Use auto-filled IDs** - System fills IDs automatically after creation
- ✅ **Check merchant ID** - Ensure you're using the correct merchant ID

### Duplicate Invoice Number Errors

**Cause:** Invoice number already exists in database

**Auto-fix:**
- ✅ System automatically appends timestamp and retries
- ✅ You'll see a warning toast: "Invoice number auto-updated to: ..."
- ✅ Invoice is created successfully with modified number

**Manual fix:**
- Change invoice number to something unique
- Or leave blank to auto-generate (recommended)

### No Response Appearing

**Possible causes:**
- JavaScript errors in console
- Network request failed
- Server error
- Module loading issues

**Solutions:**
1. **Check browser console** (F12 → Console tab) for errors
2. **Check toast notifications** - They might show the error
3. **Check server logs**: `docker compose logs api -f`
4. **Verify API is responding**: Click "Test Connection" button
5. **Hard refresh** page (Ctrl+F5) to reload all modules

### Buttons Not Working

**Solutions:**
1. **Hard refresh page** (Ctrl+F5) - Clears cache and reloads modules
2. **Check browser console** (F12) - Look for JavaScript errors
3. **Verify modules loaded** - Check console for "Module not found" errors
4. **Wait for page load** - Small delay for modules to initialize
5. **Check JavaScript enabled** - Ensure browser allows JavaScript

### Toast Notifications Not Appearing

**Possible causes:**
- JavaScript error preventing toast initialization
- CSS not loading correctly

**Solutions:**
1. Check browser console (F12) for errors
2. Hard refresh (Ctrl+F5)
3. Check that CSS files are loading: Network tab in DevTools

### Navigation Links Not Working

**Solutions:**
1. **Hard refresh** (Ctrl+F5) - Ensures all modules are loaded
2. **Check console** - Look for navigation-related errors
3. **Wait a moment** - Modules need to load before navigation works
4. **Click directly** - Make sure you're clicking the sidebar link text, not empty space

---

## Quick Reference

### Test Credentials

```
Client ID: m_test
Client Secret: test_secret_123
API URL: http://localhost:3000
```

These are **pre-filled** in the Dashboard configuration section.

### Common Operations

| Operation | Tab | What You Need | Auto-Fill Feature |
|-----------|-----|---------------|-------------------|
| Create Wallet | Wallets | Owner ID, Currency, Type | Wallet ID auto-filled for balance check |
| Check Balance | Wallets | Wallet ID | Auto-filled if you just created a wallet |
| Create Invoice | Invoices | Amount, Recipient info | Invoice number auto-generates if blank<br>Invoice ID auto-filled for QR |
| Get QR Code | Invoices | Invoice ID | Auto-filled if you just created an invoice |
| Request Payment | Collections | Amount, Mobile number, Network | - |
| Send Money | Payouts | Amount, Destination (mobile/wallet) | - |
| View History | Transactions | Merchant ID, Date range (optional) | - |

### Response Status Meanings

- **PENDING** - Operation started, waiting for completion
  - Toast: Info notification while processing
  - Response: Full details in response box
  
- **SUCCEEDED** - Operation completed successfully
  - Toast: Green success notification
  - Response: Green success box with details
  
- **FAILED** - Operation failed
  - Toast: Red error notification
  - Response: Red error box with error details
  
- **EXPIRED** - Collection request expired (customer didn't respond)
  - Toast: Warning notification
  - Response: Details in response box
  
- **QUEUED** - Payout queued for processing
  - Toast: Info notification
  - Response: Processing details

### Toast Notification Types

| Type | Icon | Color | When Used |
|------|------|-------|-----------|
| Success | ✅ | Green | Operations completed successfully |
| Error | ❌ | Red | Operations failed or errors occurred |
| Warning | ⚠️ | Yellow | Important info (duplicates, auto-updates) |
| Info | ℹ️ | Blue | Status updates, processing notifications |

---

## Advanced Usage

### Using Multiple Browsers/Sessions

- ✅ Each browser stores its own token
- ✅ Test different merchants simultaneously
- ✅ Clear token in Settings to reset authentication
- ✅ Each session maintains separate state

### Settings Management

Navigate to **Settings** tab to:
- **Update API Configuration** - Change base URL, credentials
- **Save settings** - Click "Save Settings" button (toast confirms)
- **Token Management** - View current token, clear, or refresh
- **All changes persist** - Settings saved to browser storage

### Testing Production

To test with production credentials:
1. Navigate to **Settings** tab
2. Change **API Base URL** to production endpoint
3. Enter your **production Client ID and Secret**
4. Click **"Save Settings"**
5. Click **"Refresh Token"** or navigate to Dashboard and get new token
6. Test operations (⚠️ be careful with real money!)

### Keyboard Shortcuts

While not currently implemented, future versions may include:
- `Ctrl+/` - Search/focus
- `Ctrl+K` - Quick actions
- Arrow keys - Navigate between fields

### Integration Testing

The web interface is perfect for:
- ✅ **Manual testing** before automation
- ✅ **Demonstrating API capabilities** to stakeholders
- ✅ **Debugging integration issues** - see exact requests/responses
- ✅ **Training team members** - visual, no coding required
- ✅ **Quick testing** - Fast setup, no tools needed
- ✅ **Error diagnosis** - Detailed error messages and suggestions

---

## Support

If you encounter issues:

1. **Check Console**: Open browser console (F12) for JavaScript errors
2. **Check Server Logs**: `docker compose logs api -f`
3. **Verify Configuration**: Ensure API URL and credentials are correct
4. **Review Error Messages**: Read the error response carefully

For more information:
- See `README.md` for setup instructions
- See `INTEGRATION_GUIDE.md` for API integration details
- Check `api/openapi.yaml` for complete API specification

---

---

## What's New - Latest Features

### ✅ Toast Notification System
- Real-time feedback for all operations
- Color-coded (green/red/yellow/blue)
- Auto-dismiss after 5 seconds
- Manual close with × button

### ✅ Smart Invoice Numbers
- Auto-generation when field is blank
- Automatic duplicate detection and resolution
- Warning toasts when numbers are modified
- No more "duplicate key" errors!

### ✅ Auto-Fill Features
- Wallet ID auto-filled after wallet creation
- Invoice ID auto-filled after invoice creation
- Makes workflow faster and reduces errors

### ✅ Professional Dashboard
- Modern sidebar navigation
- Clean, organized layout
- Responsive design
- Better visual hierarchy

### ✅ Improved Error Handling
- User-friendly error messages
- Automatic token refresh on expiration
- Smart duplicate handling
- Helpful suggestions in error messages

### ✅ Enhanced Connection Management
- Auto-tests connection on page load
- Visual status indicators
- Automatic retry logic
- Clear error messages if connection fails

---

**Happy Testing! 🚀**

The web interface makes it easy to explore all Maalipay Payment Gateway features without writing any code. With toast notifications, auto-fill features, and smart error handling, testing is faster and more intuitive than ever!

---

## 🚀 What's Next After Testing

Once you've tested the API using the web interface:

1. **For Developers**: See [INTEGRATION_GUIDE.md](INTEGRATION_GUIDE.md) for code integration examples
2. **For Implementation**: See [README.md](README.md) → "What's Next" for provider integration roadmap
3. **For Overview**: See [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) for complete feature list and architecture

**Next Priority:** Provider Integration - Obtain API credentials and configure payment providers (MTN, Airtel, Cards, EFRIS, RTGS). See `README.md` for detailed steps.

