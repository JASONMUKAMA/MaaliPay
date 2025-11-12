import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

import { query } from '../db/connection.js';
import { AppError } from '../middleware/errorHandler.js';
import { authenticate, requireClient } from '../middleware/auth.js';

const router = express.Router();

/**
 * Helpers
 */
function normalizeEmail(email = '') {
  return email.trim().toLowerCase();
}

async function buildClientResponse(clientId) {
  const result = await query(
    `SELECT id, merchant_id, email, full_name, phone_number, status, created_at, updated_at
     FROM client_users
     WHERE id = $1`,
    [clientId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return result.rows[0];
}

/**
 * POST /clients/auth/register
 * Lightweight client registration (can be replaced by merchant-driven invites)
 */
router.post('/auth/register', async (req, res, next) => {
  try {
    const {
      email,
      password,
      full_name,
      phone_number,
      merchant_id = null
    } = req.body || {};

    if (!email || !password) {
      throw new AppError('Email and password are required', 400, 'ERR_MISSING_FIELDS');
    }

    const normalizedEmail = normalizeEmail(email);

    // Ensure email unique
    const existing = await query(
      'SELECT id FROM client_users WHERE email = $1',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      throw new AppError('Email already registered', 409, 'ERR_EMAIL_EXISTS');
    }

    const clientId = `c_${uuidv4()}`;
    const passwordHash = await bcrypt.hash(password, 10);

    await query(
      `INSERT INTO client_users (id, merchant_id, email, password_hash, full_name, phone_number, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, 'active', NOW())`,
      [clientId, merchant_id, normalizedEmail, passwordHash, full_name || null, phone_number || null]
    );

    const client = await buildClientResponse(clientId);

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const token = jwt.sign(
      {
        client_id: client.id,
        merchant_id: client.merchant_id,
        sub: client.id,
        role: 'client'
      },
      secret,
      { expiresIn: '2h' }
    );

    res.status(201).json({
      message: 'Client account created successfully',
      client,
      access_token: token,
      token_type: 'Bearer',
      expires_in: 7200
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /clients/auth/login
 * Client login using email/password
 */
router.post('/auth/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      throw new AppError('Email and password are required', 400, 'ERR_MISSING_FIELDS');
    }

    const normalizedEmail = normalizeEmail(email);
    const result = await query(
      `SELECT id, merchant_id, email, password_hash, full_name, phone_number, status
       FROM client_users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const client = result.rows[0];

    if (client.status !== 'active') {
      throw new AppError('Client account is not active', 403, 'ERR_CLIENT_INACTIVE');
    }

    const valid = await bcrypt.compare(password, client.password_hash);
    if (!valid) {
      throw new AppError('Invalid credentials', 401, 'ERR_INVALID_CREDENTIALS');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const token = jwt.sign(
      {
        client_id: client.id,
        merchant_id: client.merchant_id,
        sub: client.id,
        role: 'client'
      },
      secret,
      { expiresIn: '2h' }
    );

    res.json({
      access_token: token,
      token_type: 'Bearer',
      expires_in: 7200,
      client: {
        id: client.id,
        email: client.email,
        full_name: client.full_name,
        merchant_id: client.merchant_id,
        phone_number: client.phone_number
      }
    });
  } catch (error) {
    next(error);
  }
});

// All routes below require authentication
router.use(authenticate);

/**
 * GET /clients/me
 * Return the current client profile
 */
router.get('/me', requireClient, async (req, res, next) => {
  try {
    const profile = await buildClientResponse(req.client_id);

    if (!profile) {
      throw new AppError('Client not found', 404, 'ERR_CLIENT_NOT_FOUND');
    }

    res.json(profile);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /clients/wallets
 * Return wallets associated with the client account (owner_id = client_id)
 */
router.get('/wallets', requireClient, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, currency, balance, kyc_level, verified, type, metadata, created_at, updated_at
       FROM wallets
       WHERE owner_id = $1
       ORDER BY created_at DESC`,
      [req.client_id]
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

export default router;


