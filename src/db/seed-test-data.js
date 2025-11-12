import { query } from './connection.js';
import { logger } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcrypt';
import { seedAdmin } from './seed-admin.js';

async function seedTestData() {
  try {
    logger.info('Seeding test data...');

    // Create test merchant
    const merchantId = 'm_test';
    const merchantSecret = 'test_secret_123';

    // Check if merchant already exists
    const existing = await query('SELECT id FROM merchants WHERE id = $1', [merchantId]);
    
    if (existing.rows.length === 0) {
      await query(
        `INSERT INTO merchants (id, name, contact_email, secret_key, status, created_at)
         VALUES ($1, $2, $3, $4, $5, NOW())`,
        [merchantId, 'Test Merchant', 'test@maalipay.example', merchantSecret, 'active']
      );
      logger.info('✓ Created test merchant:', merchantId);
      logger.info('  Client ID:', merchantId);
      logger.info('  Client Secret:', merchantSecret);
    } else {
      logger.info('Test merchant already exists');
    }

    // Create test wallet
    const walletId = 'w_test';
    const walletCheck = await query('SELECT id FROM wallets WHERE id = $1', [walletId]);
    
    if (walletCheck.rows.length === 0) {
      await query(
        `INSERT INTO wallets (id, owner_id, currency, balance, kyc_level, verified, type, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [walletId, 'user_test', 'UGX', 100000.00, 'tier2', true, 'personal']
      );
      logger.info('✓ Created test wallet:', walletId);
      logger.info('  Balance: 100,000 UGX');
    } else {
      logger.info('Test wallet already exists');
    }

    // Create test subscription plan
    const planId = 'plan_monthly_test';
    const planCheck = await query('SELECT id FROM subscription_plans WHERE id = $1', [planId]);
    
    if (planCheck.rows.length === 0) {
      await query(
        `INSERT INTO subscription_plans (id, name, price, currency, interval, trial_period_days, is_bundle, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [planId, 'Monthly Plan', 5000.00, 'UGX', 'monthly', 7, false]
      );
      logger.info('✓ Created test subscription plan:', planId);
    } else {
      logger.info('Test subscription plan already exists');
    }

    logger.info('\n✅ Test data seeded successfully!');
    logger.info('\n📝 Test Credentials:');
    logger.info('   Client ID: m_test');
    logger.info('   Client Secret: test_secret_123');
    logger.info('\n🧪 Test the API:');
    logger.info('   Get token: POST http://localhost:3000/v1/oauth/token');
    logger.info('   Body: grant_type=client_credentials&client_id=m_test&client_secret=test_secret_123');

    // Create sample client user
    const clientUserId = 'c_test_user';
    const clientEmail = 'client@maalipay.example';
    const clientPassword = 'client123';

    const clientExisting = await query('SELECT id FROM client_users WHERE id = $1', [clientUserId]);
    if (clientExisting.rows.length === 0) {
      const passwordHash = await bcrypt.hash(clientPassword, 10);
      await query(
        `INSERT INTO client_users (id, email, password_hash, full_name, phone_number, status, created_at)
         VALUES ($1, $2, $3, $4, $5, 'active', NOW())`,
        [clientUserId, clientEmail, passwordHash, 'Test Client', '+256770000000']
      );
      logger.info('\n✓ Created sample client user:');
      logger.info(`   Email: ${clientEmail}`);
      logger.info(`   Password: ${clientPassword}`);
    } else {
      logger.info('\nSample client user already exists');
    }

    // Seed admin user
    logger.info('\n📝 Seeding admin user...');
    await seedAdmin();
    
    logger.info('\n✅ All seed data created!');
    process.exit(0);
  } catch (error) {
    logger.error('Seed failed:', error);
    process.exit(1);
  }
}

seedTestData();

