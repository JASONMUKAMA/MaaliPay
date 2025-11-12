import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { checkIdempotency } from '../middleware/idempotency.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';
import { processPayout } from '../adapters/payoutAdapter.js';
import { dispatchWebhook } from '../services/webhookDispatcher.js';

const router = express.Router();

router.use(authenticate);
router.use(checkIdempotency);

// POST /payouts
router.post('/', async (req, res, next) => {
  try {
    const {
      merchant_id,
      amount,
      currency,
      destination,
      reference,
      metadata
    } = req.body;

    if (amount <= 0) {
      throw new AppError('Amount must be greater than 0', 400, 'ERR_INVALID_AMOUNT');
    }

    const payoutId = `po_${uuidv4()}`;

    // Store payout request
    await query(
      `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, provider, reference, metadata, created_at)
       VALUES ($1, 'payout', $2, $3, 'QUEUED', $4, $5, $6, $7::jsonb, NOW())`,
      [
        payoutId,
        amount,
        currency,
        merchant_id,
        destination.type === 'mobile_money' ? destination.network.toLowerCase() : destination.type,
        reference,
        JSON.stringify({ ...metadata, destination })
      ]
    );

    // Process payout asynchronously
    processPayout({
      payoutId,
      destination,
      amount,
      currency,
      merchant_id
    }).catch(err => {
      console.error('Payout processing error:', err);
    });

    res.status(202).json({
      payout_id: payoutId,
      status: 'QUEUED'
    });
  } catch (error) {
    next(error);
  }
});

// POST /payouts/bulk
router.post('/bulk', async (req, res, next) => {
  try {
    const {
      merchant_id,
      currency,
      batch_reference,
      payouts,
      callback_url
    } = req.body;

    if (!payouts || !Array.isArray(payouts) || payouts.length === 0) {
      throw new AppError('Payouts array required', 400, 'ERR_INVALID_PAYOUTS');
    }

    const bulkId = `bulk_${uuidv4()}`;
    const batchReference = batch_reference || `bulk_${Date.now()}`;

    // Create batch record
    let totalAmount = 0;
    payouts.forEach(p => totalAmount += p.amount);

    await query(
      `INSERT INTO payout_batches (id, merchant_id, batch_reference, total_amount, currency, status, created_at)
       VALUES ($1, $2, $3, $4, $5, 'PROCESSING', NOW())`,
      [bulkId, merchant_id, batchReference, totalAmount, currency]
    );

    // Create payout lines
    const payoutLines = [];
    for (const payout of payouts) {
      const lineId = `line_${uuidv4()}`;
      await query(
        `INSERT INTO payout_lines (id, batch_id, destination_type, destination_data, amount, status, created_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, 'PENDING', NOW())`,
        [
          lineId,
          bulkId,
          payout.destination.type,
          JSON.stringify(payout.destination),
          payout.amount
        ]
      );
      payoutLines.push({ id: lineId, status: 'PENDING' });
    }

    // Process bulk payout asynchronously
    processBulkPayout(bulkId, merchant_id, callback_url).catch(err => {
      console.error('Bulk payout processing error:', err);
    });

    res.status(202).json({
      bulk_id: bulkId,
      accepted_count: payouts.length,
      status: 'PROCESSING'
    });
  } catch (error) {
    next(error);
  }
});

// GET /payouts/bulk/:bulk_id
router.get('/bulk/:bulk_id', async (req, res, next) => {
  try {
    const { bulk_id } = req.params;

    const batch = await query(
      'SELECT * FROM payout_batches WHERE id = $1',
      [bulk_id]
    );

    if (batch.rows.length === 0) {
      throw new AppError('Bulk payout not found', 404, 'ERR_BULK_NOT_FOUND');
    }

    const lines = await query(
      'SELECT id, destination_type, amount, status, provider_reference, attempts FROM payout_lines WHERE batch_id = $1',
      [bulk_id]
    );

    res.json({
      ...batch.rows[0],
      lines: lines.rows
    });
  } catch (error) {
    next(error);
  }
});

// POST /payouts/bank/rtgs
router.post('/bank/rtgs', async (req, res, next) => {
  try {
    const {
      merchant_id,
      amount,
      currency,
      bank_code,
      account_number,
      reference
    } = req.body;

    const payoutId = `rtgs_${uuidv4()}`;

    // Store RTGS transaction
    await query(
      `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, provider, reference, metadata, created_at)
       VALUES ($1, 'payout', $2, $3, 'PENDING', $4, 'rtgs', $6, $7::jsonb, NOW())`,
      [
        payoutId,
        amount,
        currency,
        merchant_id,
        reference,
        JSON.stringify({ bank_code, account_number })
      ]
    );

    // Initiate RTGS via bank adapter
    const rtgsAdapter = await import('../adapters/bankAdapter.js');
    const rtgsResult = await rtgsAdapter.submitRTGS({
      bankCode: bank_code,
      accountNumber: account_number,
      amount,
      currency,
      reference
    });

    await query(
      'UPDATE transactions SET provider_reference = $1, status = $2 WHERE id = $3',
      [rtgsResult.providerReference, 'PENDING', payoutId]
    );

    res.status(202).json({
      payout_id: payoutId,
      status: 'PENDING',
      provider_reference: rtgsResult.providerReference
    });
  } catch (error) {
    next(error);
  }
});

// Async functions
async function processBulkPayout(bulkId, merchantId, callbackUrl) {
  const lines = await query(
    'SELECT * FROM payout_lines WHERE batch_id = $1 ORDER BY created_at',
    [bulkId]
  );

  for (const line of lines.rows) {
    try {
      const destination = line.destination_data;
      await processPayout({
        payoutId: line.id,
        destination,
        amount: line.amount,
        merchant_id: merchantId
      });

      await query(
        'UPDATE payout_lines SET status = $1, updated_at = NOW() WHERE id = $2',
        ['SUCCEEDED', line.id]
      );
    } catch (error) {
      await query(
        'UPDATE payout_lines SET status = $1, attempts = attempts + 1, updated_at = NOW() WHERE id = $2',
        ['FAILED', line.id]
      );
    }
  }

  // Update batch status
  const succeeded = await query(
    'SELECT COUNT(*) FROM payout_lines WHERE batch_id = $1 AND status = $2',
    [bulkId, 'SUCCEEDED']
  );
  const failed = await query(
    'SELECT COUNT(*) FROM payout_lines WHERE batch_id = $1 AND status = $2',
    [bulkId, 'FAILED']
  );

  const finalStatus = failed.rows[0].count > 0 ? 'PARTIAL' : 'COMPLETED';
  await query(
    'UPDATE payout_batches SET status = $1 WHERE id = $2',
    [finalStatus, bulkId]
  );

  if (callbackUrl) {
    dispatchWebhook(merchantId, 'payout.bulk_completed', {
      bulk_id: bulkId,
      status: finalStatus
    }, callbackUrl);
  }
}

export default router;

