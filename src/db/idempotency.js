import { query } from './connection.js';
import { v4 as uuidv4 } from 'uuid';
import Redis from 'redis';

// Try Redis first, fallback to DB
let redisClient;
const useRedis = process.env.REDIS_URL;

if (useRedis) {
  redisClient = Redis.createClient({ url: useRedis });
  redisClient.on('error', (err) => console.error('Redis error:', err));
  redisClient.connect();
}

export const getIdempotencyResponse = async (idempotencyKey, merchantId) => {
  // Try Redis first
  if (redisClient) {
    try {
      const cached = await redisClient.get(`idempotency:${merchantId}:${idempotencyKey}`);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (error) {
      console.error('Redis get error:', error);
    }
  }

  // Fallback to DB
  const result = await query(
    'SELECT response_status, response_body FROM idempotency_keys WHERE key = $1 AND merchant_id = $2',
    [idempotencyKey, merchantId]
  );

  if (result.rows.length > 0) {
    const row = result.rows[0];
    return {
      statusCode: row.response_status,
      body: row.response_body
    };
  }

  return null;
};

export const storeIdempotencyResponse = async (idempotencyKey, merchantId, statusCode, body) => {
  const ttl = 24 * 60 * 60; // 24 hours

  // Store in Redis
  if (redisClient) {
    try {
      await redisClient.setEx(
        `idempotency:${merchantId}:${idempotencyKey}`,
        ttl,
        JSON.stringify({ statusCode, body })
      );
    } catch (error) {
      console.error('Redis set error:', error);
    }
  }

  // Also store in DB for persistence
  await query(
    `INSERT INTO idempotency_keys (key, merchant_id, response_status, response_body, created_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (key, merchant_id) DO NOTHING`,
    [idempotencyKey, merchantId, statusCode, JSON.stringify(body)]
  );
};


