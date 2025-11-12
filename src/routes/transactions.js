import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);

// GET /transactions
router.get('/', async (req, res, next) => {
  try {
    const { merchant_id, from, to, status } = req.query;

    let queryText = 'SELECT * FROM transactions WHERE 1=1';
    const params = [];
    let paramCount = 0;

    if (merchant_id) {
      paramCount++;
      queryText += ` AND merchant_id = $${paramCount}`;
      params.push(merchant_id);
    }

    if (status) {
      paramCount++;
      queryText += ` AND status = $${paramCount}`;
      params.push(status);
    }

    if (from) {
      paramCount++;
      queryText += ` AND created_at >= $${paramCount}`;
      params.push(new Date(from));
    }

    if (to) {
      paramCount++;
      queryText += ` AND created_at <= $${paramCount}`;
      params.push(new Date(to));
    }

    queryText += ' ORDER BY created_at DESC LIMIT 100';

    const result = await query(queryText, params);

    res.json({
      transactions: result.rows,
      count: result.rows.length
    });
  } catch (error) {
    next(error);
  }
});

// GET /transactions/:transaction_id
router.get('/:transaction_id', async (req, res, next) => {
  try {
    const { transaction_id } = req.params;

    const result = await query('SELECT * FROM transactions WHERE id = $1', [transaction_id]);

    if (result.rows.length === 0) {
      throw new AppError('Transaction not found', 404, 'ERR_TRANSACTION_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;

