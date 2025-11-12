// Navigation Management
class NavigationManager {
    constructor() {
        this.currentPage = 'dashboard';
        this.pages = {
            dashboard: 'Dashboard',
            wallets: 'Wallets',
            invoices: 'Invoices',
            collections: 'Collections',
            payouts: 'Payouts',
            transactions: 'Transactions',
            settings: 'Settings'
        };
        this.init();
    }

    init() {
        // Navigation handled by main app initialization
    }

    showPage(pageName) {
        // Check if user has access to this page
        if (!window.roleManager) {
            console.warn('RoleManager not initialized');
            return;
        }

        window.roleManager.checkRoles();

        // If not authenticated, don't allow navigation - should show login page
        if (!window.roleManager.isAdmin && !window.roleManager.isMerchant && !window.roleManager.isClient) {
            // Just update UI visibility, don't call showPage again to avoid recursion
            const loginPage = document.getElementById('loginPage');
            const mainApp = document.getElementById('mainApp');
            if (loginPage) loginPage.style.display = 'flex';
            if (mainApp) mainApp.style.display = 'none';
            return;
        }
        
        // Start real-time updates when showing dashboard
        if (pageName === 'dashboard') {
            if (window.startRealTimeUpdates) {
                window.startRealTimeUpdates();
            }
        } else {
            // Stop real-time updates when leaving dashboard
            if (window.stopRealTimeUpdates) {
                window.stopRealTimeUpdates();
            }
        }

        // Admin-only pages
        const adminOnlyPages = ['merchants', 'system', 'providers'];
        if (adminOnlyPages.includes(pageName) && !window.roleManager.isAdmin) {
            window.toast?.warning('Admin access required for this page');
            return;
        }

        // Merchant pages require merchant or admin auth
        const merchantPages = ['wallets', 'invoices', 'collections', 'payouts', 'transactions'];
        if (merchantPages.includes(pageName) && !window.roleManager.isMerchant && !window.roleManager.isAdmin) {
            window.toast?.warning('Please authenticate to access this page');
            return;
        }

        // Client-only pages
        const clientPages = ['clientWallets', 'clientProfile'];
        if (clientPages.includes(pageName) && !window.roleManager.isClient) {
            window.toast?.warning('Client access required for this page');
            return;
        }

        // Hide all pages
        document.querySelectorAll('.page-view').forEach(page => {
            page.classList.remove('active');
            page.style.display = 'none';
        });
        
        // Remove active from all nav links
        document.querySelectorAll('.nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        // Show selected page
        const page = document.getElementById(pageName);
        if (page) {
            page.classList.add('active');
            page.style.display = 'block';
        } else {
            console.warn(`Page "${pageName}" not found`);
            return;
        }
        
        // Update active nav link
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            const dataPage = link.getAttribute('data-page');
            if (dataPage === pageName) {
                link.classList.add('active');
            }
        });
        
        // Update page title
        const titles = {
            dashboard: 'Dashboard',
            wallets: 'Wallets',
            invoices: 'Invoices',
            collections: 'Collections',
            payouts: 'Payouts',
            transactions: 'Transactions',
            merchants: 'Merchants',
            system: 'System Health',
            providers: 'Providers',
            settings: 'Settings',
            clientWallets: 'My Wallets',
            clientProfile: 'My Profile'
        };
        const titleEl = document.getElementById('pageTitle');
        if (titleEl) {
            titleEl.textContent = titles[pageName] || pageName.charAt(0).toUpperCase() + pageName.slice(1);
        }
        
        this.currentPage = pageName;

