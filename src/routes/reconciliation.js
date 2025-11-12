import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);

// GET /reconciliation/:date
router.get('/:date', async (req, res, next) => {
  try {
    const { date } = req.params;
    const targetDate = new Date(date);

    if (isNaN(targetDate.getTime())) {
      throw new AppError('Invalid date format', 400, 'ERR_INVALID_DATE');
    }

    const startOfDay = new Date(targetDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Get transactions for the day
    const transactions = await query(
      `SELECT 
        id,
        type,
        amount,
        currency,
        status,
        provider,
        provider_reference,
        fee,
        created_at
       FROM transactions
       WHERE created_at >= $1 AND created_at <= $2
       ORDER BY created_at`,
      [startOfDay, endOfDay]
    );

    // Aggregate by provider and status
    const summary = await query(
      `SELECT 
        provider,
        status,
        COUNT(*) as count,
        SUM(amount) as total_amount
       FROM transactions
       WHERE created_at >= $1 AND created_at <= $2
       GROUP BY provider, status
       ORDER BY provider, status`,
      [startOfDay, endOfDay]
    );

    res.json({
      date: date,
      transactions: transactions.rows,
      summary: summary.rows,
      total_transactions: transactions.rows.length,
      total_amount: transactions.rows.reduce((sum, txn) => sum + parseFloat(txn.amount || 0), 0)
    });
  } catch (error) {
    next(error);
  }
});

export default router;


