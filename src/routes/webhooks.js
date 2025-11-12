import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';

const router = express.Router();

router.use(authenticate);

// POST /webhooks/subscriptions
router.post('/subscriptions', async (req, res, next) => {
  try {
    const { merchant_id, url, events } = req.body;

    if (!url || !Array.isArray(events) || events.length === 0) {
      throw new AppError('url and events array required', 400, 'ERR_MISSING_WEBHOOK_FIELDS');
    }

    const webhookId = `wh_${uuidv4()}`;

    const result = await query(
      `INSERT INTO webhook_subscriptions (id, merchant_id, url, events, secret, created_at)
       VALUES ($1, $2, $3, $4::jsonb, $5, NOW())
       RETURNING id, merchant_id, url, events, created_at`,
      [webhookId, merchant_id, url, JSON.stringify(events), uuidv4()]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// GET /webhooks/:id/delivery
router.get('/:id/delivery', async (req, res, next) => {
  try {
    const { id } = req.params;

    const deliveries = await query(
      `SELECT * FROM webhook_logs 
       WHERE subscription_id = $1 
       ORDER BY created_at DESC 
       LIMIT 50`,
      [id]
    );

    res.json({
      subscription_id: id,
      deliveries: deliveries.rows
    });
  } catch (error) {
    next(error);
  }
});

export default router;


