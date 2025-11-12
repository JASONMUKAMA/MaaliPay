import express from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';
import { upload } from '../middleware/upload.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// POST /merchants
router.post('/', requireAdmin, async (req, res, next) => {
  try {
    const { name, contact_email } = req.body;
    
    if (!name || !contact_email) {
      throw new AppError('Name and contact_email required', 400, 'ERR_MISSING_FIELDS');
    }

    const merchantId = `m_${uuidv4()}`;
    const secretKey = uuidv4(); // In production, hash this

    const result = await query(
      `INSERT INTO merchants (id, name, contact_email, secret_key, status, token_status, token_requested_at, created_at)
       VALUES ($1, $2, $3, $4, 'active', 'pending', NOW(), NOW())
       RETURNING id, name, contact_email, status, token_status, token_requested_at, created_at`,
      [merchantId, name, contact_email, secretKey]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// GET /merchants
router.get('/', requireAdmin, async (req, res, next) => {
  try {
    const result = await query(
      'SELECT id, name, contact_email, status, created_at FROM merchants ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// GET /merchants/:merchant_id
router.get('/:merchant_id', async (req, res, next) => {
  try {
    const { merchant_id } = req.params;

    // Non-admins can only view their own merchant profile
    if (req.merchant.role !== 'admin' && req.merchant_id !== merchant_id) {
      throw new AppError('Forbidden', 403, 'ERR_FORBIDDEN');
    }

    const result = await query(
      `SELECT id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at
       FROM merchants WHERE id = $1`,
      [merchant_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;

// ==================== Merchant Self-Management ====================

// GET /merchants/me - Current merchant profile
router.get('/me', async (req, res, next) => {
  try {
    const merchantId = req.merchant_id;
    if (!merchantId) {
      throw new AppError('Unable to determine merchant', 401, 'ERR_UNAUTHORIZED');
    }

    const result = await query(
      `SELECT id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at
       FROM merchants WHERE id = $1`,
      [merchantId]
    );

    if (result.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /merchants/me/photo - Upload business photo (merchant can upload their own only)
router.post('/me/photo', upload.single('photo'), async (req, res, next) => {
  try {
    const merchantId = req.merchant_id;
    if (!merchantId) {
      throw new AppError('Unable to determine merchant', 401, 'ERR_UNAUTHORIZED');
    }

    if (!req.file) {
      throw new AppError('No file uploaded', 400, 'ERR_NO_FILE');
    }

    const photoUrl = `/uploads/merchants/${req.file.filename}`;

    // Fetch existing photo to delete after update
    const existing = await query(
      'SELECT business_photo FROM merchants WHERE id = $1',
      [merchantId]
    );

    if (existing.rows.length === 0) {
      fs.unlinkSync(req.file.path);
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    const existingPhoto = existing.rows[0].business_photo;

    const result = await query(
      `UPDATE merchants
       SET business_photo = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, contact_email, business_photo, status, created_at, updated_at`,
      [photoUrl, merchantId]
    );

    // Delete old file if present
    if (existingPhoto && existingPhoto.startsWith('/uploads/merchants/')) {
      const oldPhotoPath = path.join(__dirname, '..', existingPhoto);
      if (fs.existsSync(oldPhotoPath)) {
        try { fs.unlinkSync(oldPhotoPath); } catch (_) { /* ignore */ }
      }
    }

    res.json({ ...result.rows[0], message: 'Business photo uploaded successfully' });
  } catch (error) {
    if (req.file && req.file.path) {
      try { fs.unlinkSync(req.file.path); } catch (_) { /* ignore */ }
    }
    next(error);
  }
});

// POST /merchants/me/token/request - Merchant requests token approval
router.post('/me/token/request', async (req, res, next) => {
  try {
    const merchantId = req.merchant_id;
    if (!merchantId) {
      throw new AppError('Unable to determine merchant', 401, 'ERR_UNAUTHORIZED');
    }

    const existing = await query(
      `SELECT token_status FROM merchants WHERE id = $1`,
      [merchantId]
    );

    if (existing.rows.length === 0) {
      throw new AppError('Merchant not found', 404, 'ERR_MERCHANT_NOT_FOUND');
    }

    const currentStatus = existing.rows[0].token_status || 'pending';
    if (currentStatus === 'approved') {
      throw new AppError('Token already approved. You may generate a token from the dashboard.', 400, 'ERR_TOKEN_ALREADY_APPROVED');
    }

    const result = await query(
      `UPDATE merchants
       SET token_status = 'pending',
           token_requested_at = NOW(),
           token_approved_at = NULL,
           token_approved_by = NULL,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, name, contact_email, business_photo, status, token_status, token_requested_at, token_approved_at, token_approved_by, created_at, updated_at`,
      [merchantId]
    );

    res.json({
      message: 'Token approval request submitted',
      merchant: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

