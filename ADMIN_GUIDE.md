# Maalipay Admin/Operator Guide

## 🔐 Admin Authentication & Authorization

Maalipay has a **separate admin authentication system** for operators to manage the gateway, distinct from merchant API authentication.

---

## 🚀 Quick Start

### 1. Create First Admin User

Run the admin seeder to create the initial admin account:

```bash
npm run seed:admin
```

Or it runs automatically with:
```bash
npm run seed
```

**Default Admin Credentials** (change in production!):
- Username: `admin`
- Password: `admin123`

**For Production**: Set environment variables before seeding:
```bash
ADMIN_USERNAME=your_admin_username
ADMIN_PASSWORD=your_secure_password
ADMIN_EMAIL=admin@maalipay.com
```

### 2. Login as Admin

**Endpoint**: `POST /v1/admin/auth/login`

```bash
curl -X POST http://localhost:3000/v1/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }'
```

**Response**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 28800,
  "admin": {
    "id": "admin_...",
    "username": "admin",
    "role": "admin"
  }
}
```

### 3. Use Admin Token

Include the token in all admin API requests:
```bash
Authorization: Bearer <admin_access_token>
```

**Admin tokens last 8 hours** (vs 1 hour for merchant tokens).

---

## 📊 Admin Endpoints

### Dashboard & Statistics

#### Get Dashboard Stats
```bash
GET /v1/admin/dashboard/stats
Authorization: Bearer <admin_token>
```

Returns:
- Merchant counts (total, active, suspended)
- Transaction stats (today's totals, success/failure rates)
- Financial stats (volume, fees, active merchants)
- System stats (wallets, balances)

---

### Merchant Management

#### List All Merchants
```bash
GET /v1/admin/merchants?page=1&limit=50&status=active&search=acme
Authorization: Bearer <admin_token>
```

**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Results per page (default: 50)
- `status` - Filter by status (active, suspended, inactive)
- `search` - Search by name, ID, or email

#### Create New Merchant
```bash
POST /v1/admin/merchants
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "name": "Acme Corporation",
  "contact_email": "merchant@acme.com",
  "initial_status": "active"
}
```

**Response includes `secret_key` - save it, it won't be shown again!**

#### Update Merchant
```bash
PATCH /v1/admin/merchants/:merchant_id
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "status": "suspended",
  "name": "Updated Name",
  "contact_email": "new@email.com"
}
```

**Actions:**
- Suspend merchant: `{ "status": "suspended" }`
- Activate merchant: `{ "status": "active" }`
- Update details: `{ "name": "...", "contact_email": "..." }`
- Update business photo URL (optional): `{ "business_photo": "/uploads/merchants/abc.jpg" }`

#### Upload/Remove Merchant Business Photo
Upload:
```bash
POST /v1/admin/merchants/:merchant_id/photo
Authorization: Bearer <admin_token>
Content-Type: multipart/form-data
Form-Data: photo=@/path/to/image.jpg
```

Remove:
```bash
DELETE /v1/admin/merchants/:merchant_id/photo
Authorization: Bearer <admin_token>
```

#### View Merchant Details
```bash
GET /v1/admin/merchants/:merchant_id
Authorization: Bearer <admin_token>
```

Returns merchant info plus transaction statistics.

---

### Transaction Management

#### List All Transactions
```bash
GET /v1/admin/transactions?merchant_id=m_123&status=SUCCEEDED&type=collection&from_date=2025-01-01&to_date=2025-01-31
Authorization: Bearer <admin_token>
```

**Query Parameters:**
- `page`, `limit` - Pagination
- `merchant_id` - Filter by merchant
- `status` - Filter by status (PENDING, SUCCEEDED, FAILED)
- `type` - Filter by type (collection, payout, transfer)
- `from_date` - Start date (YYYY-MM-DD)
- `to_date` - End date (YYYY-MM-DD)

#### View Transaction Details
```bash
GET /v1/admin/transactions/:transaction_id
Authorization: Bearer <admin_token>
```

---

### System Management

#### System Health Check
```bash
GET /v1/admin/system/health
Authorization: Bearer <admin_token>
```

Returns:
- Database status
- Redis status (if configured)
- System uptime
- Timestamp

#### System Configuration
```bash
GET /v1/admin/system/config
Authorization: Bearer <admin_token>
```

Returns:
- Sandbox mode status
- Environment
- Provider configuration status (which are configured)
- Version
- Provider toggles (enabled/disabled)

---

### Provider Management

#### List All Providers
```bash
GET /v1/admin/providers
Authorization: Bearer <admin_token>
```

Shows all payment providers (MTN, Airtel, Cards, EFRIS, RTGS) and their status.

#### Enable/Disable Provider
```bash
PATCH /v1/admin/providers/:provider_id
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "enabled": false,
  "status": "maintenance"
}
```

**Use Cases:**
- Disable provider during maintenance: `{ "enabled": false }`
- Set provider status: `{ "status": "active" | "maintenance" | "error" }`

---

## 🔒 Security Best Practices

### 1. Admin Account Security

**Production Setup:**
```bash
# Set strong admin credentials
export ADMIN_USERNAME=maali_operator
export ADMIN_PASSWORD=$(openssl rand -base64 32)  # Generate secure password
export ADMIN_EMAIL=admin@maalipay.com

