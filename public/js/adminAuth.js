// Admin Authentication Management
class AdminAuthManager {
    constructor() {
        this.adminToken = localStorage.getItem('maalipay_admin_token') || '';
        this.adminTokenExpiry = parseInt(localStorage.getItem('maalipay_admin_token_expiry') || '0');
        this.adminInfo = JSON.parse(localStorage.getItem('maalipay_admin_info') || 'null');
        this.updateUI();
    }

    isAuthenticated() {
        return this.adminToken && Date.now() < this.adminTokenExpiry;
    }

    getToken() {
        if (this.isAuthenticated()) {
            return this.adminToken;
        }
        return null;
    }

    getAdminInfo() {
        return this.adminInfo;
    }

    setToken(token, expiresIn, adminInfo) {
        this.adminToken = token;
        this.adminTokenExpiry = Date.now() + (expiresIn * 1000);
        this.adminInfo = adminInfo;
        localStorage.setItem('maalipay_admin_token', this.adminToken);
        localStorage.setItem('maalipay_admin_token_expiry', this.adminTokenExpiry.toString());
        localStorage.setItem('maalipay_admin_info', JSON.stringify(adminInfo));
        this.updateUI();
    }

    clearToken() {
        this.adminToken = '';
        this.adminTokenExpiry = 0;
        this.adminInfo = null;
        localStorage.removeItem('maalipay_admin_token');
        localStorage.removeItem('maalipay_admin_token_expiry');
        localStorage.removeItem('maalipay_admin_info');
        this.updateUI();
    }

    getHeaders(includeToken = true) {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (includeToken && this.isAuthenticated()) {
            headers['Authorization'] = `Bearer ${this.adminToken}`;
        }
        return headers;
    }

    async login(username, password) {
        try {
            const result = await window.api?.adminLogin(username, password);
            const data = result?.data;
            
            if (data && data.access_token) {
                this.setToken(data.access_token, data.expires_in, data.admin);
                
                // Update role manager - this will show main app
                if (window.roleManager) {
                    window.roleManager.updateUI();
                }
                
                // Reset session timeout on login
                if (window.sessionTimeout) {
                    window.sessionTimeout.resetTimer();
                }
                
                // Load admin dashboard
                if (window.loadAdminDashboardStats) {
                    window.loadAdminDashboardStats();
                }
                
                window.toast?.success(`Welcome, ${data.admin?.username || 'Admin'}!`);
                return data;
            } else {
                throw new Error(data?.message || 'Login failed');
            }
        } catch (error) {
            throw error;
        }
    }

    logout() {
        this.clearToken();
        window.toast?.info('Admin logged out successfully');
        
        // Force update UI to show login page automatically
        if (window.roleManager) {
            window.roleManager.forceLogout();
            setTimeout(() => {
                window.roleManager.updateUI();
            }, 100);
        }
    }

    updateUI() {
        const loginBtn = document.getElementById('adminLoginBtn');
        const logoutBtn = document.getElementById('adminLogoutBtn');
        const adminStatusEl = document.getElementById('adminStatus');
        const adminUsernameEl = document.getElementById('adminUsername');
        const adminStatusContainer = document.getElementById('adminStatusContainer');

        if (this.isAuthenticated()) {
            // Show logout button, hide login
            if (loginBtn) loginBtn.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'inline-block';
            if (adminStatusContainer) adminStatusContainer.style.display = 'flex';
            if (adminStatusEl) {
                adminStatusEl.textContent = 'Admin';
                adminStatusEl.className = 'admin-status authenticated';
            }
            if (adminUsernameEl) {
                adminUsernameEl.textContent = this.adminInfo?.username || 'Admin';
                adminUsernameEl.style.display = 'inline';
            }
        } else {
            // Show login button, hide logout
            if (loginBtn) loginBtn.style.display = 'inline-block';
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (adminStatusContainer) adminStatusContainer.style.display = 'none';
            if (adminStatusEl) {
                adminStatusEl.textContent = 'Admin';
                adminStatusEl.className = 'admin-status logged-out';
            }
            if (adminUsernameEl) {
                adminUsernameEl.style.display = 'none';
            }
        }

        // Update login modal visibility
        const loginModal = document.getElementById('adminLoginModal');
        if (loginModal && !this.isAuthenticated() && window.shouldShowLogin) {
            loginModal.style.display = 'block';
        }

        // Notify role manager to update UI
        if (window.roleManager) {
            window.roleManager.updateUI();
        }
    }
}

const adminAuth = new AdminAuthManager();

// Export for use in other modules
window.adminAuth = adminAuth;

