import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { logger } from './utils/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { rateLimiter } from './middleware/rateLimiter.js';

// Routes
import authRoutes from './routes/auth.js';
import merchantRoutes from './routes/merchants.js';
import walletRoutes from './routes/wallets.js';
import collectionRoutes from './routes/collections.js';
import payoutRoutes from './routes/payouts.js';
import invoiceRoutes from './routes/invoices.js';
import subscriptionRoutes from './routes/subscriptions.js';
import kycRoutes from './routes/kyc.js';
import qrRoutes from './routes/qr.js';
import transactionRoutes from './routes/transactions.js';
import webhookRoutes from './routes/webhooks.js';
import reconciliationRoutes from './routes/reconciliation.js';
import adminRoutes from './routes/admin.js';
import clientRoutes from './routes/clients.js';
import { metricsMiddleware, observeResponseMetrics } from './metrics.js';
import { connectRabbitMQ } from './queue/rabbitmq.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
// Configure Helmet to allow inline scripts for web interface
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      scriptSrcAttr: ["'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
app.use(cors());

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads', 'merchants');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(rateLimiter);
app.use(observeResponseMetrics);

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// Static files for web interface (before other routes)
// Try multiple possible paths for public directory
const possiblePaths = [
  path.join(__dirname, '..', 'public'),
  path.join(process.cwd(), 'public'),
  '/app/public',
  './public'
];

let publicPath = null;
for (const p of possiblePaths) {
  try {
    const fullPath = path.resolve(p);
    if (fs.existsSync(fullPath) && fs.existsSync(path.join(fullPath, 'index.html'))) {
      publicPath = fullPath;
      logger.info(`Using public directory: ${publicPath}`);
      break;
    }
  } catch (e) {
    // Continue to next path
  }
}

if (publicPath) {
  app.use(express.static(publicPath, { index: 'index.html' }));
  
  // Serve uploaded merchant photos
  const uploadsPath = path.join(__dirname, 'uploads', 'merchants');
  if (fs.existsSync(uploadsPath)) {
    app.use('/uploads/merchants', express.static(uploadsPath));
  }
  
  // Root route - serve web interface
  app.get('/', (req, res) => {
    res.sendFile(path.join(publicPath, 'index.html'));
  });

  // Admin route - same app shell at a dedicated URL
  app.get('/admin', (req, res) => {
    res.sendFile(path.join(publicPath, 'index.html'));
  });
} else {
  logger.warn('Public directory not found, web interface will not be available');
  // Fallback: serve a simple message
  app.get('/', (req, res) => {
    res.json({
      message: 'Maalipay Payment Gateway API',
      note: 'Web interface not found. Static files should be in /app/public or ./public',
      apiInfo: '/api'
    });
  });
}

// Serve OpenAPI YAML file
app.get('/api/openapi.yaml', (req, res) => {
  const openApiPath = path.join(__dirname, '..', 'api', 'openapi.yaml');
  if (fs.existsSync(openApiPath)) {
    res.setHeader('Content-Type', 'application/yaml');
    res.sendFile(path.resolve(openApiPath));
  } else {
    res.status(404).json({ error: 'OpenAPI specification not found' });
  }
});

// API root endpoint - JSON information
app.get('/api', (req, res) => {
  res.json({
    name: 'Maalipay Payment Gateway API',
    version: '1.0.0',
    status: 'running',
    documentation: {
      interactive: '/api-docs.html',
      openapi: '/api/openapi.yaml',
      health: '/health',
      webInterface: '/'
    },
    endpoints: {
      base: '/v1',
      health: '/health',
      authentication: '/v1/oauth/token',
      collections: '/v1/collections',
      payouts: '/v1/payouts',
      invoices: '/v1/invoices',
      wallets: '/v1/wallets',
      subscriptions: '/v1/subscriptions',
      kyc: '/v1/kyc',
      transactions: '/v1/transactions',
      webhooks: '/v1/webhooks'
    },
    timestamp: new Date().toISOString()
  });
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Prometheus metrics
app.get('/metrics', metricsMiddleware());

// API Routes
app.use('/v1/oauth', authRoutes);
app.use('/v1/merchants', merchantRoutes);
app.use('/v1/wallets', walletRoutes);
app.use('/v1/collections', collectionRoutes);
app.use('/v1/payouts', payoutRoutes);
app.use('/v1/invoices', invoiceRoutes);
app.use('/v1/subscriptions', subscriptionRoutes);
app.use('/v1/kyc', kycRoutes);
app.use('/v1/payments', qrRoutes);
app.use('/v1/transactions', transactionRoutes);
app.use('/v1/webhooks', webhookRoutes);
app.use('/v1/reconciliation', reconciliationRoutes);
app.use('/v1/clients', clientRoutes);

// Admin Routes (operator control panel)
app.use('/v1/admin', adminRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'not_found',
    message: `Route ${req.method} ${req.path} not found`,
    code: 'ERR_NOT_FOUND'
  });
});

const server = createServer(app);

server.listen(PORT, () => {
  logger.info(`Maalipay Gateway API running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  // Connect to RabbitMQ if configured
  connectRabbitMQ().catch(() => {});
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

export default app;

