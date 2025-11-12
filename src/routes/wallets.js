import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);

// POST /wallets
router.post('/', async (req, res, next) => {
  try {
    const { owner_id, currency = 'UGX', type = 'personal', metadata } = req.body;

    const walletId = `w_${uuidv4()}`;

    const result = await query(
      `INSERT INTO wallets (id, owner_id, currency, type, balance, kyc_level, verified, metadata, created_at)
       VALUES ($1, $2, $3, $4, 0, 'none', false, $5::jsonb, NOW())
       RETURNING id, owner_id, currency, balance, kyc_level, verified, type, created_at`,
      [walletId, owner_id, currency, type, JSON.stringify(metadata || {})]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// GET /wallets/:wallet_id
router.get('/:wallet_id', async (req, res, next) => {
  try {
    const { wallet_id } = req.params;

    const result = await query(
      'SELECT id, owner_id, currency, balance, kyc_level, verified, type, metadata, created_at FROM wallets WHERE id = $1',
      [wallet_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Wallet not found', 404, 'ERR_WALLET_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// GET /wallets/:wallet_id/balance
router.get('/:wallet_id/balance', async (req, res, next) => {
  try {
    const { wallet_id } = req.params;

    const result = await query(
      'SELECT id as wallet_id, balance, currency FROM wallets WHERE id = $1',
      [wallet_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Wallet not found', 404, 'ERR_WALLET_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /wallets/transfer
router.post('/transfer', async (req, res, next) => {
  try {
    const { from_wallet, to_wallet, amount, currency, reference } = req.body;

    if (!from_wallet || !to_wallet || !amount || amount <= 0) {
      throw new AppError('Invalid transfer parameters', 400, 'ERR_INVALID_TRANSFER');
    }

    // Start transaction
    await query('BEGIN');

    try {
      // Check source wallet balance
      const fromWallet = await query('SELECT balance, currency FROM wallets WHERE id = $1 FOR UPDATE', [from_wallet]);
      if (fromWallet.rows.length === 0) {
        throw new AppError('Source wallet not found', 404, 'ERR_WALLET_NOT_FOUND');
      }
      if (fromWallet.rows[0].balance < amount) {
        throw new AppError('Insufficient balance', 400, 'ERR_INSUFFICIENT_BALANCE');
      }

      // Update wallets
      await query('UPDATE wallets SET balance = balance - $1 WHERE id = $2', [amount, from_wallet]);
      await query('UPDATE wallets SET balance = balance + $1 WHERE id = $2', [amount, to_wallet]);

      // Create transaction record
      const txnId = `txn_${uuidv4()}`;
      await query(
        `INSERT INTO transactions (id, type, amount, currency, status, wallet_id, reference, created_at)
         VALUES ($1, 'transfer', $2, $3, 'SUCCEEDED', $4, $5, NOW())`,
        [txnId, amount, currency || fromWallet.rows[0].currency, from_wallet, reference]
      );

      await query('COMMIT');

      res.json({
        transaction_id: txnId,
        status: 'SUCCEEDED',
        from_wallet,
        to_wallet,
        amount
      });
    } catch (error) {
      await query('ROLLBACK');
      throw error;
    }
  } catch (error) {
    next(error);
  }
});

export default router;


