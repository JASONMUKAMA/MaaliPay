// Role-Based UI Manager
class RoleManager {
    constructor() {
        this.isAdmin = false;
        this.isMerchant = false;
        this.isClient = false;
        this.checkRoles();
    }

    checkRoles() {
        // Check admin authentication
        this.isAdmin = window.adminAuth && window.adminAuth.isAuthenticated();
        
        // Check merchant authentication
        this.isMerchant = window.auth && window.auth.isAuthenticated();

        // Check client authentication
        this.isClient = window.clientAuth && window.clientAuth.isAuthenticated();
    }

    // Force logout all users
    forceLogout() {
        if (window.adminAuth) {
            window.adminAuth.clearToken();
        }
        if (window.auth) {
            window.auth.clearToken();
        }
        if (window.clientAuth) {
            window.clientAuth.clearSession();
        }
        this.isAdmin = false;
        this.isMerchant = false;
        this.isClient = false;
        
        // Clear any toast messages
        // Then update UI
        setTimeout(() => {
            this.updateUI();
        }, 100);
    }

    updateUI() {
        this.checkRoles();

        // Show login page if not authenticated, main app if authenticated
        const loginPage = document.getElementById('loginPage');
        const mainApp = document.getElementById('mainApp');

        if (!this.isAdmin && !this.isMerchant && !this.isClient) {
            // Not authenticated - show login page only, hide everything else
            if (loginPage) {
                loginPage.style.display = 'flex';
            }
            if (mainApp) {
                mainApp.style.display = 'none';
            }
            
            // Stop real-time updates when logged out
            if (window.stopRealTimeUpdates) {
                window.stopRealTimeUpdates();
            }
            
            // Stop session timeout tracking when logged out
            if (window.sessionTimeout) {
                window.sessionTimeout.clearTimers();
            }
            
            // Reset navigation state without triggering showPage
            if (window.navigation) {
                window.navigation.currentPage = 'dashboard';
            }
            
            return; // Don't update other UI elements if not authenticated
        } else {
            // Authenticated - show main app, hide login page
            if (loginPage) {
                loginPage.style.display = 'none';
            }
            if (mainApp) {
                mainApp.style.display = 'block';
            }
            
            // Start session timeout tracking when authenticated
            if (window.sessionTimeout) {
                window.sessionTimeout.resetTimer();
            }
        }

        // Update sidebar navigation based on role
        this.updateSidebar();

        // Update dashboard based on role
        this.updateDashboard();

        // Show/hide pages based on role
        this.updatePages();
    }

    updateSidebar() {
        // Show/hide admin-only nav items
        const navMerchants = document.getElementById('navMerchants');
        const navSystem = document.getElementById('navSystem');
        const navProviders = document.getElementById('navProviders');
        const merchantNavSection = document.getElementById('merchantNavSection');
        const clientNavSection = document.getElementById('clientNavSection');
        const adminNavSection = document.getElementById('adminNavSection');
        const utilitiesNavSection = document.getElementById('utilitiesNavSection');
        const navSettings = document.getElementById('navSettings');
        const navClientWallets = document.getElementById('navClientWallets');
        const navClientProfile = document.getElementById('navClientProfile');

        if (navMerchants) {
            navMerchants.style.display = this.isAdmin ? 'block' : 'none';
        }
        if (navSystem) {
            navSystem.style.display = this.isAdmin ? 'block' : 'none';
        }
        if (navProviders) {
            navProviders.style.display = this.isAdmin ? 'block' : 'none';
        }
        if (merchantNavSection) {
            merchantNavSection.style.display = (this.isMerchant || this.isAdmin) ? 'block' : 'none';
        }
        if (clientNavSection) {
            clientNavSection.style.display = this.isClient ? 'block' : 'none';
        }
        if (adminNavSection) {
            adminNavSection.style.display = this.isAdmin ? 'block' : 'none';
        }
        if (utilitiesNavSection) {
            utilitiesNavSection.style.display = (this.isAdmin || this.isMerchant) ? 'block' : 'none';
        }
        if (navSettings) {
            navSettings.style.display = (this.isAdmin || this.isMerchant) ? 'block' : 'none';
        }
        if (navClientWallets) {
            navClientWallets.style.display = this.isClient ? 'block' : 'none';
        }
        if (navClientProfile) {
            navClientProfile.style.display = this.isClient ? 'block' : 'none';
        }

        // Update sidebar header text
        const sidebarHeader = document.getElementById('sidebarHeader');
        if (sidebarHeader) {
            if (this.isAdmin) {
                sidebarHeader.textContent = 'Admin Portal';
            } else if (this.isMerchant) {
                sidebarHeader.textContent = 'Merchant Portal';
            } else if (this.isClient) {
                sidebarHeader.textContent = 'Client Portal';
            } else {
                sidebarHeader.textContent = 'Payment Gateway';
            }
        }

        const merchantNavSelectors = ['wallets', 'invoices', 'collections', 'payouts', 'transactions'];
        merchantNavSelectors.forEach(pageName => {
            const link = document.querySelector(`.nav-link[data-page="${pageName}"]`);
            if (link && link.parentElement) {
                link.parentElement.style.display = (this.isMerchant || this.isAdmin) ? 'block' : 'none';
            }
        });
    }

