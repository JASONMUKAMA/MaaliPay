// Client Authentication Management
class ClientAuthManager {
    constructor() {
        this.token = localStorage.getItem('maalipay_client_token') || '';
        this.tokenExpiry = parseInt(localStorage.getItem('maalipay_client_token_expiry') || '0', 10);
        this.profile = JSON.parse(localStorage.getItem('maalipay_client_profile') || 'null');
        this.updateUI();
    }

    isAuthenticated() {
        return Boolean(this.token) && Date.now() < this.tokenExpiry;
    }

    getToken() {
        return this.isAuthenticated() ? this.token : null;
    }

    getProfile() {
        return this.profile;
    }

    getHeaders(includeToken = true) {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (includeToken && this.isAuthenticated()) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        return headers;
    }

    setSession(token, expiresIn, profile) {
        this.token = token;
        this.tokenExpiry = Date.now() + (expiresIn * 1000);
        this.profile = profile || null;

        localStorage.setItem('maalipay_client_token', this.token);
        localStorage.setItem('maalipay_client_token_expiry', this.tokenExpiry.toString());
        localStorage.setItem('maalipay_client_profile', JSON.stringify(this.profile));

        // Reset session timeout timer on successful login
        window.sessionTimeout?.resetTimer();

        this.updateUI(true);
        window.navigation?.showPage('dashboard');
    }

    clearSession(notify = false) {
        this.token = '';
        this.tokenExpiry = 0;
        this.profile = null;

        localStorage.removeItem('maalipay_client_token');
        localStorage.removeItem('maalipay_client_token_expiry');
        localStorage.removeItem('maalipay_client_profile');

        if (notify) {
            window.toast?.info('Client logged out');
        }

        this.updateUI(true);
        window.navigation?.showPage('dashboard');
    }

    async login(email, password) {
        if (!email || !password) {
            throw new Error('Email and password are required');
        }

        const result = await window.api?.clientLogin(email, password);
        const data = result?.data;

        if (!data || !data.access_token) {
            throw new Error(data?.message || 'Login failed');
        }

        this.setSession(data.access_token, data.expires_in, data.client);
        return data.client;
    }

    async register(email, password) {
        if (!email || !password) {
            throw new Error('Email and password are required');
        }

        const result = await window.api?.clientRegister(email, password);
        const data = result?.data;

        if (!data) {
            throw new Error('Registration failed');
        }

        if (data.access_token) {
            this.setSession(data.access_token, data.expires_in || 7200, data.client);
        }

        return data.client || data;
    }

    logout() {
        this.clearSession(true);
    }

    updateUI(triggerRoleManager = false) {
        const container = document.getElementById('clientStatusContainer');
        const badge = document.getElementById('clientStatusBadge');
        const emailEl = document.getElementById('clientEmailDisplay');
        const logoutBtn = document.getElementById('clientLogoutBtn');

        if (this.isAuthenticated()) {
            if (container) container.style.display = 'flex';
            if (badge) {
                badge.textContent = 'Client';
                badge.className = 'status-badge connected';
            }
            if (emailEl) {
                emailEl.textContent = this.profile?.email || '';
                emailEl.style.display = this.profile?.email ? 'inline' : 'none';
            }
            if (logoutBtn) {
                logoutBtn.onclick = () => this.logout();
                logoutBtn.style.display = 'inline-block';
            }
        } else {
            if (container) container.style.display = 'none';
            if (badge) {
                badge.textContent = 'Client';
                badge.className = 'status-badge disconnected';
            }
            if (logoutBtn) {
                logoutBtn.onclick = null;
                logoutBtn.style.display = 'none';
            }
        }

        if (triggerRoleManager && window.roleManager) {
            window.roleManager.updateUI();
        }
    }
}

const clientAuth = new ClientAuthManager();
window.clientAuth = clientAuth;


