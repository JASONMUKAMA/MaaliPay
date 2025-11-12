-- Maalipay Payment Gateway Database Schema
-- PostgreSQL

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Merchants table
CREATE TABLE IF NOT EXISTS merchants (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    contact_email VARCHAR(255) NOT NULL,
    secret_key VARCHAR(255) NOT NULL,
    business_photo VARCHAR(500), -- URL or path to business photo
    status VARCHAR(50) DEFAULT 'active',
    token_status VARCHAR(20) DEFAULT 'pending',
    token_requested_at TIMESTAMP,
    token_approved_at TIMESTAMP,
    token_approved_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Wallets table
CREATE TABLE IF NOT EXISTS wallets (
    id VARCHAR(255) PRIMARY KEY,
    owner_id VARCHAR(255) NOT NULL,
    currency VARCHAR(10) DEFAULT 'UGX',
    balance DECIMAL(20, 2) DEFAULT 0,
    kyc_level VARCHAR(50) DEFAULT 'none',
    verified BOOLEAN DEFAULT false,
    type VARCHAR(50) DEFAULT 'personal',
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(255) PRIMARY KEY,
    type VARCHAR(50) NOT NULL, -- collection, payout, transfer
    amount DECIMAL(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    status VARCHAR(50) DEFAULT 'PENDING', -- PENDING, SUCCEEDED, FAILED, EXPIRED
    wallet_id VARCHAR(255),
    merchant_id VARCHAR(255),
    provider VARCHAR(50), -- mtn, airtel, card, rtgs
    provider_reference VARCHAR(255),
    fee DECIMAL(20, 2) DEFAULT 0,
    reference VARCHAR(255),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (wallet_id) REFERENCES wallets(id),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Invoices table
CREATE TABLE IF NOT EXISTS invoices (
    id VARCHAR(255) PRIMARY KEY,
    merchant_id VARCHAR(255) NOT NULL,
    invoice_no VARCHAR(255) UNIQUE,
    invoice_type VARCHAR(50) NOT NULL, -- EFRIS, NON_EFRIS
    amount DECIMAL(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    due_date DATE,
    status VARCHAR(50) DEFAULT 'pending', -- draft, pending, paid, cancelled, expired
    efris_invoice_id VARCHAR(255),
    recipient JSONB,
    line_items JSONB,
    payment_methods JSONB,
    callback_url VARCHAR(500),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Payout batches table
CREATE TABLE IF NOT EXISTS payout_batches (
    id VARCHAR(255) PRIMARY KEY,
    merchant_id VARCHAR(255) NOT NULL,
    batch_reference VARCHAR(255) NOT NULL,
    total_amount DECIMAL(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    status VARCHAR(50) DEFAULT 'PROCESSING', -- PROCESSING, COMPLETED, PARTIAL, FAILED
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Payout lines table
CREATE TABLE IF NOT EXISTS payout_lines (
    id VARCHAR(255) PRIMARY KEY,
    batch_id VARCHAR(255) NOT NULL,
    destination_type VARCHAR(50) NOT NULL,
    destination_data JSONB NOT NULL,
    amount DECIMAL(20, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'PENDING',
    provider_reference VARCHAR(255),
    attempts INT DEFAULT 0,
    last_attempt_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (batch_id) REFERENCES payout_batches(id)
);

-- Providers configuration table
CREATE TABLE IF NOT EXISTS providers (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- mobile_money, card, bank
    config JSONB,
    status VARCHAR(50) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Subscription plans table
CREATE TABLE IF NOT EXISTS subscription_plans (
    id VARCHAR(255) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    price DECIMAL(20, 2) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    interval VARCHAR(50) NOT NULL, -- daily, weekly, monthly, yearly
    trial_period_days INT DEFAULT 0,
    is_bundle BOOLEAN DEFAULT false,
    bundled_items JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Subscriptions table
CREATE TABLE IF NOT EXISTS subscriptions (
    id VARCHAR(255) PRIMARY KEY,
    wallet_id VARCHAR(255) NOT NULL,
    plan_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'active', -- active, paused, cancelled, expired
    start_date DATE NOT NULL,
    next_billing_date DATE,
    payment_method VARCHAR(50),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (wallet_id) REFERENCES wallets(id),
    FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
);

-- KYC submissions table
CREATE TABLE IF NOT EXISTS kyc_submissions (
    id VARCHAR(255) PRIMARY KEY,
    wallet_id VARCHAR(255) NOT NULL,
    kyc_level VARCHAR(50) NOT NULL, -- tier1, tier2, tier3
    documents JSONB NOT NULL,
    status VARCHAR(50) DEFAULT 'PENDING_REVIEW', -- PENDING_REVIEW, APPROVED, REJECTED
    reviewed_by VARCHAR(255),
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (wallet_id) REFERENCES wallets(id)
);

-- QR scans table
CREATE TABLE IF NOT EXISTS qr_scans (
    id SERIAL PRIMARY KEY,
    invoice_id VARCHAR(255) NOT NULL,
    device_id VARCHAR(255),
    scanner_id VARCHAR(255),
    scanned_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (invoice_id) REFERENCES invoices(id)
);

-- Webhook subscriptions table
CREATE TABLE IF NOT EXISTS webhook_subscriptions (
    id VARCHAR(255) PRIMARY KEY,
    merchant_id VARCHAR(255) NOT NULL,
    url VARCHAR(500) NOT NULL,
    events JSONB NOT NULL,
    secret VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Webhook logs table
CREATE TABLE IF NOT EXISTS webhook_logs (
    id SERIAL PRIMARY KEY,
    subscription_id VARCHAR(255) NOT NULL,
    event VARCHAR(255) NOT NULL,
    payload JSONB NOT NULL,
    response_code INT,
    response_body TEXT,
    delivered_at TIMESTAMP,
    attempts INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (subscription_id) REFERENCES webhook_subscriptions(id)
);

-- Idempotency keys table
CREATE TABLE IF NOT EXISTS idempotency_keys (
    key VARCHAR(255) NOT NULL,
    merchant_id VARCHAR(255) NOT NULL,
    response_status INT NOT NULL,
    response_body JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (key, merchant_id),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Audit ledger table (append-only)
CREATE TABLE IF NOT EXISTS audit_ledger (
    seq BIGSERIAL PRIMARY KEY,
    txn_id VARCHAR(255) NOT NULL,
    event_type VARCHAR(255) NOT NULL,
    data JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Admin Users table (for Maali operator access)
CREATE TABLE IF NOT EXISTS admin_users (
    id VARCHAR(255) PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    role VARCHAR(50) DEFAULT 'admin', -- admin, operator, support
    status VARCHAR(50) DEFAULT 'active', -- active, suspended, inactive
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Client Users table (end-customer access)
CREATE TABLE IF NOT EXISTS client_users (
    id VARCHAR(255) PRIMARY KEY,
    merchant_id VARCHAR(255),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    phone_number VARCHAR(50),
    status VARCHAR(50) DEFAULT 'active', -- active, invited, suspended
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
);

-- Admin Activity Log
CREATE TABLE IF NOT EXISTS admin_activity_log (
    id VARCHAR(255) PRIMARY KEY,
    admin_id VARCHAR(255) NOT NULL,
    action VARCHAR(255) NOT NULL, -- merchant.created, merchant.suspended, etc.
    resource_type VARCHAR(50), -- merchant, transaction, provider
    resource_id VARCHAR(255),
    details JSONB,
    ip_address VARCHAR(255),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    FOREIGN KEY (admin_id) REFERENCES admin_users(id)
);

-- Add enabled field to providers table if not exists (for admin control)
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'providers' AND column_name = 'enabled'
    ) THEN
        ALTER TABLE providers ADD COLUMN enabled BOOLEAN DEFAULT true;
    END IF;
END $$;

-- Add business_photo column to merchants table if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'merchants' AND column_name = 'business_photo'
    ) THEN
        ALTER TABLE merchants ADD COLUMN business_photo VARCHAR(500);
    END IF;
END $$;

-- Add token approval columns to merchants table if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'merchants' AND column_name = 'token_status'
    ) THEN
        ALTER TABLE merchants ADD COLUMN token_status VARCHAR(20) DEFAULT 'pending';
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'merchants' AND column_name = 'token_requested_at'
    ) THEN
        ALTER TABLE merchants ADD COLUMN token_requested_at TIMESTAMP;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'merchants' AND column_name = 'token_approved_at'
    ) THEN
        ALTER TABLE merchants ADD COLUMN token_approved_at TIMESTAMP;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'merchants' AND column_name = 'token_approved_by'
    ) THEN
        ALTER TABLE merchants ADD COLUMN token_approved_by VARCHAR(255);
    END IF;
END $$;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_transactions_merchant_id ON transactions(merchant_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_wallets_owner_id ON wallets(owner_id);
CREATE INDEX IF NOT EXISTS idx_payout_lines_batch_id ON payout_lines(batch_id);
CREATE INDEX IF NOT EXISTS idx_payout_lines_status ON payout_lines(status);
CREATE INDEX IF NOT EXISTS idx_invoices_merchant_id ON invoices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_wallet_id ON subscriptions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_audit_ledger_txn_id ON audit_ledger(txn_id);
CREATE INDEX IF NOT EXISTS idx_audit_ledger_created_at ON audit_ledger(created_at);
CREATE INDEX IF NOT EXISTS idx_client_users_merchant_id ON client_users(merchant_id);
CREATE INDEX IF NOT EXISTS idx_client_users_status ON client_users(status);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers for updated_at
CREATE TRIGGER update_merchants_updated_at BEFORE UPDATE ON merchants FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_transactions_updated_at BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_client_users_updated_at BEFORE UPDATE ON client_users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

