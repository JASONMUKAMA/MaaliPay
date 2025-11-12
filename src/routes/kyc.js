import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);

// POST /kyc/submit
router.post('/submit', async (req, res, next) => {
  try {
    const { wallet_id, kyc_level, documents } = req.body;

    if (!wallet_id || !kyc_level || !documents || !Array.isArray(documents)) {
      throw new AppError('wallet_id, kyc_level, and documents array required', 400, 'ERR_MISSING_KYC_FIELDS');
    }

    // Validate wallet exists
    const wallet = await query('SELECT id FROM wallets WHERE id = $1', [wallet_id]);
    if (wallet.rows.length === 0) {
      throw new AppError('Wallet not found', 404, 'ERR_WALLET_NOT_FOUND');
    }

    const reviewId = `review_${uuidv4()}`;

    // Store KYC submission
    await query(
      `INSERT INTO kyc_submissions (id, wallet_id, kyc_level, documents, status, created_at)
       VALUES ($1, $2, $3, $4::jsonb, 'PENDING_REVIEW', NOW())`,
      [reviewId, wallet_id, kyc_level, JSON.stringify(documents)]
    );

    // Update wallet KYC status
    await query(
      'UPDATE wallets SET kyc_level = $1 WHERE id = $2',
      [kyc_level, wallet_id]
    );

    res.json({
      status: 'PENDING_REVIEW',
      review_id: reviewId
    });
  } catch (error) {
    next(error);
  }
});

// GET /kyc/:wallet_id
router.get('/:wallet_id', async (req, res, next) => {
  try {
    const { wallet_id } = req.params;

    const wallet = await query(
      'SELECT kyc_level, verified FROM wallets WHERE id = $1',
      [wallet_id]
    );

    if (wallet.rows.length === 0) {
      throw new AppError('Wallet not found', 404, 'ERR_WALLET_NOT_FOUND');
    }

    const latestSubmission = await query(
      `SELECT * FROM kyc_submissions WHERE wallet_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [wallet_id]
    );

    res.json({
      wallet_id,
      kyc_level: wallet.rows[0].kyc_level,
      verified: wallet.rows[0].verified,
      latest_submission: latestSubmission.rows.length > 0 ? {
        status: latestSubmission.rows[0].status,
        kyc_level: latestSubmission.rows[0].kyc_level,
        created_at: latestSubmission.rows[0].created_at
      } : null
    });
  } catch (error) {
    next(error);
  }
});

export default router;

