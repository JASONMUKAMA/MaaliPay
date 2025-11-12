// Transactions Page Logic
async function queryTransactions() {
    const params = {
        merchant_id: document.getElementById('txnMerchantId').value || undefined,
        from: document.getElementById('txnFromDate').value || undefined,
        to: document.getElementById('txnToDate').value || undefined,
        status: document.getElementById('txnStatus').value || undefined
    };

    // Remove undefined values
    Object.keys(params).forEach(key => {
        if (params[key] === undefined || params[key] === '') {
            delete params[key];
        }
    });

    try {
        window.toast?.info('Querying transactions...');
        const result = await window.api.queryTransactions(params);
        
        const count = result.data.transactions?.length || 0;
        window.toast?.success(`Found ${count} transaction(s)`);
        window.showResponse('txnResponse', result.data, true);
    } catch (error) {
        window.toast?.error(error.data?.message || error.message || 'Failed to query transactions');
        window.showResponse('txnResponse', error.data || { error: error.message }, false);
    }
}

// Export functions
window.queryTransactions = queryTransactions;

