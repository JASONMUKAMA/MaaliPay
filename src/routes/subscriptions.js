import express from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { checkIdempotency } from '../middleware/idempotency.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);
router.use(checkIdempotency);

// POST /subscriptions/plans
router.post('/plans', requireAdmin, async (req, res, next) => {
  try {
    const {
      name,
      price,
      currency,
      interval,
      trial_period_days,
      is_bundle = false,
      bundled_items = []
    } = req.body;

    const planId = `plan_${uuidv4()}`;

    const result = await query(
      `INSERT INTO subscription_plans (id, name, price, currency, interval, trial_period_days, is_bundle, bundled_items, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, NOW())
       RETURNING *`,
      [planId, name, price, currency, interval, trial_period_days || 0, is_bundle, JSON.stringify(bundled_items)]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /subscriptions
router.post('/', async (req, res, next) => {
  try {
    const {
      wallet_id,
      plan_id,
      start_date,
      payment_method,
      metadata
    } = req.body;

    const subscriptionId = `sub_${uuidv4()}`;

    // Get plan details
    const plan = await query('SELECT * FROM subscription_plans WHERE id = $1', [plan_id]);
    if (plan.rows.length === 0) {
      throw new AppError('Plan not found', 404, 'ERR_PLAN_NOT_FOUND');
    }

    const startDate = start_date ? new Date(start_date) : new Date();
    const trialDays = plan.rows[0].trial_period_days || 0;
    
    // Calculate next billing date
    const nextBilling = new Date(startDate);
    switch (plan.rows[0].interval) {
      case 'daily':
        nextBilling.setDate(nextBilling.getDate() + 1);
        break;
      case 'weekly':
        nextBilling.setDate(nextBilling.getDate() + 7);
        break;
      case 'monthly':
        nextBilling.setMonth(nextBilling.getMonth() + 1);
        break;
      case 'yearly':
        nextBilling.setFullYear(nextBilling.getFullYear() + 1);
        break;
    }

    const result = await query(
      `INSERT INTO subscriptions (id, wallet_id, plan_id, status, start_date, next_billing_date, payment_method, metadata, created_at)
       VALUES ($1, $2, $3, 'active', $4, $5, $6, $7::jsonb, NOW())
       RETURNING *`,
      [
        subscriptionId,
        wallet_id,
        plan_id,
        startDate,
        nextBilling,
        payment_method,
        JSON.stringify(metadata || {})
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /subscriptions/:id/cancel
router.post('/:id/cancel', async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'UPDATE subscriptions SET status = $1 WHERE id = $2 RETURNING *',
      ['cancelled', id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Subscription not found', 404, 'ERR_SUBSCRIPTION_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /subscriptions/:id/pause
router.post('/:id/pause', async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'UPDATE subscriptions SET status = $1 WHERE id = $2 RETURNING *',
      ['paused', id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Subscription not found', 404, 'ERR_SUBSCRIPTION_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /subscriptions/:id/resume
router.post('/:id/resume', async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'UPDATE subscriptions SET status = $1 WHERE id = $2 RETURNING *',
      ['active', id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Subscription not found', 404, 'ERR_SUBSCRIPTION_NOT_FOUND');
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// GET /subscriptions/:wallet_id
router.get('/:wallet_id', async (req, res, next) => {
  try {
    const { wallet_id } = req.params;

    const result = await query(
      `SELECT s.*, sp.name as plan_name, sp.price, sp.interval 
       FROM subscriptions s
       JOIN subscription_plans sp ON s.plan_id = sp.id
       WHERE s.wallet_id = $1 AND s.status != 'cancelled'
       ORDER BY s.created_at DESC`,
      [wallet_id]
    );

    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

export default router;


