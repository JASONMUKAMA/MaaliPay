// Client Dashboard and Profile Logic

function ensureClientAccess() {
    if (!window.clientAuth || !window.clientAuth.isAuthenticated()) {
        window.toast?.warning('Client session required. Please login as a client.');
        return false;
    }
    return true;
}

function formatCurrency(amount = 0, currency = 'UGX') {
    const value = Number(amount || 0);
    return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(value);
}

export async function loadClientDashboard() {
    if (!ensureClientAccess()) {
        const section = document.getElementById('clientDashboard');
        if (section) section.style.display = 'none';
        return;
    }

    const section = document.getElementById('clientDashboard');
    if (section) section.style.display = 'block';

    try {
        const [walletsResult, profileResult] = await Promise.all([
            window.api.getClientWallets(),
            window.api.getClientProfile()
        ]);

        const wallets = walletsResult.data || [];
        const profile = profileResult.data || {};

        const totalWalletsEl = document.getElementById('clientTotalWallets');
        const totalBalanceEl = document.getElementById('clientTotalBalance');
        const activeSubscriptionsEl = document.getElementById('clientActiveSubscriptions');
        const recentInvoicesEl = document.getElementById('clientRecentInvoices');

        if (totalWalletsEl) {
            totalWalletsEl.textContent = wallets.length.toString();
        }

        const totalBalance = wallets.reduce((sum, wallet) => {
            const balance = Number(wallet.balance || 0);
            return sum + balance;
        }, 0);
        if (totalBalanceEl) {
            const currency = wallets[0]?.currency || 'UGX';
            totalBalanceEl.textContent = formatCurrency(totalBalance, currency);
        }

        // Placeholder values for subscriptions/invoices until endpoints exist
        if (activeSubscriptionsEl) {
            activeSubscriptionsEl.textContent = profile.active_subscriptions || '0';
        }
        if (recentInvoicesEl) {
            recentInvoicesEl.textContent = profile.recent_invoices || '0';
        }
    } catch (error) {
        console.error('Failed to load client dashboard:', error);
        window.toast?.error(error?.data?.message || error.message || 'Failed to load client dashboard');
    }
}

export async function loadClientWallets() {
    if (!ensureClientAccess()) return;

    try {
        const { data: wallets = [] } = await window.api.getClientWallets();
        const tableBody = document.getElementById('clientWalletsTable');

        if (!tableBody) return;
        tableBody.innerHTML = '';

        if (!wallets.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty">No wallets found.</td>
                </tr>
            `;
            return;
        }

        wallets.forEach((wallet) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${wallet.id}</td>
                <td>${wallet.currency}</td>
                <td>${formatCurrency(wallet.balance, wallet.currency)}</td>
                <td>${wallet.status || (wallet.verified ? 'Verified' : 'Pending')}</td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error('Failed to load client wallets:', error);
        window.toast?.error(error?.data?.message || error.message || 'Failed to load client wallets');
    }
}

export async function loadClientProfile() {
    if (!ensureClientAccess()) return;

    try {
        const { data: profile } = await window.api.getClientProfile();

        const fieldMap = {
            clientProfileId: profile.id,
            clientProfileEmail: profile.email,
            clientProfileName: profile.full_name || '—',
            clientProfilePhone: profile.phone_number || '—',
            clientProfileStatus: profile.status || 'active',
            clientProfileMerchant: profile.merchant_id || '—'
        };

        Object.entries(fieldMap).forEach(([id, value]) => {
            const input = document.getElementById(id);
            if (input) {
                input.value = value ?? '—';
            }
        });
    } catch (error) {
        console.error('Failed to load client profile:', error);
        window.toast?.error(error?.data?.message || error.message || 'Failed to load client profile');
    }
}

// Bind exports to window for compatibility with inline scripts
window.loadClientDashboard = loadClientDashboard;
window.loadClientWallets = loadClientWallets;
window.loadClientProfile = loadClientProfile;

