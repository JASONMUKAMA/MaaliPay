import { v4 as uuidv4 } from 'uuid';
import { AppError } from './errorHandler.js';
import { getIdempotencyResponse, storeIdempotencyResponse } from '../db/idempotency.js';

export const checkIdempotency = async (req, res, next) => {
  // Only check idempotency for POST/PUT/PATCH money-moving operations
  const moneyMovingMethods = ['POST', 'PUT', 'PATCH'];
  const moneyMovingPaths = [
    '/collections',
    '/payouts',
    '/wallets/transfer',
    '/invoices',
    '/subscriptions'
  ];

  const isMoneyMoving = moneyMovingMethods.includes(req.method) &&
    moneyMovingPaths.some(path => req.path.includes(path));

  if (!isMoneyMoving) {
    return next();
  }

  const idempotencyKey = req.headers['idempotency-key'];

  if (!idempotencyKey) {
    // Warn but don't block - allow requests without idempotency key
    // In production, you may want to make this required
    return next();
  }

  // Validate UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(idempotencyKey)) {
    throw new AppError('Invalid idempotency key format (must be UUID)', 400, 'ERR_INVALID_IDEMPOTENCY_KEY');
  }

  // Idempotency is currently scoped to merchant operations only
  if (!req.merchant_id) {
    return next();
  }

  // Check if we've seen this key before
  const cachedResponse = await getIdempotencyResponse(idempotencyKey, req.merchant_id);

  if (cachedResponse) {
    return res.status(cachedResponse.statusCode).json(cachedResponse.body);
  }

  // Store original send function
  const originalSend = res.send.bind(res);
  const originalJson = res.json.bind(res);

  let responseBody;
  let statusCode = 200;

  // Override response methods to capture response
  res.send = function(body) {
    responseBody = body;
    statusCode = res.statusCode;
    return originalSend(body);
  };

  res.json = function(body) {
    responseBody = body;
    statusCode = res.statusCode;
    return originalJson(body);
  };

  // After response is sent, store it for idempotency
  res.on('finish', async () => {
    if (statusCode >= 200 && statusCode < 300) {
      await storeIdempotencyResponse(
        idempotencyKey,
        req.merchant_id,
        statusCode,
        typeof responseBody === 'string' ? JSON.parse(responseBody) : responseBody
      );
    }
  });

  next();
};

