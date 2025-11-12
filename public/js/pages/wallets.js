// Wallets Page Logic
async function createWallet() {
    const walletData = {
        owner_id: document.getElementById('walletOwnerId').value,
        currency: document.getElementById('walletCurrency').value,
        type: document.getElementById('walletType').value
    };

    if (!walletData.owner_id) {
        window.toast?.error('Please enter an Owner ID');
        return;
    }

    // Check if authenticated first
    if (!window.auth || !window.auth.isAuthenticated()) {
        window.toast?.warning('Please authenticate first. Go to Settings to configure your merchant credentials and get a token.', 8000);
        window.showResponse('walletResponse', { 
            error: 'Not Authenticated',
            message: 'Please go to Settings, configure your merchant credentials, and click "Get Token" to authenticate.' 
        }, false);
        return;
    }

    try {
        window.toast?.info('Creating wallet...');
        const result = await window.api.createWallet(walletData);
        
        window.toast?.success(`Wallet created: ${result.data.id}`);
        window.showResponse('walletResponse', result.data, true);
        
        // Auto-fill wallet ID for balance check
        document.getElementById('walletId').value = result.data.id;
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to create wallet';
        window.toast?.error(errorMessage);
        window.showResponse('walletResponse', error.data || { error: errorMessage }, false);
        
        // If it's an auth error, suggest going to settings
        if (error.status === 401 || errorMessage.includes('authorization') || errorMessage.includes('Unauthorized')) {
            window.toast?.info('Please authenticate in Settings first', 5000);
        }
    }
}

async function getWalletBalance() {
    const walletId = document.getElementById('walletId').value;
    if (!walletId) {
        window.toast?.error('Please enter a Wallet ID');
        return;
    }

    // Check if authenticated first
    if (!window.auth || !window.auth.isAuthenticated()) {
        window.toast?.warning('Please authenticate first. Go to Settings to configure your merchant credentials and get a token.', 8000);
        window.showResponse('balanceResponse', { 
            error: 'Not Authenticated',
            message: 'Please go to Settings, configure your merchant credentials, and click "Get Token" to authenticate.' 
        }, false);
        return;
    }

    try {
        window.toast?.info('Fetching wallet balance...');
        const result = await window.api.getWalletBalance(walletId);
        
        const balance = result.data.balance;
        const currency = result.data.currency;
        window.toast?.success(`Balance: ${balance} ${currency}`);
        window.showResponse('balanceResponse', result.data, true);
    } catch (error) {
        const errorMessage = error.data?.message || error.message || 'Failed to get balance';
        window.toast?.error(errorMessage);
        window.showResponse('balanceResponse', error.data || { error: errorMessage }, false);
        
        // If it's an auth error, suggest going to settings
        if (error.status === 401 || errorMessage.includes('authorization') || errorMessage.includes('Unauthorized')) {
            window.toast?.info('Please authenticate in Settings first', 5000);
        }
    }
}

// Export functions
window.createWallet = createWallet;
window.getWalletBalance = getWalletBalance;

