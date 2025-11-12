// Payouts Page Logic
function toggleDestinationFields() {
    const type = document.getElementById('destinationType').value;
    const mobileMoneyFields = document.getElementById('mobileMoneyFields');
    const mobileMoneyFields2 = document.getElementById('mobileMoneyFields2');
    const walletFields = document.getElementById('walletFields');
    
    if (mobileMoneyFields) mobileMoneyFields.style.display = type === 'mobile_money' ? 'block' : 'none';
    if (mobileMoneyFields2) mobileMoneyFields2.style.display = type === 'mobile_money' ? 'block' : 'none';
    if (walletFields) walletFields.style.display = type === 'wallet' ? 'block' : 'none';
}

async function createPayout() {
    const destinationType = document.getElementById('destinationType').value;
    const destination = { type: destinationType };

    if (destinationType === 'mobile_money') {
        destination.network = document.getElementById('payoutNetwork').value;
        destination.number = document.getElementById('payoutMobileNumber').value;
    } else if (destinationType === 'wallet') {
        destination.wallet_id = document.getElementById('payoutWalletId').value;
    }

    const payoutData = {
        merchant_id: window.config?.getClientId(),
        amount: parseFloat(document.getElementById('payoutAmount').value),
        currency: document.getElementById('payoutCurrency').value,
        destination: destination,
        reference: document.getElementById('payoutReference').value
    };

    if (!payoutData.amount || !payoutData.reference) {
        window.toast?.error('Please fill in all required fields');
        return;
    }

    try {
        window.toast?.info('Creating payout...');
        const result = await window.api.createPayout(payoutData);
        
        window.toast?.success(`Payout created: ${result.data.payout_id}`);
        window.showResponse('payoutResponse', result.data, true);
    } catch (error) {
        window.toast?.error(error.data?.message || error.message || 'Failed to create payout');
        window.showResponse('payoutResponse', error.data || { error: error.message }, false);
    }
}

// Export functions
window.toggleDestinationFields = toggleDestinationFields;
window.createPayout = createPayout;

