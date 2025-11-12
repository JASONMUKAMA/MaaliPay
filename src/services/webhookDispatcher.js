import axios from 'axios';
import crypto from 'crypto';
import { query } from '../db/connection.js';
import { logger } from '../utils/logger.js';

export async function dispatchWebhook(merchantId, event, payload, callbackUrl = null) {
  try {
    // Get webhook subscriptions for this merchant
    const subscriptions = await query(
      `SELECT * FROM webhook_subscriptions 
       WHERE merchant_id = $1 
       AND events @> $2::jsonb
       AND url IS NOT NULL`,
      [merchantId, JSON.stringify([event])]
    );

    if (subscriptions.rows.length === 0 && !callbackUrl) {
      logger.debug(`No webhook subscriptions found for event ${event}, merchant ${merchantId}`);
      return;
    }

    const webhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      payload
    };

    // Use callback_url from request if provided, otherwise use subscriptions
    const targets = callbackUrl 
      ? [{ url: callbackUrl, secret: 'default' }]
      : subscriptions.rows.map(sub => ({ url: sub.url, secret: sub.secret, subscription_id: sub.id }));

    for (const target of targets) {
      await deliverWebhook(target, webhookPayload, event, payload);
    }
  } catch (error) {
    logger.error('Webhook dispatch error:', error);
  }
}

async function deliverWebhook(target, webhookPayload, event, originalPayload, attempt = 1) {
  const maxAttempts = 5;
  const backoffDelays = [30000, 120000, 600000, 3600000]; // 30s, 2m, 10m, 1h

  try {
    const signature = generateWebhookSignature(JSON.stringify(webhookPayload), target.secret);

    const response = await axios.post(target.url, webhookPayload, {
      headers: {
        'Content-Type': 'application/json',
        'X-Maalipay-Signature': signature,
        'X-Maalipay-Event': event
      },
      timeout: 30000
    });

    // Log successful delivery
    if (target.subscription_id) {
      await query(
        `INSERT INTO webhook_logs (subscription_id, event, payload, response_code, delivered_at, attempts)
         VALUES ($1, $2, $3::jsonb, $4, NOW(), $5)`,
        [target.subscription_id, event, JSON.stringify(originalPayload), response.status, attempt]
      );
    }

    logger.info(`Webhook delivered successfully: ${event} to ${target.url}`);
  } catch (error) {
    logger.error(`Webhook delivery failed (attempt ${attempt}):`, error.message);

    if (attempt < maxAttempts) {
      const delay = backoffDelays[attempt - 1] || 3600000;
      
      if (target.subscription_id) {
        await query(
          `INSERT INTO webhook_logs (subscription_id, event, payload, response_code, attempts)
           VALUES ($1, $2, $3::jsonb, $4, $5)`,
          [
            target.subscription_id,
            event,
            JSON.stringify(originalPayload),
            error.response?.status || 0,
            attempt
          ]
        );
      }

      // Retry with exponential backoff
      setTimeout(() => {
        deliverWebhook(target, webhookPayload, event, originalPayload, attempt + 1);
      }, delay);
    } else {
      logger.error(`Webhook delivery failed after ${maxAttempts} attempts: ${target.url}`);
      
      if (target.subscription_id) {
        await query(
          `INSERT INTO webhook_logs (subscription_id, event, payload, response_code, attempts)
           VALUES ($1, $2, $3::jsonb, $4, $5)`,
          [
            target.subscription_id,
            event,
            JSON.stringify(originalPayload),
            error.response?.status || 0,
            maxAttempts
          ]
        );
      }
    }
  }
}

function generateWebhookSignature(payload, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
}

