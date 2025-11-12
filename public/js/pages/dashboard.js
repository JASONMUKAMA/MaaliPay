// Dashboard Page Logic
// Update admin section visibility
function updateAdminSection() {
    const adminSection = document.getElementById('adminSection');
    const adminLoggedIn = document.getElementById('adminLoggedIn');
    const adminLoggedOut = document.getElementById('adminLoggedOut');
    const adminLoggedInUsername = document.getElementById('adminLoggedInUsername');
    const openAdminLoginBtn = document.getElementById('openAdminLogin');
    const adminLogoutFromDashboardBtn = document.getElementById('adminLogoutFromDashboard');

    if (window.adminAuth && window.adminAuth.isAuthenticated()) {
        if (adminSection) adminSection.style.display = 'block';
        if (adminLoggedIn) adminLoggedIn.style.display = 'block';
        if (adminLoggedOut) adminLoggedOut.style.display = 'none';
        if (adminLoggedInUsername) {
            adminLoggedInUsername.textContent = window.adminAuth.getAdminInfo()?.username || 'Admin';
        }
    } else {
        if (adminSection) adminSection.style.display = 'block';
        if (adminLoggedIn) adminLoggedIn.style.display = 'none';
        if (adminLoggedOut) adminLoggedOut.style.display = 'block';
    }

    // Setup button handlers
    if (openAdminLoginBtn) {
        openAdminLoginBtn.onclick = () => {
            const modal = document.getElementById('adminLoginModal');
            if (modal) modal.style.display = 'block';
        };
    }

    if (adminLogoutFromDashboardBtn) {
        adminLogoutFromDashboardBtn.onclick = async () => {
            const confirmed = await window.toast?.confirm('Are you sure you want to logout?', 'Confirm Logout');
            if (confirmed) {
                window.adminAuth?.logout();
                updateAdminSection();
            }
        };
    }
}

let dashboardRefreshInterval = null;

async function loadDashboardStats() {
    // Load admin stats if authenticated as admin
    if (window.adminAuth && window.adminAuth.isAuthenticated()) {
        await loadAdminDashboardStats();
        return; // Admin dashboard handles its own stats
    }

    // Load merchant stats if authenticated as merchant
    if (!window.auth || !window.auth.isAuthenticated()) {
        const totalWallets = document.getElementById('totalWallets');
        const totalInvoices = document.getElementById('totalInvoices');
        const collectionsToday = document.getElementById('collectionsToday');
        const payoutsToday = document.getElementById('payoutsToday');
        
        if (totalWallets) totalWallets.textContent = '-';
        if (totalInvoices) totalInvoices.textContent = '-';
        if (collectionsToday) collectionsToday.textContent = '-';
        if (payoutsToday) payoutsToday.textContent = '-';
        return;
    }

    try {
        await refreshMerchantProfile();

        // Load wallet count (merchant-specific)
        // TODO: Add endpoint for wallet count
        const totalWallets = document.getElementById('totalWallets');
        if (totalWallets) totalWallets.textContent = '-';

        // Load invoice count (merchant-specific)
        // TODO: Add endpoint for invoice count
        const totalInvoices = document.getElementById('totalInvoices');
        if (totalInvoices) totalInvoices.textContent = '-';

        // Load today's collections (merchant-specific)
        const today = new Date().toISOString().split('T')[0];
        const collections = await window.api.queryTransactions({
            from: today,
            status: 'SUCCEEDED'
        });
        const collectionCount = collections.data.transactions?.filter(
            t => t.type === 'collection'
        ).length || 0;
        const collectionsTodayEl = document.getElementById('collectionsToday');
        if (collectionsTodayEl) collectionsTodayEl.textContent = collectionCount;

        // Load today's payouts (merchant-specific)
        const payoutCount = collections.data.transactions?.filter(
            t => t.type === 'payout'
        ).length || 0;
        const payoutsTodayEl = document.getElementById('payoutsToday');
        if (payoutsTodayEl) payoutsTodayEl.textContent = payoutCount;
    } catch (error) {
        console.error('Error loading stats:', error);
        window.toast?.error('Failed to load dashboard stats');
    }
}

