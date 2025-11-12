import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { query } from '../db/connection.js';
import { AppError } from '../middleware/errorHandler.js';
import QRCode from 'qrcode';

const router = express.Router();

router.use(authenticate);

// GET /payments/qr/:invoice_id
router.get('/qr/:invoice_id', async (req, res, next) => {
  try {
    const { invoice_id } = req.params;

    const invoice = await query('SELECT * FROM invoices WHERE id = $1', [invoice_id]);
    if (invoice.rows.length === 0) {
      throw new AppError('Invoice not found', 404, 'ERR_INVOICE_NOT_FOUND');
    }

    const qrPayload = {
      type: 'maalipay_invoice',
      invoice_id,
      amount: invoice.rows[0].amount,
      currency: invoice.rows[0].currency
    };

    const qrDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload));

    res.json({
      qr_code: qrDataUrl,
      payload: qrPayload
    });
  } catch (error) {
    next(error);
  }
});

// POST /payments/qr/scan
router.post('/qr/scan', async (req, res, next) => {
  try {
    const { invoice_id, device_id, scanner_id, timestamp } = req.body;

    if (!invoice_id) {
      throw new AppError('invoice_id required', 400, 'ERR_MISSING_INVOICE_ID');
    }

    // Verify invoice exists
    const invoice = await query('SELECT * FROM invoices WHERE id = $1', [invoice_id]);
    if (invoice.rows.length === 0) {
      throw new AppError('Invoice not found', 404, 'ERR_INVOICE_NOT_FOUND');
    }

    // Log scan event
    await query(
      `INSERT INTO qr_scans (invoice_id, device_id, scanner_id, scanned_at, created_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [invoice_id, device_id, scanner_id, timestamp ? new Date(timestamp) : new Date()]
    );

    // Return payment instructions
    res.status(202).json({
      invoice_id,
      amount: invoice.rows[0].amount,
      currency: invoice.rows[0].currency,
      status: 'scan_registered',
      payment_url: `${process.env.CHECKOUT_BASE_URL || 'https://checkout.maalipay.com'}/pay?invoice=${invoice_id}`
    });
  } catch (error) {
    next(error);
  }
});

export default router;

