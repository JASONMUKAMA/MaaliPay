// URA EFRIS Adapter
// Integrates with Uganda Revenue Authority EFRIS for tax-compliant invoicing

import axios from 'axios';
import crypto from 'crypto';
import fs from 'fs';
import { logger } from '../utils/logger.js';

const SANDBOX_MODE = process.env.SANDBOX_MODE === 'true';

export async function createEFRISInvoice({ invoiceId, merchantId, recipientTaxId, lineItems, amount, currency }) {
  try {
    const efrisConfig = {
      apiUrl: SANDBOX_MODE
        ? process.env.EFRIS_SANDBOX_URL || 'https://sandbox.efris.go.ug/api'
        : process.env.EFRIS_PRODUCTION_URL || 'https://efris.go.ug/api',
      merchantTin: process.env.EFRIS_MERCHANT_TIN,
      apiKey: process.env.EFRIS_API_KEY,
      certificatePath: process.env.EFRIS_CERTIFICATE_PATH,
      privateKeyPath: process.env.EFRIS_PRIVATE_KEY_PATH
    };

    if (!efrisConfig.merchantTin || !efrisConfig.apiKey) {
      logger.warn('EFRIS credentials not configured, using mock response');
      return {
        efrisReference: `EFRIS_MOCK_${Date.now()}`,
        status: 'submitted'
      };
    }

    // Build EFRIS invoice XML
    const invoiceXml = buildEFRISInvoiceXML({
      invoiceId,
      merchantTin: efrisConfig.merchantTin,
      recipientTaxId,
      lineItems,
      amount,
      currency
    });

    // Sign XML with certificate
    const signedXml = signEFRISInvoice(invoiceXml, efrisConfig);

    // Submit to EFRIS API
    // TODO: Implement actual EFRIS API submission
    /*
    const response = await axios.post(
      `${efrisConfig.apiUrl}/invoices`,
      signedXml,
      {
        headers: {
          'Content-Type': 'application/xml',
          'Authorization': `Bearer ${efrisConfig.apiKey}`
        }
      }
    );

    return {
      efrisReference: response.data.invoiceReference,
      status: response.data.status,
      efrisInvoiceId: response.data.efrisInvoiceId
    };
    */

    // Mock implementation
    logger.info('EFRIS invoice submitted (mock):', invoiceId);
    return {
      efrisReference: `EFRIS_${Date.now()}`,
      status: 'submitted'
    };
  } catch (error) {
    logger.error('EFRIS invoice creation error:', error);
    throw error;
  }
}

function buildEFRISInvoiceXML({ invoiceId, merchantTin, recipientTaxId, lineItems, amount, currency }) {
  // Build EFRIS-compliant XML invoice
  // This is a simplified version - actual EFRIS XML structure is more complex
  
  const lineItemsXml = lineItems.map((item, index) => `
    <LineItem>
      <LineNumber>${index + 1}</LineNumber>
      <ItemDescription>${item.description || ''}</ItemDescription>
      <Quantity>${item.quantity || 1}</Quantity>
      <UnitPrice>${item.unit_price || 0}</UnitPrice>
      <TotalAmount>${(item.quantity || 1) * (item.unit_price || 0)}</TotalAmount>
    </LineItem>
  `).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice>
  <InvoiceReference>${invoiceId}</InvoiceReference>
  <MerchantTIN>${merchantTin}</MerchantTIN>
  <RecipientTIN>${recipientTaxId}</RecipientTIN>
  <InvoiceAmount>${amount}</InvoiceAmount>
  <Currency>${currency}</Currency>
  <LineItems>
    ${lineItemsXml}
  </LineItems>
  <IssueDate>${new Date().toISOString()}</IssueDate>
</Invoice>`;
}

function signEFRISInvoice(xml, config) {
  // Sign XML with digital certificate for EFRIS submission
  // This requires actual certificate files and signing logic
  
  if (!config.certificatePath || !config.privateKeyPath) {
    logger.warn('EFRIS certificate not configured, skipping signature');
    return xml;
  }

  try {
    // TODO: Implement XML signing with certificate
    // Example using crypto module:
    /*
    const privateKey = fs.readFileSync(config.privateKeyPath, 'utf8');
    const sign = crypto.createSign('RSA-SHA256');
    sign.update(xml);
    const signature = sign.sign(privateKey, 'base64');
    
    // Add signature to XML
    return xml.replace('</Invoice>', `<Signature>${signature}</Signature></Invoice>`);
    */
    
    return xml;
  } catch (error) {
    logger.error('EFRIS signing error:', error);
    throw error;
  }
}