async function testConnection() {
    const statusBadge = document.getElementById('status');
    
    try {
        statusBadge.textContent = 'Testing...';
        statusBadge.className = 'status-badge disconnected';
        
        const result = await window.api.health();
        
        statusBadge.textContent = 'Connected';
        statusBadge.className = 'status-badge connected';
        document.getElementById('apiStatus').textContent = 'Online';
        window.toast?.success('Connection successful!');
        
        updateLastUpdate();
        
        // Show response
        const responseEl = document.getElementById('connectionResponse');
        if (responseEl) {
            responseEl.textContent = JSON.stringify(result.data, null, 2);
            responseEl.className = 'response-area success';
            responseEl.style.display = 'block';
        }
    } catch (error) {
        statusBadge.textContent = 'Disconnected';
        statusBadge.className = 'status-badge disconnected';
        document.getElementById('apiStatus').textContent = 'Offline';
        window.toast?.error(`Connection failed: ${error.message || 'Unknown error'}`);
        
        const responseEl = document.getElementById('connectionResponse');
        if (responseEl) {
            responseEl.textContent = JSON.stringify({
                error: error.message,
                suggestion: 'Make sure the API is running on ' + window.config?.getBaseUrl()
            }, null, 2);
            responseEl.className = 'response-area error';
            responseEl.style.display = 'block';
        }
    }
}

async function getToken() {
    try {
        window.toast?.info('Requesting access token...');
        const result = await window.auth.requestToken();
        
        const responseEl = document.getElementById('tokenResponse');
        if (responseEl) {
            responseEl.textContent = JSON.stringify({
                ...result,
                message: 'Token obtained successfully!'
            }, null, 2);
            responseEl.className = 'response-area success';
            responseEl.style.display = 'block';
        }
        
        updateLastUpdate();
        refreshMerchantProfile();
    } catch (error) {
        const responseEl = document.getElementById('tokenResponse');
        if (responseEl) {
            responseEl.textContent = JSON.stringify({
                error: error.message
            }, null, 2);
            responseEl.className = 'response-area error';
            responseEl.style.display = 'block';
        }

        const message = (error?.message || '').toLowerCase();
        if (message.includes('admin approval')) {
            window.toast?.warning('Token access requires admin approval. Please contact your platform administrator.');
        } else {
            window.toast?.error(error.message || 'Failed to obtain token');
        }
    }
}

function updateLastUpdate() {
    const el = document.getElementById('lastUpdate');
    if (el) {
        el.textContent = new Date().toLocaleTimeString();
    }
}

function saveSettings() {
    window.config?.updateFromUI();
    window.toast?.success('Settings saved successfully!');
}

function clearToken() {
    window.auth?.clearToken();
    window.toast?.info('Token cleared');
    
    // Force update UI to show login page
    if (window.roleManager) {
        window.roleManager.forceLogout();
        setTimeout(() => {
            window.roleManager.updateUI();
        }, 100);
    }

    updateTokenStatusUI();
}

function getStoredTokenStatus() {
    try {
        return JSON.parse(localStorage.getItem('maalipay_token_status') || 'null');
    } catch (error) {
        return null;
    }
}

function setStoredTokenStatus(merchant) {
    if (!merchant) return;
    const payload = {
        token_status: merchant.token_status || null,
        token_requested_at: merchant.token_requested_at || null,
        token_approved_at: merchant.token_approved_at || null,
        token_approved_by: merchant.token_approved_by || null
    };
    localStorage.setItem('maalipay_token_status', JSON.stringify(payload));
}

