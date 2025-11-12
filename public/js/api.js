// API Client
class APIClient {
    constructor() {
        this.baseUrl = null;
    }

    getBaseUrl() {
        return config.getBaseUrl();
    }

    async _fetch(endpoint, options = {}) {
        const url = `${this.getBaseUrl()}${endpoint}`;
        const {
            useClientAuth = false,
            skipAuth = false,
            headers: optionHeaders = {},
            ...fetchOptions
        } = options;

        let authHeaders = {};

        if (!skipAuth) {
            if (useClientAuth || endpoint.startsWith('/v1/clients')) {
                authHeaders = window.clientAuth?.getHeaders() || {};
            } else if (endpoint.startsWith('/v1/admin')) {
                authHeaders = window.adminAuth?.getHeaders() || {};
            } else {
                authHeaders = auth.getHeaders();
            }
        }

        const headers = {
            'Content-Type': 'application/json',
            ...authHeaders,
            ...optionHeaders
        };

        try {
            const response = await fetch(url, {
                ...fetchOptions,
                headers
            });

            // Check if response has JSON content
            let data;
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                data = await response.json();
            } else {
                const text = await response.text();
                data = { message: text || `HTTP ${response.status}` };
            }

            if (!response.ok) {
                throw {
                    status: response.status,
                    data,
                    message: data.message || `HTTP ${response.status}`
                };
            }

            return { data, response };
        } catch (error) {
            // Network errors or fetch failures
            if (error instanceof TypeError && error.message.includes('fetch')) {
                const errorMsg = {
                    status: 0,
                    data: { 
                        error: 'Failed to fetch',
                        message: 'Network error. Please check your connection and ensure the API is running.'
                    },
                    message: 'Network error. Please check your connection and ensure the API is running.'
                };
                throw errorMsg;
            }

            // Handle 401 Unauthorized
            if (!skipAuth && (error.status === 401 || (error.response && error.response.status === 401))) {
                // Token expired, try to refresh
                if (endpoint.startsWith('/v1/admin')) {
                    window.toast?.warning('Admin session expired. Please login again.');
                    window.adminAuth?.clearToken();
                } else {
                    const isClientRequest = useClientAuth || endpoint.startsWith('/v1/clients');
                    if (isClientRequest) {
                        window.clientAuth?.clearSession();
                        const errorMsg = {
                            status: 401,
                            data: {
                                error: 'Unauthorized',
                                message: 'Client session expired. Please login again.'
                            },
                            message: 'Client session expired. Please login again.'
                        };
                        throw errorMsg;
                    } else {
                        // Merchant token refresh flow
                        const token = auth.getToken();
                        if (!token) {
                            const errorMsg = {
                                status: 401,
                                data: {
                                    error: 'Unauthorized',
                                    message: 'Please authenticate first. Go to Settings to configure your credentials.'
                                },
                                message: 'Please authenticate first. Go to Settings to configure your credentials.'
                            };
                            throw errorMsg;
                        }
                        window.toast?.warning('Session expired, refreshing token...');
                        try {
                            await auth.requestToken();
                            return this._fetch(endpoint, { ...options, skipAuth: false });
                        } catch (refreshError) {
                            window.toast?.error('Please authenticate again');
                            throw refreshError;
                        }
                    }
                }
            }

            throw error;
        }
    }

    async request(endpoint, options = {}) {
        return this._fetch(endpoint, options);
    }

    async health() {
        return this.request('/health', { method: 'GET' });
    }

    async createWallet(walletData) {
        return this.request('/v1/wallets', {
            method: 'POST',
            body: JSON.stringify(walletData)
        });
    }

    async getWalletBalance(walletId) {
        return this.request(`/v1/wallets/${walletId}/balance`, { method: 'GET' });
    }

    async createInvoice(invoiceData) {
        return this.request('/v1/invoices/non-efris', {
            method: 'POST',
            headers: {
                'Idempotency-Key': this.generateUUID()
            },
            body: JSON.stringify(invoiceData)
        });
    }

    async getInvoiceQr(invoiceId) {
        return this.request(`/v1/invoices/${invoiceId}/qr`, { method: 'GET' });
    }

    async initiateCollection(collectionData) {
        return this.request('/v1/collections/mobile-money/initiate', {
            method: 'POST',
            headers: {
                'Idempotency-Key': this.generateUUID()
            },
            body: JSON.stringify(collectionData)
        });
    }

    async createPayout(payoutData) {
        return this.request('/v1/payouts', {
            method: 'POST',
            headers: {
                'Idempotency-Key': this.generateUUID()
            },
            body: JSON.stringify(payoutData)
        });
    }

    async queryTransactions(params = {}) {
        const queryParams = new URLSearchParams();
        Object.keys(params).forEach(key => {
            if (params[key]) queryParams.append(key, params[key]);
        });
        const query = queryParams.toString();
        return this.request(`/v1/transactions${query ? '?' + query : ''}`, { method: 'GET' });
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    // Admin API methods
    async adminLogin(username, password) {
        const response = await this._fetch('/v1/admin/auth/login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        return response;
    }

    async getAdminDashboardStats() {
        return this._fetch('/v1/admin/dashboard/stats', {
            headers: window.adminAuth?.getHeaders()
        });
    }

    async getAdminMerchants(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this._fetch(`/v1/admin/merchants?${queryString}`, {
            headers: window.adminAuth?.getHeaders()
        });
    }

    async createAdminMerchant(merchantData) {
        return this._fetch('/v1/admin/merchants', {
            method: 'POST',
            headers: window.adminAuth?.getHeaders(),
            body: JSON.stringify(merchantData)
        });
    }

    // Client API methods
    async clientRegister(email, password) {
        return this._fetch('/v1/clients/auth/register', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
                email,
                password
            })
        });
    }

    async clientLogin(email, password) {
        return this._fetch('/v1/clients/auth/login', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
                email,
                password
            })
        });
    }

    async getClientProfile() {
        return this._fetch('/v1/clients/me', {
            method: 'GET',
            useClientAuth: true
        });
    }

    async getClientWallets() {
        return this._fetch('/v1/clients/wallets', {
            method: 'GET',
            useClientAuth: true
        });
    }

    async updateAdminMerchant(merchantId, updates) {
        return this._fetch(`/v1/admin/merchants/${merchantId}`, {
            method: 'PATCH',
            headers: window.adminAuth?.getHeaders(),
            body: JSON.stringify(updates)
        });
    }

    async uploadMerchantPhoto(merchantId, file) {
        const formData = new FormData();
        formData.append('photo', file);

        const url = `${this.getBaseUrl()}/v1/admin/merchants/${merchantId}/photo`;
        let authHeaders = {};
        
        // Use admin auth
        if (window.adminAuth) {
            authHeaders = window.adminAuth.getHeaders() || {};
        }

        // Remove Content-Type for FormData (browser will set it with boundary)
        const { 'Content-Type': _, ...headers } = authHeaders;

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: formData
        });

        const contentType = response.headers.get('content-type');
        let data;
        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            const text = await response.text();
            data = { message: text || `HTTP ${response.status}` };
        }

        if (!response.ok) {
            throw {
                status: response.status,
                data,
                message: data.message || `HTTP ${response.status}`
            };
        }

        return { data, response };
    }

    async deleteMerchantPhoto(merchantId) {
        return this._fetch(`/v1/admin/merchants/${merchantId}/photo`, {
            method: 'DELETE'
        });
    }

    async approveMerchantToken(merchantId) {
        return this._fetch(`/v1/admin/merchants/${merchantId}/token`, {
            method: 'POST',
            headers: window.adminAuth?.getHeaders(),
            body: JSON.stringify({ action: 'approve' })
        });
    }

    async revokeMerchantToken(merchantId) {
        return this._fetch(`/v1/admin/merchants/${merchantId}/token`, {
            method: 'POST',
            headers: window.adminAuth?.getHeaders(),
            body: JSON.stringify({ action: 'revoke' })
        });
    }

  // Merchant self endpoints
  async getMyMerchant() {
      return this._fetch('/v1/merchants/me', {
          headers: auth.getHeaders()
      });
  }

  async uploadMyMerchantPhoto(file) {
      const formData = new FormData();
      formData.append('photo', file);

      const url = `${this.getBaseUrl()}/v1/merchants/me/photo`;
      const authHeaders = auth.getHeaders();
      const { 'Content-Type': _, ...headers } = authHeaders;

      const response = await fetch(url, {
          method: 'POST',
          headers: headers,
          body: formData
      });

      const contentType = response.headers.get('content-type');
      let data;
      if (contentType && contentType.includes('application/json')) {
          data = await response.json();
      } else {
          const text = await response.text();
          data = { message: text || `HTTP ${response.status}` };
      }

      if (!response.ok) {
          throw {
              status: response.status,
              data,
              message: data.message || `HTTP ${response.status}`
          };
      }

      return { data, response };
  }

    async requestMerchantToken() {
        return this._fetch('/v1/oauth/token/request', {
            method: 'POST',
            skipAuth: true,
            body: JSON.stringify({
                client_id: config.getClientId(),
                client_secret: config.getClientSecret()
            })
        });
    }

    async getAdminTransactions(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this._fetch(`/v1/admin/transactions?${queryString}`, {
            headers: window.adminAuth?.getHeaders()
        });
    }

    async getAdminSystemHealth() {
        return this._fetch('/v1/admin/system/health', {
            headers: window.adminAuth?.getHeaders()
        });
    }

    async getAdminSystemConfig() {
        return this._fetch('/v1/admin/system/config', {
            headers: window.adminAuth?.getHeaders()
        });
    }
}

const api = new APIClient();

// Export for use in other modules
window.api = api;

