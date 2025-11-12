import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { checkIdempotency } from '../middleware/idempotency.js';
import { query } from '../db/connection.js';
import { v4 as uuidv4 } from 'uuid';
import { AppError } from '../middleware/errorHandler.js';
import { createEFRISInvoice } from '../adapters/efrisAdapter.js';
import QRCode from 'qrcode';

const router = express.Router();

router.use(authenticate);
router.use(checkIdempotency);

// POST /invoices/non-efris
router.post('/non-efris', async (req, res, next) => {
  try {
    const {
      merchant_id,
      invoice_no,
      amount,
      currency,
      recipient,
      due_date,
      payment_methods = ['mobile_money', 'card', 'wallet', 'qr'],
      callback_url
    } = req.body;

    const invoiceId = `inv_${uuidv4()}`;

    // Generate unique invoice number if not provided or if there's a conflict
    let finalInvoiceNo = invoice_no;
    if (!finalInvoiceNo) {
      // Auto-generate if not provided
      finalInvoiceNo = `INV-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    }

    let result;
    try {
      result = await query(
        `INSERT INTO invoices (id, merchant_id, invoice_no, invoice_type, amount, currency, due_date, status, recipient, payment_methods, callback_url, created_at)
         VALUES ($1, $2, $3, 'NON_EFRIS', $4, $5, $6, 'pending', $7::jsonb, $8::jsonb, $9, NOW())
         RETURNING id, merchant_id, invoice_no, invoice_type, amount, currency, status, due_date, created_at`,
        [
          invoiceId,
          merchant_id,
          finalInvoiceNo,
          amount,
          currency,
          due_date ? new Date(due_date) : null,
          JSON.stringify(recipient),
          JSON.stringify(payment_methods),
          callback_url
        ]
      );
    } catch (dbError) {
      // Handle duplicate invoice number
      if (dbError.code === '23505' && dbError.constraint === 'invoices_invoice_no_key') {
        // If there's a conflict and invoice_no was provided, append timestamp
        if (invoice_no) {
          finalInvoiceNo = `${invoice_no}-${Date.now()}`;
          // Retry with modified invoice number
          result = await query(
            `INSERT INTO invoices (id, merchant_id, invoice_no, invoice_type, amount, currency, due_date, status, recipient, payment_methods, callback_url, created_at)
             VALUES ($1, $2, $3, 'NON_EFRIS', $4, $5, $6, 'pending', $7::jsonb, $8::jsonb, $9, NOW())
             RETURNING id, merchant_id, invoice_no, invoice_type, amount, currency, status, due_date, created_at`,
            [
              invoiceId,
              merchant_id,
              finalInvoiceNo,
              amount,
              currency,
              due_date ? new Date(due_date) : null,
              JSON.stringify(recipient),
              JSON.stringify(payment_methods),
              callback_url
            ]
          );
        } else {
          throw new AppError('Invoice number already exists. Please use a different invoice number.', 409, 'ERR_DUPLICATE_INVOICE_NO');
        }
      } else {
        throw dbError;
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// POST /invoices/efris
router.post('/efris', async (req, res, next) => {
  try {
    const {
      merchant_id,
      amount,
      currency,
      recipient_tax_id,
      line_items,
      due_date,
      callback_url
    } = req.body;

    if (!recipient_tax_id || !line_items) {
      throw new AppError('recipient_tax_id and line_items required for EFRIS invoices', 400, 'ERR_MISSING_EFRIS_FIELDS');
    }

    const invoiceId = `inv_${uuidv4()}`;

    // Create invoice in local DB first
    const localInvoice = await query(
      `INSERT INTO invoices (id, merchant_id, invoice_type, amount, currency, due_date, status, recipient, line_items, callback_url, created_at)
       VALUES ($1, $2, 'EFRIS', $3, $4, $5, 'pending', $6::jsonb, $7::jsonb, $8, NOW())
       RETURNING *`,
      [
        invoiceId,
        merchant_id,
        amount,
        currency,
        due_date ? new Date(due_date) : null,
        JSON.stringify({ tax_id: recipient_tax_id }),
        JSON.stringify(line_items),
        callback_url
      ]
    );

    // Submit to URA EFRIS
    try {
      const efrisResult = await createEFRISInvoice({
        invoiceId,
        merchantId: merchant_id,
        recipientTaxId: recipient_tax_id,
        lineItems: line_items,
        amount,
        currency
      });

      // Update invoice with EFRIS reference
      await query(
        'UPDATE invoices SET efris_invoice_id = $1, status = $2 WHERE id = $3',
        [efrisResult.efrisReference, 'pending', invoiceId]
      );

      const updated = await query('SELECT * FROM invoices WHERE id = $1', [invoiceId]);
      res.status(201).json(updated.rows[0]);
    } catch (efrisError) {
      // EFRIS submission failed, but invoice is saved locally
      console.error('EFRIS submission error:', efrisError);
      res.status(201).json({
        ...localInvoice.rows[0],
        efris_status: 'submission_failed',
        message: 'Invoice created locally, but EFRIS submission failed'
      });
    }
  } catch (error) {
    next(error);
  }
});

// GET /invoices/:invoice_id
router.get('/:invoice_id', async (req, res, next) => {
  try {
    const { invoice_id } = req.params;

    const result = await query(
      'SELECT * FROM invoices WHERE id = $1',
      [invoice_id]
    );

    if (result.rows.length === 0) {
      throw new AppError('Invoice not found', 404, 'ERR_INVOICE_NOT_FOUND');
    }

    const invoice = result.rows[0];
    
    // Parse JSON fields
    if (invoice.recipient) {
      invoice.recipient = typeof invoice.recipient === 'string' 
        ? JSON.parse(invoice.recipient) 
        : invoice.recipient;
    }
    if (invoice.line_items) {
      invoice.line_items = typeof invoice.line_items === 'string'
        ? JSON.parse(invoice.line_items)
        : invoice.line_items;
    }

    res.json(invoice);
  } catch (error) {
    next(error);
  }
});

// POST /invoices/:invoice_id/pay
router.post('/:invoice_id/pay', async (req, res, next) => {
  try {
    const { invoice_id } = req.params;
    const { payment_method, mobile_network, mobile_number, wallet_id } = req.body;

    const invoice = await query('SELECT * FROM invoices WHERE id = $1', [invoice_id]);
    if (invoice.rows.length === 0) {
      throw new AppError('Invoice not found', 404, 'ERR_INVOICE_NOT_FOUND');
    }

    const inv = invoice.rows[0];
    if (inv.status !== 'pending') {
      throw new AppError(`Invoice is ${inv.status}`, 400, 'ERR_INVOICE_NOT_PAYABLE');
    }

    // Route payment based on method
    let collectionId;
    if (payment_method === 'mobile_money') {
      // Initiate mobile money collection
      collectionId = `col_${uuidv4()}`;
      await query(
        `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, provider, reference, metadata, created_at)
         VALUES ($1, 'collection', $2, $3, 'PENDING', $4, $5, $6, $7::jsonb, NOW())`,
        [collectionId, inv.amount, inv.currency, inv.merchant_id, mobile_network.toLowerCase(), invoice_id, JSON.stringify({ invoice_id })]
      );
    } else if (payment_method === 'wallet' && wallet_id) {
      // Wallet payment
      const wallet = await query('SELECT balance FROM wallets WHERE id = $1', [wallet_id]);
      if (wallet.rows.length === 0 || wallet.rows[0].balance < inv.amount) {
        throw new AppError('Insufficient wallet balance', 400, 'ERR_INSUFFICIENT_BALANCE');
      }
      
      collectionId = `col_${uuidv4()}`;
      await query('UPDATE wallets SET balance = balance - $1 WHERE id = $2', [inv.amount, wallet_id]);
      await query(
        `INSERT INTO transactions (id, type, amount, currency, status, merchant_id, wallet_id, reference, created_at)
         VALUES ($1, 'collection', $2, $3, 'SUCCEEDED', $4, $5, $6, NOW())`,
        [collectionId, inv.amount, inv.currency, inv.merchant_id, wallet_id, invoice_id]
      );
      
      // Update invoice status
      await query('UPDATE invoices SET status = $1 WHERE id = $2', ['paid', invoice_id]);
    }

    res.json({
      invoice_id,
      payment_id: collectionId,
      status: 'initiated'
    });
  } catch (error) {
    next(error);
  }
});

// GET /invoices/:invoice_id/qr
router.get('/:invoice_id/qr', async (req, res, next) => {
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
    const qrUrl = `${process.env.CHECKOUT_BASE_URL || 'https://checkout.maalipay.com'}/pay?invoice=${invoice_id}`;

    res.json({
      qr_code: qrDataUrl,
      qr_url: qrUrl,
      payload: qrPayload
    });
  } catch (error) {
    next(error);
  }
});

export default router;