function updateTokenStatusUI(merchant) {
    const tokenStatusEl = document.getElementById('tokenStatus');
    const noticeEl = document.getElementById('tokenApprovalNotice');
    const requestBtn = document.getElementById('requestTokenApprovalBtn');

    if (merchant) {
        setStoredTokenStatus(merchant);
    }

    if (!tokenStatusEl) return;

    const stored = merchant || getStoredTokenStatus() || {};
    const hasActiveToken = window.auth && window.auth.isAuthenticated && window.auth.isAuthenticated();
    const status = (stored.token_status || 'pending').toLowerCase();
    const requestedAt = stored.token_requested_at ? new Date(stored.token_requested_at).toLocaleString() : null;
    const approvedAt = stored.token_approved_at ? new Date(stored.token_approved_at).toLocaleString() : null;

    if (hasActiveToken) {
        tokenStatusEl.textContent = 'Active Token';
        tokenStatusEl.className = 'status-badge connected';
        if (noticeEl) noticeEl.style.display = 'none';
        if (requestBtn) {
            requestBtn.style.display = 'none';
            requestBtn.disabled = false;
        }
        return;
    }

    let displayText = '';
    let badgeClass = 'status-badge ';
    let noticeText = '';
    let noticeClass = 'alert-box info';
    let showButton = false;
    let buttonDisabled = false;
    let buttonLabel = '📨 Request Token Approval';

    switch (status) {
        case 'approved':
            displayText = 'Approved';
            badgeClass += 'connected';
            noticeText = 'Token access approved. Use "Get Access Token" to retrieve credentials.';
            noticeClass = 'alert-box info';
            showButton = false;
            break;
        case 'revoked':
            displayText = 'Revoked';
            badgeClass += 'disconnected';
            noticeText = 'Token access has been revoked. Request re-approval to continue.';
            noticeClass = 'alert-box warning';
            showButton = true;
            buttonDisabled = false;
            buttonLabel = '📨 Request Re-Approval';
            break;
        case 'pending':
            displayText = 'Pending Approval';
            badgeClass += 'warning';
            noticeText = requestedAt
                ? `Approval requested on ${requestedAt}. Awaiting admin review.`
                : 'Approval request submitted. Awaiting admin review.';
            noticeClass = 'alert-box warning';
            showButton = true;
            buttonDisabled = true;
            buttonLabel = 'Awaiting Approval';
            break;
        default:
            displayText = 'Approval Required';
            badgeClass += 'warning';
            noticeText = 'Request admin approval to enable API access.';
            noticeClass = 'alert-box warning';
            showButton = true;
            buttonDisabled = false;
            buttonLabel = '📨 Request Token Approval';
            break;
    }

    tokenStatusEl.textContent = displayText;
    tokenStatusEl.className = badgeClass.trim();

    if (noticeEl) {
        if (noticeText) {
            noticeEl.textContent = noticeText;
            noticeEl.className = noticeClass;
            noticeEl.style.display = 'block';
        } else {
            noticeEl.style.display = 'none';
        }
    }

    if (requestBtn) {
        if (showButton) {
            requestBtn.style.display = 'inline-block';
            requestBtn.disabled = buttonDisabled;
            requestBtn.textContent = buttonLabel;
        } else {
            requestBtn.style.display = 'none';
            requestBtn.disabled = false;
        }
    }
}

async function refreshMerchantProfile() {
    if (!window.auth || !window.auth.isAuthenticated || !window.auth.isAuthenticated()) {
        updateTokenStatusUI();
        return;
    }

    try {
        const result = await window.api.getMyMerchant();
        if (result && result.data) {
            updateTokenStatusUI(result.data);
        }
    } catch (error) {
        console.debug('Unable to refresh merchant profile:', error.message);
        updateTokenStatusUI();
    }
}

async function requestTokenApproval() {
    const requestBtn = document.getElementById('requestTokenApprovalBtn');
    if (!requestBtn) return;

    const originalText = requestBtn.textContent;
    requestBtn.disabled = true;
    requestBtn.textContent = 'Requesting...';

    try {
        const result = await window.api.requestMerchantToken();
        if (result && result.data) {
            const merchant = result.data.merchant || result.data;
            if (merchant) {
                updateTokenStatusUI(merchant);
            }
            window.toast?.success(result.data.message || 'Token approval request submitted.');
        } else {
            updateTokenStatusUI();
            window.toast?.success('Token approval request submitted.');
        }
    } catch (error) {
        updateTokenStatusUI();
        const message = error?.data?.message || error.message || 'Failed to request token approval';
        window.toast?.error(message);
    } finally {
        const stored = getStoredTokenStatus();
        updateTokenStatusUI(stored);
    }
}

