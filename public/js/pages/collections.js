// Collections Page Logic
async function initiateCollection() {
    const collectionData = {
        merchant_id: window.config?.getClientId(),
        amount: parseFloat(document.getElementById('collectionAmount').value),
        currency: document.getElementById('collectionCurrency').value,
        mobile_network: document.getElementById('mobileNetwork').value,
        mobile_number: document.getElementById('mobileNumber').value,
        reference: document.getElementById('collectionReference').value
    };

    if (!collectionData.amount || !collectionData.mobile_number) {
        window.toast?.error('Please fill in all required fields');
        return;
    }

    try {
        window.toast?.info('Initiating collection...');
        const result = await window.api.initiateCollection(collectionData);
        
        window.toast?.success(`Collection initiated: ${result.data.collection_id}`);
        window.showResponse('collectionResponse', result.data, true);
    } catch (error) {
        window.toast?.error(error.data?.message || error.message || 'Failed to initiate collection');
        window.showResponse('collectionResponse', error.data || { error: error.message }, false);
    }
}

// Export functions
window.initiateCollection = initiateCollection;

