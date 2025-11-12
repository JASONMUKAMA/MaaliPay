import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { checkIdempotency } from '../middleware/idempotency.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';
import { initiateMobileMoneyCollection } from '../adapters/mobileMoney.js';
import { createCardPaymentIntent } from '../adapters/cardProcessor.js';
import { dispatchWebhook } from '../services/webhookDispatcher.js';

const router = express.Router();

router.use(authenticate);
router.use(checkIdempotency);

// POST /collections/mobile-money/initiate
router.post('/mobile-money/initiate', async (req, res, next) => {
  try {
    const {
      merchant_id,
      amount,
      currency,
      mobile_network,
      mobile_number,
      reference,
      callback_url,
      metadata
    } = req.body;

    if (!mobile_network || !['MTN', 'AIRTEL'].includes(mobile_network)) {
      throw new AppError('Invalid mobile network', 400, 'ERR_INVALID_NETWORK');
    }

    const collectionId = `col_${uuidv4()}`;

    // Store collection request
    await query(
      `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, provider, reference, metadata, created_at)
       VALUES ($1, 'collection', $2, $3, 'PENDING', $4, $5, $6, $7::jsonb, NOW())`,
      [collectionId, amount, currency, merchant_id, mobile_network.toLowerCase(), reference, JSON.stringify(metadata || {})]
    );

    // Initiate with provider adapter
    const providerResponse = await initiateMobileMoneyCollection({
      network: mobile_network,
      phoneNumber: mobile_number,
      amount,
      currency,
      reference: collectionId
    });

    // Update transaction with provider reference
    await query(
      'UPDATE transactions SET provider_reference = $1 WHERE id = $2',
      [providerResponse.providerReference, collectionId]
    );

    // Dispatch webhook asynchronously (don't wait)
    dispatchWebhook(merchant_id, 'collection.initiated', {
      collection_id: collectionId,
      amount,
      currency,
      provider_reference: providerResponse.providerReference
    }, callback_url).catch(err => console.error('Webhook dispatch error:', err));

    res.status(202).json({
      collection_id: collectionId,
      status: 'PENDING',
      expires_at: new Date(Date.now() + 300000).toISOString(), // 5 minutes
      provider_reference: providerResponse.providerReference
    });
  } catch (error) {
    next(error);
  }
});

// POST /collections/card/create-intent
router.post('/card/create-intent', async (req, res, next) => {
  try {
    const {
      merchant_id,
      amount,
      currency,
      card_holder,
      capture = true,
      return_url,
      metadata
    } = req.body;

    const paymentIntentId = `pi_${uuidv4()}`;

    // Store payment intent
    await query(
      `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, provider, metadata, created_at)
       VALUES ($1, 'collection', $2, $3, 'PENDING', $4, 'card', $5::jsonb, NOW())`,
      [paymentIntentId, amount, currency, merchant_id, JSON.stringify(metadata || {})]
    );

    // Create intent with card processor adapter
    const intent = await createCardPaymentIntent({
      amount,
      currency,
      metadata: { payment_intent_id: paymentIntentId }
    });

    res.status(201).json({
      payment_intent: paymentIntentId,
      client_secret: intent.clientSecret,
      status: intent.status || 'requires_action'
    });
  } catch (error) {
    next(error);
  }
});

// POST /collections/card/confirm
router.post('/card/confirm', async (req, res, next) => {
  try {
    const { payment_intent, confirmation_data } = req.body;

    // Confirm with card processor
    // This is a stub - implement based on your PSP's 3DS flow
    const result = await query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      ['SUCCEEDED', payment_intent]
    );

    if (result.rows.length === 0) {
      throw new AppError('Payment intent not found', 404, 'ERR_PAYMENT_INTENT_NOT_FOUND');
    }

    res.json({
      payment_intent,
      status: 'succeeded'
    });
  } catch (error) {
    next(error);
  }
});

// POST /collections/identified
router.post('/identified', async (req, res, next) => {
  try {
    const { target, amount, currency, merchant_id, reference } = req.body;

    const collectionId = `col_${uuidv4()}`;

    // Determine if target is wallet_id or MSISDN
    let walletId = null;
    if (target.startsWith('w_')) {
      walletId = target;
    } else {
      // Look up wallet by MSISDN
      const wallet = await query(
        'SELECT id FROM wallets WHERE metadata->>\'mobile_number\' = $1',
        [target]
      );
      if (wallet.rows.length > 0) {
        walletId = wallet.rows[0].id;
      }
    }

    if (!walletId) {
      throw new AppError('Target wallet or MSISDN not found', 404, 'ERR_TARGET_NOT_FOUND');
    }

    // Create collection transaction
    await query(
      `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, wallet_id, reference, created_at)
       VALUES ($1, 'collection', $2, $3, 'PENDING', $4, $5, $6, NOW())`,
      [collectionId, amount, currency, merchant_id, walletId, reference]
    );

    res.status(202).json({
      collection_id: collectionId,
      status: 'PENDING',
      wallet_id: walletId
    });
  } catch (error) {
    next(error);
  }
});

export default router;