// Admin Dashboard Stats
async function loadAdminDashboardStats() {
    if (!window.adminAuth || !window.adminAuth.isAuthenticated()) {
        return;
    }

    try {
        const stats = await window.api.getAdminDashboardStats();
        
        if (stats.data) {
            // Update admin dashboard stats
            if (stats.data.merchants) {
                const m = stats.data.merchants;
                const adminTotalMerchants = document.getElementById('adminTotalMerchants');
                if (adminTotalMerchants) {
                    adminTotalMerchants.textContent = `${m.active || 0} active / ${m.total || 0} total`;
                }
            }
            
            if (stats.data.transactions) {
                const tx = stats.data.transactions;
                const adminTransactionsToday = document.getElementById('adminTransactionsToday');
                if (adminTransactionsToday) {
                    adminTransactionsToday.textContent = tx.total_today || '0';
                }
                
                // Calculate success rate
                const adminSuccessRate = document.getElementById('adminSuccessRate');
                if (adminSuccessRate && tx.total_today > 0) {
                    const rate = ((tx.succeeded_today / tx.total_today) * 100).toFixed(1);
                    adminSuccessRate.textContent = `${rate}%`;
                }
            }
            
            if (stats.data.financial) {
                const f = stats.data.financial;
                const adminRevenueToday = document.getElementById('adminRevenueToday');
                if (adminRevenueToday) {
                    adminRevenueToday.textContent = `${(f.total_volume / 1000).toFixed(0)}K UGX`;
                }
            }
            
            // Update admin username
            const adminDashboardUsername = document.getElementById('adminDashboardUsername');
            if (adminDashboardUsername && window.adminAuth) {
                adminDashboardUsername.textContent = window.adminAuth.getAdminInfo()?.username || 'Admin';
            }
        }
    } catch (error) {
        console.error('Error loading admin stats:', error);
        window.toast?.error('Failed to load admin dashboard stats');
    }
}

// Real-time updates: Auto-refresh dashboard stats
function startRealTimeUpdates() {
    // Clear any existing interval
    if (dashboardRefreshInterval) {
        clearInterval(dashboardRefreshInterval);
    }
    
    // Refresh dashboard stats every 30 seconds
    dashboardRefreshInterval = setInterval(() => {
        // Only refresh if user is authenticated and on dashboard page
        const currentPage = window.navigation?.getCurrentPage();
        const isAuthenticated = (window.adminAuth && window.adminAuth.isAuthenticated()) || 
                               (window.auth && window.auth.isAuthenticated()) ||
                               (window.clientAuth && window.clientAuth.isAuthenticated());
        
        if (currentPage === 'dashboard' && isAuthenticated) {
            if (window.adminAuth && window.adminAuth.isAuthenticated()) {
                loadAdminDashboardStats();
            } else if (window.auth && window.auth.isAuthenticated()) {
                loadDashboardStats();
            } else if (window.clientAuth && window.clientAuth.isAuthenticated()) {
                window.loadClientDashboard?.();
            }
        } else if (!isAuthenticated) {
            // Stop if user logged out
            stopRealTimeUpdates();
        }
    }, 30000); // 30 seconds
    
    // Only show toast on first start, not on every page change
    if (!window._realTimeUpdatesStarted) {
        window.toast?.info('Real-time updates enabled - dashboard refreshes every 30 seconds');
        window._realTimeUpdatesStarted = true;
    }
}

function stopRealTimeUpdates() {
    if (dashboardRefreshInterval) {
        clearInterval(dashboardRefreshInterval);
        dashboardRefreshInterval = null;
    }
}

// Start real-time updates when authenticated and on dashboard
// This will be called by navigation.js when showing dashboard page

// Clean up on page unload
window.addEventListener('beforeunload', () => {
    stopRealTimeUpdates();
});

const requestTokenBtn = document.getElementById('requestTokenApprovalBtn');
if (requestTokenBtn) {
    requestTokenBtn.addEventListener('click', requestTokenApproval);
}

updateTokenStatusUI();

// Export functions to window for use in initialization
window.testConnection = testConnection;
window.getToken = getToken;
window.saveSettings = saveSettings;
window.clearToken = clearToken;
window.loadDashboardStats = loadDashboardStats;
window.loadAdminDashboardStats = loadAdminDashboardStats;
window.updateAdminSection = updateAdminSection;
window.updateLastUpdate = updateLastUpdate;
window.startRealTimeUpdates = startRealTimeUpdates;
window.stopRealTimeUpdates = stopRealTimeUpdates;
window.refreshMerchantProfile = refreshMerchantProfile;
window.requestTokenApproval = requestTokenApproval;
window.updateTokenStatusUI = updateTokenStatusUI;