        // Load page-specific data
        if (pageName === 'dashboard') {
            window.loadDashboardStats?.();
            window.loadAdminDashboardStats?.();
            if (window.roleManager.isClient) {
                window.loadClientDashboard?.();
            }
        } else if (pageName === 'merchants' && typeof window.loadMerchants === 'function') {
            window.loadMerchants();
        } else if (pageName === 'system' && typeof window.loadSystemHealth === 'function') {
            window.loadSystemHealth();
        } else if (pageName === 'clientWallets' && typeof window.loadClientWallets === 'function') {
            window.loadClientWallets();
        } else if (pageName === 'clientProfile' && typeof window.loadClientProfile === 'function') {
            window.loadClientProfile();
        }
    }

    getCurrentPage() {
        return this.currentPage;
    }
}

const navigation = new NavigationManager();

// Export for use in other modules
window.navigation = navigation;

// If user visited /admin, prompt admin login and hide merchant hints
document.addEventListener('DOMContentLoaded', () => {
    const adminMode = location.pathname === '/admin';
    const clientMode = location.pathname === '/client';
    window.adminMode = adminMode;

    // Toggle login tabs/controls based on URL
    const adminLoginTab = document.getElementById('adminLoginTab');
    const merchantLoginTab = document.getElementById('merchantLoginTab');
    const clientLoginTab = document.getElementById('clientLoginTab');
    const adminLoginBtnTopbar = document.getElementById('adminLoginBtn');

    const removeTabButton = (tabName) => {
        const selector = `.login-tabs .login-tab[data-tab="${tabName}"]`;
        const button = document.querySelector(selector);
        if (button && button.parentElement) {
            button.parentElement.removeChild(button);
        }
    };

    if (adminMode) {
        // Admin URL: show only admin login; hide merchant login tab and topbar merchant hints remain
        if (merchantLoginTab) merchantLoginTab.remove();
        if (clientLoginTab) clientLoginTab.remove();
        if (adminLoginTab) adminLoginTab.style.display = 'block';
        removeTabButton('merchant');
        removeTabButton('client');
        // Ensure admin login button visible (if not already)
        if (adminLoginBtnTopbar) adminLoginBtnTopbar.style.display = 'inline-block';

        const isAdmin = !!window.adminAuth?.isAuthenticated();
        if (!isAdmin) {
            // Non-admins should not be on /admin; redirect to root and show login/dashboard
            try {
                history.replaceState({}, '', '/');
            } catch (_) {}
            // Ensure only login or merchant dashboard is shown
            const loginPage = document.getElementById('loginPage');
            const mainApp = document.getElementById('mainApp');
            if (window.roleManager && !window.roleManager.isMerchant) {
                if (loginPage) loginPage.style.display = 'flex';
                if (mainApp) mainApp.style.display = 'none';
            } else {
                window.navigation?.showPage('dashboard');
            }
            window.toast?.info('Admin area is restricted. Redirected to your dashboard.');
            return;
        } else {
            // Admin on /admin - open dashboard
            window.navigation?.showPage('dashboard');
        }
    } else if (clientMode) {
        // Client URL: show only client login tab
        if (adminLoginTab) adminLoginTab.remove();
        if (merchantLoginTab) merchantLoginTab.remove();
        if (clientLoginTab) clientLoginTab.style.display = 'block';
        removeTabButton('merchant');
        removeTabButton('admin');
        if (adminLoginBtnTopbar) adminLoginBtnTopbar.style.display = 'none';

        // Force client tab active
        const clientTabButton = document.querySelector('.login-tabs .login-tab[data-tab="client"]');
        clientTabButton?.classList.add('active');
        document.querySelectorAll('.login-tab').forEach(btn => {
            if (btn.getAttribute('data-tab') !== 'client') {
                btn.classList.remove('active');
            }
        });
        if (clientLoginTab) clientLoginTab.classList.add('active');
    } else {
        // Root URL or other: show merchant + client login; hide admin login tab/button
        if (adminLoginTab) adminLoginTab.remove();
        if (merchantLoginTab) merchantLoginTab.style.display = 'block';
        if (clientLoginTab) clientLoginTab.style.display = 'block';
        if (adminLoginBtnTopbar) adminLoginBtnTopbar.style.display = 'none';
        removeTabButton('admin');
    }
});