# Run seeder
npm run seed:admin
```

**Create Multiple Admin Accounts:**
```sql
-- Insert additional admin users
INSERT INTO admin_users (id, username, password_hash, email, role, status)
VALUES (
  'admin_...',
  'operator_username',
  '$2b$10$...', -- Use bcrypt hash
  'operator@maalipay.com',
  'admin',
  'active'
);
```

### 2. Role-Based Access

**Available Roles:**
- `admin` - Full system access (create merchants, manage transactions, system config)
- `operator` - Limited access (view transactions, manage merchants, no system config)
- `support` - Read-only access (view merchants, transactions, no modifications)

**Current Implementation:** All admin users have `admin` role. To implement role-based permissions, update `src/middleware/adminAuth.js` and add role checks to routes.

### 3. Activity Logging

All admin actions are logged to `admin_activity_log` table:
- Action performed
- Resource modified
- Admin ID
- Timestamp
- IP address

**Example:**
```sql
SELECT * FROM admin_activity_log 
WHERE admin_id = 'admin_...' 
ORDER BY created_at DESC 
LIMIT 50;
```

---

## 📝 Common Admin Tasks

### Suspend a Merchant

```bash
# 1. Login as admin
TOKEN=$(curl -X POST http://localhost:3000/v1/admin/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | jq -r '.access_token')

# 2. Suspend merchant
curl -X PATCH http://localhost:3000/v1/admin/merchants/m_123 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "suspended"}'
```

### View Today's Transactions

```bash
TODAY=$(date +%Y-%m-%d)

curl -X GET "http://localhost:3000/v1/admin/transactions?from_date=$TODAY&to_date=$TODAY" \
  -H "Authorization: Bearer $TOKEN"
```

### Create New Merchant

```bash
curl -X POST http://localhost:3000/v1/admin/merchants \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "New Merchant Corp",
    "contact_email": "merchant@newcorp.com",
    "initial_status": "active"
  }'
```

**⚠️ Save the `secret_key` from response - it's only shown once!**

---

## 🎨 Admin Web Interface (Future)

The admin endpoints are ready for integration with:
- **Admin Dashboard** - React/Vue admin panel
- **Management Portal** - Separate web interface for operators
- **Monitoring Tools** - Grafana dashboards

**Example Admin Dashboard Features:**
- Real-time transaction monitoring
- Merchant management UI
- System health dashboard
- Provider status overview
- Financial reports and analytics

---

## 🔄 Workflow Examples

### Onboarding a New Merchant

1. **Admin logs in**: `POST /v1/admin/auth/login`
2. **Create merchant**: `POST /v1/admin/merchants`
3. **Save credentials**: Merchant ID and secret_key
4. **Provide to merchant**: Send credentials securely
5. **Merchant uses API**: Merchant authenticates with their credentials

### Monitoring System Health

1. **Check health**: `GET /v1/admin/system/health`
2. **Review stats**: `GET /v1/admin/dashboard/stats`
3. **Check providers**: `GET /v1/admin/providers`
4. **Review transactions**: `GET /v1/admin/transactions?limit=100`

### Investigating Issues

1. **Find transaction**: `GET /v1/admin/transactions/:id`
2. **Check merchant**: `GET /v1/admin/merchants/:merchant_id`
3. **Review activity log**: Query `admin_activity_log` table
4. **Check system config**: `GET /v1/admin/system/config`

---

## 🚨 Important Notes

1. **Admin tokens expire in 8 hours** - Re-login when needed
2. **Default password must be changed** - Use environment variables in production
3. **Admin users are stored in database** - Manage via SQL or future admin UI
4. **Activity is logged** - All actions tracked in `admin_activity_log`
5. **Separate from merchant auth** - Admin endpoints use different authentication

---

## 📚 Integration with Web Interface

To add admin features to the web interface (`public/index.html`):

1. **Add Admin Login Page** - Separate from merchant testing
2. **Admin Dashboard** - Show stats, merchants, transactions
3. **Merchant Management UI** - Create, suspend, activate merchants
4. **Transaction Viewer** - Browse and filter all transactions

**Admin routes are ready** - Just build the frontend to consume them!

---

**Admin system is ready! Use these endpoints to manage Maalipay gateway operations.** 🚀

