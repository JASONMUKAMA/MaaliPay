import express from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../middleware/errorHandler.js';
import { query } from '../db/connection.js';

const router = express.Router();

// POST /oauth/token/request - request admin approval for merchant token
router.post('/token/request', async (req, res, next) => {
  try {
    const { client_id, client_secret } = req.body || {};

    if (!client_id || !client_secret) {
      throw new AppError('client_id and client_secret required', 400, 'ERR_MISSING_FIELDS');
    }

    const merchantResult = await query(
      `SELECT id, name, status, token_status, token_requested_at, token_approved_at, token_approved_by
       FROM merchants
       WHERE id = $1 AND secret_key = $2`,
      [client_id, client_secret]
    );

    if (merchantResult.rows.length === 0) {
      throw new AppError('Invalid client credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const merchant = merchantResult.rows[0];

    if (merchant.status !== 'active') {
      throw new AppError('Merchant account not active', 403, 'ERR_MERCHANT_INACTIVE');
    }

    if (merchant.token_status === 'approved') {
      return res.json({
        message: 'Token already approved. You can generate an access token.',
        merchant: {
          id: merchant.id,
          token_status: merchant.token_status,
          token_requested_at: merchant.token_requested_at,
          token_approved_at: merchant.token_approved_at,
          token_approved_by: merchant.token_approved_by
        }
      });
    }

    const updateResult = await query(
      `UPDATE merchants
       SET token_status = 'pending',
           token_requested_at = NOW(),
           token_approved_at = NULL,
           token_approved_by = NULL,
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, token_status, token_requested_at, token_approved_at, token_approved_by`,
      [merchant.id]
    );

    res.json({
      message: 'Token approval request submitted. An administrator will review your request.',
      merchant: updateResult.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// POST /oauth/token
router.post('/token', async (req, res, next) => {
  try {
    const { grant_type, client_id, client_secret } = req.body;

    if (grant_type !== 'client_credentials') {
      throw new AppError('Unsupported grant type', 400, 'ERR_UNSUPPORTED_GRANT_TYPE');
    }

    // Validate client credentials
    const result = await query(
      `SELECT id, name, status, token_status
       FROM merchants
       WHERE id = $1 AND secret_key = $2`,
      [client_id, client_secret]
    );

    if (result.rows.length === 0) {
      throw new AppError('Invalid client credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const merchant = result.rows[0];
    if (merchant.status !== 'active') {
      throw new AppError('Merchant account not active', 403, 'ERR_MERCHANT_INACTIVE');
    }

    if (merchant.token_status !== 'approved') {
      throw new AppError('Merchant access token requires admin approval', 403, 'ERR_TOKEN_NOT_APPROVED');
    }

    // Generate JWT
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const token = jwt.sign(
      {
        merchant_id: merchant.id,
        sub: merchant.id,
        role: 'merchant'
      },
      secret,
      { expiresIn: '1h' }
    );

    res.json({
      access_token: token,
      token_type: 'Bearer',
      expires_in: 3600
    });
  } catch (error) {
    next(error);
  }
});

export default router;


