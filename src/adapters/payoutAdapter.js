// Payout Adapter
// Handles payouts to mobile money, banks, wallets

import { logger } from '../utils/logger.js';
import { query } from '../db/connection.js';
import { dispatchWebhook } from '../services/webhookDispatcher.js';
import { initiateMobileMoneyCollection } from './mobileMoney.js';

export async function processPayout({ payoutId, destination, amount, currency, merchant_id }) {
  try {
    logger.info('Processing payout:', { payoutId, destination, amount });

    // Update transaction status
    await query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
      ['PENDING', payoutId]
    );

    if (destination.type === 'mobile_money') {
      // Process mobile money payout
      const providerResponse = await processMobileMoneyPayout({
        network: destination.network,
        phoneNumber: destination.number,
        amount,
        currency,
        reference: payoutId
      });

      await query(
        'UPDATE transactions SET provider_reference = $1, status = $2 WHERE id = $3',
        [providerResponse.providerReference, 'SUCCEEDED', payoutId]
      );

      // Dispatch webhook
      dispatchWebhook(merchant_id, 'payout.succeeded', {
        payout_id: payoutId,
        amount,
        currency,
        provider_reference: providerResponse.providerReference
      });

      return providerResponse;
    } else if (destination.type === 'bank') {
      // Process bank payout (RTGS/ACH)
      // Implementation in bankAdapter.js
      const bankAdapter = await import('./bankAdapter.js');
      return await bankAdapter.submitRTGS({
        bankCode: destination.bank_code,
        accountNumber: destination.account_number,
        amount,
        currency,
        reference: payoutId
      });
    } else if (destination.type === 'wallet') {
      // Wallet-to-wallet transfer
      await query('BEGIN');
      try {
        // Credit destination wallet
        await query(
          'UPDATE wallets SET balance = balance + $1 WHERE id = $2',
          [amount, destination.wallet_id]
        );

        // Update transaction
        await query(
          'UPDATE transactions SET status = $1, wallet_id = $2 WHERE id = $3',
          ['SUCCEEDED', destination.wallet_id, payoutId]
        );

        await query('COMMIT');

        dispatchWebhook(merchant_id, 'payout.succeeded', {
          payout_id: payoutId,
          amount,
          currency
        });

        return { status: 'SUCCEEDED' };
      } catch (error) {
        await query('ROLLBACK');
        throw error;
      }
    } else {
      throw new Error(`Unsupported payout destination type: ${destination.type}`);
    }
  } catch (error) {
    logger.error('Payout processing error:', error);
    
    // Update transaction status to failed
    await query(
      'UPDATE transactions SET status = $1, updated_at = NOW() WHERE id = $2',
      ['FAILED', payoutId]
    );

    // Dispatch failure webhook
    dispatchWebhook(merchant_id, 'payout.failed', {
      payout_id: payoutId,
      amount,
      currency,
      error: error.message
    });

    throw error;
  }
}

async function processMobileMoneyPayout({ network, phoneNumber, amount, currency, reference }) {
  // Similar to collection, but for payout direction
  // TODO: Implement actual mobile money payout API calls
  
  logger.info('Processing mobile money payout:', { network, phoneNumber, amount });

  // Mock implementation - replace with actual API calls
  return {
    providerReference: `${network}_PAYOUT_${Date.now()}`,
    status: 'SUCCEEDED'
  };
}


