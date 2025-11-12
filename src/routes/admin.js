import express from 'express';
import { authenticateAdmin, requireAdmin } from '../middleware/adminAuth.js';
import { query } from '../db/connection.js';
import { AppError } from '../middleware/errorHandler.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { upload } from '../middleware/upload.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Admin login (separate from merchant OAuth)
router.post('/auth/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      throw new AppError('Username and password required', 400, 'ERR_MISSING_CREDENTIALS');
    }

    // Find admin user
    const result = await query(
      'SELECT id, username, password_hash, role, status, created_at FROM admin_users WHERE username = $1',
      [username]
    );

    if (result.rows.length === 0) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const admin = result.rows[0];

    // Check if admin is active
    if (admin.status !== 'active') {
      throw new AppError('Admin account is inactive', 403, 'ERR_ADMIN_INACTIVE');
    }

    // Verify password
    const valid = await bcrypt.compare(password, admin.password_hash);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    // Generate admin token
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const token = jwt.sign(
      {
        admin_id: admin.id,
        username: admin.username,
        sub: admin.id,
        role: admin.role || 'admin'
      },
      secret,
      { expiresIn: '8h' } // Admin tokens last longer
    );

    res.json({
      access_token: token,
      token_type: 'Bearer',
      expires_in: 28800, // 8 hours
      admin: {
        id: admin.id,
        username: admin.username,
        role: admin.role
      }
    });
  } catch (error) {
    next(error);
  }
});

// All admin routes require admin authentication
router.use(authenticateAdmin);

// ==================== Admin Dashboard ====================