    updateDashboard() {
        // Show admin dashboard if admin, merchant dashboard if merchant
        const adminDashboardSection = document.getElementById('adminDashboard');
        const merchantDashboardSection = document.getElementById('merchantDashboard');
        const clientDashboardSection = document.getElementById('clientDashboard');
        const configurationSection = document.getElementById('configurationSection');
        const tokenStatusCard = document.getElementById('tokenStatusCard');

        if (adminDashboardSection) {
            adminDashboardSection.style.display = this.isAdmin ? 'block' : 'none';
        }

        if (merchantDashboardSection) {
            merchantDashboardSection.style.display = this.isMerchant ? 'block' : 'none';
        }

        if (clientDashboardSection) {
            clientDashboardSection.style.display = this.isClient ? 'block' : 'none';
        }

        if (configurationSection) {
            configurationSection.style.display = this.isClient ? 'none' : 'block';
        }

        if (tokenStatusCard) {
            tokenStatusCard.style.display = this.isClient ? 'none' : 'block';
        }

    }

    updatePages() {
        // Extra safety: if a non-admin somehow lands on an admin-only page, hide it
        const adminOnlyIds = ['merchants', 'system', 'providers'];
        if (!this.isAdmin) {
            adminOnlyIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.style.display = 'none';
                    el.classList.remove('active');
                }
            });
            // If current page is admin-only, go to dashboard
            const current = window.navigation?.getCurrentPage?.();
            if (current && adminOnlyIds.includes(current)) {
                // avoid recursion: directly toggle visibility
                const loginPage = document.getElementById('loginPage');
                const mainApp = document.getElementById('mainApp');
                if (loginPage && !this.isMerchant) {
                    loginPage.style.display = 'flex';
                    if (mainApp) mainApp.style.display = 'none';
                } else {
                    document.querySelectorAll('.page-view').forEach(p => { p.style.display = 'none'; p.classList.remove('active'); });
                    const dash = document.getElementById('dashboard');
                    if (dash) { dash.style.display = 'block'; dash.classList.add('active'); }
                    if (window.navigation) window.navigation.currentPage = 'dashboard';
                }
            }
        }

        const merchantOnlyIds = ['wallets', 'invoices', 'collections', 'payouts', 'transactions'];
        if (!this.isMerchant && !this.isAdmin) {
            merchantOnlyIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.style.display = 'none';
                    el.classList.remove('active');
                }
            });
            const current = window.navigation?.getCurrentPage?.();
            if (current && merchantOnlyIds.includes(current)) {
                document.querySelectorAll('.page-view').forEach(p => {
                    p.style.display = 'none';
                    p.classList.remove('active');
                });
                const dash = document.getElementById('dashboard');
                if (dash) {
                    dash.style.display = 'block';
                    dash.classList.add('active');
                }
                if (window.navigation) window.navigation.currentPage = 'dashboard';
            }
        }

        const clientOnlyIds = ['clientDashboard', 'clientWallets', 'clientProfile'];
        if (!this.isClient) {
            clientOnlyIds.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    el.style.display = 'none';
                    el.classList.remove('active');
                }
            });
            const current = window.navigation?.getCurrentPage?.();
            if (current && ['clientWallets', 'clientProfile'].includes(current)) {
                document.querySelectorAll('.page-view').forEach(p => {
                    p.style.display = 'none';
                    p.classList.remove('active');
                });
                const dash = document.getElementById('dashboard');
                if (dash) {
                    dash.style.display = 'block';
                    dash.classList.add('active');
                }
                if (window.navigation) window.navigation.currentPage = 'dashboard';
            }
        }
    }

    showMerchantLogin() {
        window.toast?.info('Use "Get Access Token" in Configuration section to login as merchant');
        window.navigation?.showPage('dashboard');
    }

    showAdminLogin() {
        const modal = document.getElementById('adminLoginModal');
        if (modal) modal.style.display = 'block';
    }

    // Get current role for display
    getRoleDisplay() {
        if (this.isAdmin) {
            return {
                role: 'Admin',
                username: window.adminAuth?.getAdminInfo()?.username || 'Admin',
                color: 'success'
            };
        } else if (this.isMerchant) {
            return {
                role: 'Merchant',
                username: window.config?.getClientId() || 'Merchant',
                color: 'info'
            };
        } else if (this.isClient) {
            return {
                role: 'Client',
                username: window.clientAuth?.getProfile()?.email || 'Client',
                color: 'info'
            };
        } else {
            return {
                role: 'Admin',
                username: null,
                color: 'warning'
            };
        }
    }
}

const roleManager = new RoleManager();

// Export for use in other modules
window.roleManager = roleManager;

