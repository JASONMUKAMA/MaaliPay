// Configuration Management
class ConfigManager {
    constructor() {
        this.baseUrlFieldIds = ['loginBaseUrl', 'settingsBaseUrl', 'baseUrl'];
        this.clientIdFieldIds = ['loginClientId', 'settingsClientId', 'clientId'];
        this.clientSecretFieldIds = ['loginClientSecret', 'settingsClientSecret', 'clientSecret'];
        this.defaultBaseUrl = this.resolveDefaultBaseUrl();
        this.load();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.syncInputs());
        } else {
            this.syncInputs();
        }
    }

    load() {
        const saved = localStorage.getItem('maalipay_config');
        if (saved) {
            try {
                const config = JSON.parse(saved);
                this.baseUrl = config.baseUrl || this.defaultBaseUrl;
                this.clientId = config.clientId || 'm_test';
                this.clientSecret = config.clientSecret || 'test_secret_123';
            } catch (e) {
                this.reset();
                return;
            }
        } else {
            this.reset();
            return;
        }
        this.syncInputs();
    }

    resolveDefaultBaseUrl() {
        if (typeof window !== 'undefined' && window.location?.origin) {
            return window.location.origin;
        }
        return 'http://localhost:3000';
    }

    reset() {
        this.baseUrl = this.defaultBaseUrl;
        this.clientId = 'm_test';
        this.clientSecret = 'test_secret_123';
        this.syncInputs();
    }

    save() {
        localStorage.setItem('maalipay_config', JSON.stringify({
            baseUrl: this.baseUrl,
            clientId: this.clientId,
            clientSecret: this.clientSecret
        }));
    }

    getFirstAvailableValue(ids, fallback) {
        for (const id of ids) {
            const input = document.getElementById(id);
            if (input && typeof input.value === 'string') {
                const value = input.value.trim();
                if (value) {
                    return value;
                }
            }
        }
        return fallback;
    }

    setInputs(ids, value) {
        ids.forEach((id) => {
            const input = document.getElementById(id);
            if (input && typeof value === 'string' && input.value !== value) {
                input.value = value;
            }
        });
    }

    syncInputs() {
        this.setInputs(this.baseUrlFieldIds, this.baseUrl);
        this.setInputs(this.clientIdFieldIds, this.clientId);
        this.setInputs(this.clientSecretFieldIds, this.clientSecret);
    }

    getBaseUrl() {
        return this.getFirstAvailableValue(
            this.baseUrlFieldIds,
            this.baseUrl || this.defaultBaseUrl
        );
    }

    getClientId() {
        return this.getFirstAvailableValue(
            this.clientIdFieldIds,
            this.clientId || 'm_test'
        );
    }

    getClientSecret() {
        return this.getFirstAvailableValue(
            this.clientSecretFieldIds,
            this.clientSecret || 'test_secret_123'
        );
    }

    updateFromUI() {
        this.baseUrl = this.getBaseUrl();
        this.clientId = this.getClientId();
        this.clientSecret = this.getClientSecret();
        this.save();
        this.syncInputs();
    }

    setBaseUrl(url, { persist = true } = {}) {
        if (!url || typeof url !== 'string') return;
        this.baseUrl = url.trim();
        if (persist) {
            this.save();
        }
        this.setInputs(this.baseUrlFieldIds, this.baseUrl);
    }

    setClientId(clientId, { persist = true } = {}) {
        if (!clientId || typeof clientId !== 'string') return;
        this.clientId = clientId.trim();
        if (persist) {
            this.save();
        }
        this.setInputs(this.clientIdFieldIds, this.clientId);
    }

    setClientSecret(clientSecret, { persist = true } = {}) {
        if (!clientSecret || typeof clientSecret !== 'string') return;
        this.clientSecret = clientSecret.trim();
        if (persist) {
            this.save();
        }
        this.setInputs(this.clientSecretFieldIds, this.clientSecret);
    }
}

const config = new ConfigManager();

// Export for use in other modules
window.config = config;