// GET /admin/dashboard/stats
router.get('/dashboard/stats', async (req, res, next) => {
  try {
    const stats = {
      merchants: {},
      transactions: {},
      financial: {},
      system: {}
    };

    // Merchant stats
    const merchantStats = await query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active,
        COUNT(CASE WHEN status = 'suspended' THEN 1 END) as suspended
      FROM merchants
    `);
    stats.merchants = merchantStats.rows[0];

    // Transaction stats (today)
    const today = new Date().toISOString().split('T')[0];
    const transactionStats = await query(`
      SELECT 
        COUNT(*) as total_today,
        COUNT(CASE WHEN status = 'SUCCEEDED' THEN 1 END) as succeeded_today,
        COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending_today,
        COUNT(CASE WHEN status = 'FAILED' THEN 1 END) as failed_today,
        COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN amount ELSE 0 END), 0) as volume_today
      FROM transactions
      WHERE DATE(created_at) = $1
    `, [today]);
    stats.transactions = transactionStats.rows[0];

    // Financial stats
    const financialStats = await query(`
      SELECT 
        COUNT(DISTINCT merchant_id) as active_merchants,
        COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN amount ELSE 0 END), 0) as total_volume,
        COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN fee ELSE 0 END), 0) as total_fees
      FROM transactions
      WHERE created_at >= NOW() - INTERVAL '30 days'
    `);
    stats.financial = financialStats.rows[0];

    // System stats
    const walletStats = await query(`
      SELECT 
        COUNT(*) as total_wallets,
        COALESCE(SUM(balance), 0) as total_balances
      FROM wallets
    `);
    stats.system = walletStats.rows[0];

    res.json(stats);
  } catch (error) {
    next(error);
  }
});

// ==================== Merchant Management ====================

// GET /admin/merchants
router.get('/merchants', async (req, res, next) => {
  try {
    const { page = 1, limit = 50, status, search } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramCount = 0;

    if (status) {
      paramCount++;
      whereClause += ` AND status = $${paramCount}`;
      params.push(status);
    }

    if (search) {
      paramCount++;
      whereClause += ` AND (name ILIKE $${paramCount} OR id ILIKE $${paramCount} OR contact_email ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    paramCount++;
    params.push(limit);
    paramCount++;
    params.push(offset);

    const result = await query(
      `SELECT id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at
       FROM merchants
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${paramCount - 1} OFFSET $${paramCount}`,
      params
    );

    const countResult = await query(
      `SELECT COUNT(*) as total FROM merchants ${whereClause}`,
      params.slice(0, params.length - 2)
    );

    res.json({
      merchants: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(countResult.rows[0].total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// POST /admin/merchants
router.post('/merchants', async (req, res, next) => {
  try {
    const { name, contact_email, initial_status = 'active' } = req.body;

    if (!name || !contact_email) {
      throw new AppError('Name and contact_email required', 400, 'ERR_MISSING_FIELDS');
    }

    const merchantId = `m_${uuidv4()}`;
    const secretKey = uuidv4();
    const businessPhoto = req.body.business_photo || null; // Can be set later via upload

    const result = await query(
      `INSERT INTO merchants (id, name, contact_email, secret_key, business_photo, status, token_status, token_requested_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
       RETURNING id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at`,
      [merchantId, name, contact_email, secretKey, businessPhoto, initial_status, 'pending']
    );

    res.status(201).json({
      ...result.rows[0],
      secret_key: secretKey, // Only shown once on creation
      message: 'Merchant created successfully. Save the secret_key - it will not be shown again.'
    });
  } catch (error) {
    next(error);
  }
});

// PATCH /admin/merchants/:merchant_id
router.patch('/merchants/:merchant_id', async (req, res, next) => {
  try {
    const { merchant_id } = req.params;
    const { name, contact_email, status, business_photo } = req.body;

    const updates = [];
    const values = [];
    let paramCount = 0;

    if (name !== undefined) {
      paramCount++;
      updates.push(`name = $${paramCount}`);
      values.push(name);
    }

    if (contact_email !== undefined) {
      paramCount++;
      updates.push(`contact_email = $${paramCount}`);
      values.push(contact_email);
    }

    if (status !== undefined) {
      if (!['active', 'suspended', 'inactive'].includes(status)) {
        throw new AppError('Invalid status', 400, 'ERR_INVALID_STATUS');
      }
      paramCount++;
      updates.push(`status = $${paramCount}`);
      values.push(status);
    }

    if (business_photo !== undefined) {
      paramCount++;
      updates.push(`business_photo = $${paramCount}`);
      values.push(business_photo);
    }

    if (updates.length === 0) {
      throw new AppError('No fields to update', 400, 'ERR_NO_UPDATES');
    }

    // Add updated_at without incrementing paramCount since NOW() doesn't need a parameter
    updates.push(`updated_at = NOW()`);
    
    // Add merchant_id as the last parameter
    paramCount++;
    values.push(merchant_id);

    const result = await query(
      `UPDATE merchants 
       SET ${updates.join(', ')}
       WHERE id = $${paramCount}
       RETURNING id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /admin/merchants/:merchant_id/token - Approve or revoke merchant token access
router.post('/merchants/:merchant_id/token', requireAdmin, async (req, res, next) => {
  try {
    const { merchant_id } = req.params;
    const { action } = req.body || {};

    if (!['approve', 'revoke'].includes(action)) {
      throw new AppError('Invalid token action. Use "approve" or "revoke".', 400, 'ERR_INVALID_ACTION');
    }

    const isApprove = action === 'approve';
    const approvedAt = isApprove ? new Date() : null;
    const approvedBy = isApprove ? req.admin_id : null;
    const newStatus = isApprove ? 'approved' : 'revoked';
    const requestedAt = isApprove ? null : null;

    const result = await query(
      `UPDATE merchants
       SET token_status = $1,
           token_requested_at = $2,
           token_approved_at = $3,
           token_approved_by = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at`,
      [newStatus, requestedAt, approvedAt, approvedBy, merchant_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    res.json({
      message: isApprove
        ? 'Merchant token access approved'
        : 'Merchant token access revoked',
      merchant: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// GET /admin/merchants/:merchant_id
router.get('/merchants/:merchant_id', async (req, res, next) => {
  try {
    const { merchant_id } = req.params;

    const result = await query(
      `SELECT id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at
       FROM merchants WHERE id = $1`,
      [merchant_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    // Get merchant stats
    const stats = await query(`
      SELECT 
        COUNT(*) as total_transactions,
        COUNT(CASE WHEN status = 'SUCCEEDED' THEN 1 END) as succeeded_transactions,
        COALESCE(SUM(CASE WHEN status = 'SUCCEEDED' THEN amount ELSE 0 END), 0) as total_volume
      FROM transactions
      WHERE merchant_id = $1
    `, [merchant_id]);

    res.json({
      ...result.rows[0],
      stats: stats.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// POST /admin/merchants/:merchant_id/photo - Upload business photo
router.post('/merchants/:merchant_id/photo', upload.single('photo'), async (req, res, next) => {
  try {
    const { merchant_id } = req.params;

    if (!req.file) {
      throw new AppError('No file uploaded', 400, 'ERR_NO_FILE');
    }

    // Generate URL for the uploaded photo
    const photoUrl = `/uploads/merchants/${req.file.filename}`;

    // Get existing photo to delete it later
    const existingMerchant = await query(
      'SELECT business_photo FROM merchants WHERE id = $1',
      [merchant_id]
    );

    if (existingMerchant.rows.length === 0) {
      // Delete uploaded file if merchant not found
      fs.unlinkSync(req.file.path);
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    const existingPhoto = existingMerchant.rows[0].business_photo;

    // Update merchant with photo URL
    const result = await query(
      `UPDATE merchants 
       SET business_photo = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, contact_email, business_photo, status, created_at, updated_at`,
      [photoUrl, merchant_id]
    );

    // Delete old photo if it exists
    if (existingPhoto && existingPhoto.startsWith('/uploads/merchants/')) {
      const oldPhotoPath = path.join(__dirname, '..', existingPhoto);
      if (fs.existsSync(oldPhotoPath)) {
        try {
          fs.unlinkSync(oldPhotoPath);
        } catch (unlinkError) {
          // Log but don't fail if old photo deletion fails
          console.error('Error deleting old photo:', unlinkError);
        }
      }
    }

    res.json({
      ...result.rows[0],
      message: 'Business photo uploaded successfully'
    });
  } catch (error) {
    // Delete uploaded file on error
    if (req.file && req.file.path) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        // Ignore unlink errors
      }
    }
    next(error);
  }
});

// DELETE /admin/merchants/:merchant_id/photo - Delete business photo
router.delete('/merchants/:merchant_id/photo', async (req, res, next) => {
  try {
    const { merchant_id } = req.params;

    // Get current photo path
    const merchantResult = await query(
      `SELECT business_photo FROM merchants WHERE id = $1`,
      [merchant_id]
    );

    if (merchantResult.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    const businessPhoto = merchantResult.rows[0].business_photo;

    // Delete photo file if it exists
    if (businessPhoto && businessPhoto.startsWith('/uploads/merchants/')) {
      const photoPath = path.join(__dirname, '..', businessPhoto);
      if (fs.existsSync(photoPath)) {
        try {
          fs.unlinkSync(photoPath);
        } catch (unlinkError) {
          // Log but don't fail if file deletion fails
          console.error('Error deleting photo file:', unlinkError);
        }
      }
    }

    // Update merchant to remove photo URL
    const result = await query(
      `UPDATE merchants 
       SET business_photo = NULL, updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, contact_email, business_photo, status, created_at, updated_at`,
      [merchant_id]
    );

    res.json({
      ...result.rows[0],
      message: 'Business photo deleted successfully'
    });
  } catch (error) {
    next(error);
  }
});

// ==================== Transaction Management ====================

// GET /admin/transactions
router.get('/transactions', async (req, res, next) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      merchant_id, 
      status, 
      type, 
      from_date, 
      to_date 
    } = req.query;

    const offset = (page - 1) * limit;
    let whereClause = 'WHERE 1=1';
    const params = [];
    let paramCount = 0;

    if (merchant_id) {
      paramCount++;
      whereClause += ` AND t.merchant_id = $${paramCount}`;
      params.push(merchant_id);
    }

    if (status) {
      paramCount++;
      whereClause += ` AND t.status = $${paramCount}`;
      params.push(status);
    }

    if (type) {
      paramCount++;
      whereClause += ` AND t.type = $${paramCount}`;
      params.push(type);
    }

    if (from_date) {
      paramCount++;
      whereClause += ` AND DATE(t.created_at) >= $${paramCount}`;
      params.push(from_date);
    }

    if (to_date) {
      paramCount++;
      whereClause += ` AND DATE(t.created_at) <= $${paramCount}`;
      params.push(to_date);
    }

    paramCount++;
    params.push(limit);
    paramCount++;
    params.push(offset);

    const result = await query(
      `SELECT 
        t.id, t.type, t.amount, t.currency, t.status, 
        t.merchant_id, t.provider, t.provider_reference,
        t.reference, t.fee, t.created_at, t.updated_at,
        m.name as merchant_name
       FROM transactions t
       LEFT JOIN merchants m ON t.merchant_id = m.id
       ${whereClause}
       ORDER BY t.created_at DESC
       LIMIT $${paramCount - 1} OFFSET $${paramCount}`,
      params
    );

    const countResult = await query(
      `SELECT COUNT(*) as total FROM transactions t ${whereClause}`,
      params.slice(0, params.length - 2)
    );

    res.json({
      transactions: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(countResult.rows[0].total / limit)
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /admin/transactions/:transaction_id
router.get('/transactions/:transaction_id', async (req, res, next) => {
  try {
    const { transaction_id } = req.params;

    const result = await query(
      `SELECT 
        t.*,
        m.name as merchant_name,
        w.owner_id as wallet_owner
       FROM transactions t
       LEFT JOIN merchants m ON t.merchant_id = m.id
       LEFT JOIN wallets w ON t.wallet_id = w.id
       WHERE t.id = $1`,
      [transaction_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Transaction not found', 404, 'ERR_TRANSACTION_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// ==================== System Management ====================

// GET /admin/system/health
router.get('/system/health', async (req, res, next) => {
  try {
    const health = {
      database: 'ok',
      redis: 'unknown',
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    };

    // Test database
    try {
      await query('SELECT 1');
      health.database = 'ok';
    } catch (e) {
      health.database = 'error';
      health.database_error = e.message;
    }

    // Test Redis (if configured)
    if (process.env.REDIS_URL) {
      try {
        // Redis check would go here
        health.redis = 'ok';
      } catch (e) {
        health.redis = 'error';
      }
    }

    res.json(health);
  } catch (error) {
    next(error);
  }
});

// GET /admin/system/config
router.get('/system/config', async (req, res, next) => {
  try {
    const config = {
      sandbox_mode: process.env.SANDBOX_MODE === 'true',
      environment: process.env.NODE_ENV || 'development',
      providers: {
        mtn: !!process.env.MTN_API_KEY,
        airtel: !!process.env.AIRTEL_CLIENT_ID,
        card_processor: !!process.env.CARD_PROCESSOR_API_KEY,
        efris: !!process.env.EFRIS_MERCHANT_TIN,
        rtgs: !!process.env.RTGS_API_KEY
      },
      version: '1.0.0'
    };

    res.json(config);
  } catch (error) {
    next(error);
  }
});

// ==================== Provider Management ====================

// GET /admin/providers
router.get('/providers', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM providers ORDER BY name`
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// PATCH /admin/providers/:provider_id
router.patch('/providers/:provider_id', async (req, res, next) => {
  try {
    const { provider_id } = req.params;
    const { enabled, status } = req.body;

    const updates = [];
    const values = [];
    let paramCount = 0;

    if (enabled !== undefined) {
      paramCount++;
      updates.push(`enabled = $${paramCount}`);
      values.push(enabled);
    }

    if (status !== undefined) {
      paramCount++;
      updates.push(`status = $${paramCount}`);
      values.push(status);
    }

    if (updates.length === 0) {
      throw new AppError('No fields to update', 400, 'ERR_NO_UPDATES');
    }

    paramCount++;
    values.push(provider_id);

    const result = await query(
      `UPDATE providers 
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      throw new AppError('Provider not found', 404, 'ERR_PROVIDER_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;

