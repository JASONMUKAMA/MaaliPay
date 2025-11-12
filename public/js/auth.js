// Authentication Management
class AuthManager {
    constructor() {
        this.token = localStorage.getItem('maalipay_token') || '';
        this.tokenExpiry = parseInt(localStorage.getItem('maalipay_token_expiry') || '0');
        this.updateUI();
    }

    isAuthenticated() {
        return this.token && Date.now() < this.tokenExpiry;
    }

    getToken() {
        if (this.isAuthenticated()) {
            return this.token;
        }
        return null;
    }

    setToken(token, expiresIn) {
        this.token = token;
        this.tokenExpiry = Date.now() + (expiresIn * 1000);
        localStorage.setItem('maalipay_token', this.token);
        localStorage.setItem('maalipay_token_expiry', this.tokenExpiry.toString());
        this.updateUI();
    }

    clearToken() {
        this.token = '';
        this.tokenExpiry = 0;
        localStorage.removeItem('maalipay_token');
        localStorage.removeItem('maalipay_token_expiry');
        this.updateUI();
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

    async requestToken() {
        try {
            const formData = new URLSearchParams();
            formData.append('grant_type', 'client_credentials');
            formData.append('client_id', config.getClientId());
            formData.append('client_secret', config.getClientSecret());

            const response = await fetch(`${config.getBaseUrl()}/v1/oauth/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: formData
            });

            const data = await response.json();
            
            if (response.ok) {
                this.setToken(data.access_token, data.expires_in);
                
                // Update role manager after merchant login - this will show main app
                if (window.roleManager) {
                    window.roleManager.updateUI();
                }
                
                // Reset session timeout on login
                if (window.sessionTimeout) {
                    window.sessionTimeout.resetTimer();
                }
                
                // Reload dashboard stats
                if (window.loadDashboardStats) {
                    window.loadDashboardStats();
                }
                
                window.toast?.success('Merchant authentication successful!');
                return data;
            } else {
                throw new Error(data.message || 'Failed to get access token');
            }
        } catch (error) {
            throw error;
        }
    }

    updateUI() {
        const tokenValueEl = document.getElementById('tokenValue');
        const tokenDisplayEl = document.getElementById('tokenDisplay');
        const settingsTokenValueEl = document.getElementById('settingsTokenValue');
        const settingsTokenDisplayEl = document.getElementById('settingsTokenDisplay');
        const noTokenEl = document.getElementById('noToken');
        // If not authenticated, force logout and show login page
        if (!this.isAuthenticated()) {
            if (window.roleManager) {
                window.roleManager.updateUI();
            }
        }

        if (this.isAuthenticated()) {
            const tokenPreview = this.token.substring(0, 50) + '...';
            if (tokenValueEl) tokenValueEl.textContent = tokenPreview;
            if (tokenDisplayEl) tokenDisplayEl.style.display = 'block';
            if (settingsTokenValueEl) settingsTokenValueEl.textContent = tokenPreview;
            if (settingsTokenDisplayEl) settingsTokenDisplayEl.style.display = 'block';
            if (noTokenEl) noTokenEl.style.display = 'none';
        } else {
            if (tokenDisplayEl) tokenDisplayEl.style.display = 'none';
            if (settingsTokenDisplayEl) settingsTokenDisplayEl.style.display = 'none';
            if (noTokenEl) noTokenEl.style.display = 'block';
        }

        // Notify role manager to update UI
        if (window.roleManager) {
            window.roleManager.updateUI();
        }

        if (window.updateTokenStatusUI) {
            window.updateTokenStatusUI();
        }
    }
}

const auth = new AuthManager();

// Export for use in other modules
window.auth = auth;

